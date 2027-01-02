# Qdrant vs Weaviate — What Changed (`CHAN_DB.md`)

Beginner-friendly guide explaining every change made when converting your 12-part **Qdrant** RAG script to **Weaviate Cloud** in [RAG_VectorDB.py](RAG_VectorDB.py).

> **Good news:** Parts 4, 5, 10, 11, and 12 (loading `knowledge.json`, creating embeddings with `all-MiniLM-L6-v2`, connecting to Groq, and asking the LLM) stay almost **identical**! Only the vector database parts changed.

---

## 1. Quick Cheat Sheet

| Part | Concept | Qdrant | Weaviate (v4.25+) |
| --- | --- | --- | --- |
| **1** | Package | `qdrant-client` | `weaviate-client` |
| **1** | `.env` keys | `QDRANT_URL`, `QDRANT_API_KEY` | `REST_Endpoint`, `cluster_api_key` (your current `.env` names!) |
| **2** | Connect | `QdrantClient(url=..., api_key=...)` | `weaviate.connect_to_weaviate_cloud(cluster_url=..., auth_credentials=Auth.api_key(...))` |
| **3** | Check exists | `client.collection_exists(name)` | `client.collections.exists(name)` |
| **3** | Delete | `client.delete_collection(name)` | `client.collections.delete(name)` |
| **3** | Create | `client.create_collection(collection_name=..., vectors_config=VectorParams(size=384, distance=Distance.COSINE))` | `client.collections.create(name=..., vector_config=Configure.Vectors.self_provided(...), properties=[...])` |
| **3** | Vector size | Must declare `size=384` up front | Auto-detected from the first vector you insert |
| **3** | Text schema | No schema needed for payload | Declare `Property(name="text", data_type=DataType.TEXT)`, `Property(name="category", data_type=DataType.TEXT, tokenization=Tokenization.FIELD)`, and `Property(name="is_active", data_type=DataType.BOOL)` |
| **6** | Record object | `PointStruct(id=..., vector=..., payload={"text": ..., "category": ..., "is_active": ...})` | `DataObject(properties={"text": ..., "category": ..., "is_active": ...}, vector=...)` (auto UUID) |
| **7** | Upload | `client.upsert(collection_name=..., points=points)` | `collection.data.insert_many(objects)` |
| **8** | Search | `client.query_points(..., query=vec, limit=k, with_payload=True).points` | `collection.query.near_vector(near_vector=vec, limit=k, filters=..., return_properties=["text", "category", "is_active"], return_metadata=MetadataQuery(distance=True)).objects` |
| **8** | Metadata Filter | `Filter(must=[FieldCondition(key="category", match=MatchValue(value="reimbursement"))])` | `Filter.by_property("category").equal("reimbursement")` |
| **9** | Match value | `result.score` (**higher** = closer, `1.0` = exact) | `result.metadata.distance` (**lower** = closer, `0.0` = exact) |
| **9/12** | Read text | `result.payload["text"]` | `result.properties["text"]` |
| **End** | Close client | Optional | **Required:** `client.close()` (done in `try/finally`) |

---

## 2. Part-by-Part Changes Explained

### Part 1 — Imports & Environment Variables
- **Package swap:** Replaced `qdrant_client` imports with `weaviate` and its helper classes (`Auth`, `Configure`, `VectorDistances`, `Property`, `DataType`, `Tokenization`, `DataObject`, `Filter`, `MetadataQuery`).
- **Your `.env` keys:** Checked your `.env` safely (without exposing values). You actually named them for **Weaviate**, not Qdrant:
  - `REST_Endpoint` → Weaviate cluster URL (worked even without `https://`)
  - `cluster_api_key` → Weaviate API key (tested live: `is_ready: True`, `is_live: True`!)
  - `Gprc_Endpoint` → minor typo (`Gprc` instead of `Grpc`), **not needed** because `connect_to_weaviate_cloud()` figures out gRPC automatically from `REST_Endpoint`.
- **Safety checks:** Added `if not ...: raise ValueError(...)` so you get a clear message if a key is missing (and Pylance stays happy).
- **Groq typing:** Imported `ChatCompletionMessageParam` to follow repo conventions and avoid Pylance red squiggles.

### Part 2 — Connecting to the Database
- **Qdrant:** `client = QdrantClient(url=QDRANT_URL, api_key=QDRANT_API_KEY)`
- **Weaviate:** `client = weaviate.connect_to_weaviate_cloud(cluster_url=WEAVIATE_URL, auth_credentials=Auth.api_key(WEAVIATE_API_KEY))`
- **Important Weaviate v4 rule:** Weaviate keeps an open gRPC connection, so the code wraps Parts 3–12 in `try: ... finally: client.close()`. That guarantees the connection closes even if an error happens.

### Part 3 — Creating a Collection
Six small differences:
1. **Capitalized name:** Uses `"KnowledgeFilter"` (Weaviate convention for collection names starts with a capital letter).
2. **Free-tier 1-collection limit:** Weaviate Cloud's free tier allows only **1 collection per cluster** (`429 USAGE_LIMIT_EXCEEDED`). If you rename your collection (e.g., `"Knowledge"` → `"KnowledgeFilter"`), delete the old collection first.
3. **`self_provided` vectors:** Weaviate can generate embeddings on its own with paid/external integrations, so `Configure.Vectors.self_provided(...)` explicitly says *"I'm generating my own embeddings locally with SentenceTransformers."*
   - Note: In older Weaviate tutorials you might see `vectorizer_config=Configure.Vectorizer.none()`. In `weaviate-client` **v4.16+** (you have **v4.25.1**), the current API is `vector_config=Configure.Vectors.self_provided(...)`.
4. **Vector index on free tier (`hfresh` vs `hnsw`):** Weaviate Cloud's free tier rejects `hnsw` with a `422 CONFIG_NOT_ALLOWED` error and requires `hfresh`:
   ```python
   vector_config=Configure.Vectors.self_provided(
       vector_index_config=Configure.VectorIndex.hfresh(
           distance_metric=VectorDistances.COSINE,
       )
   )
   ```
5. **No `EMBEDDING_SIZE = 384` needed:** Unlike Qdrant, Weaviate auto-detects the vector size from the first vector you insert.
6. **Explicit `properties` schema:** Unlike Qdrant's schemaless `payload`, Weaviate wants you to list the fields you'll store. Using `Tokenization.FIELD` on `category` ensures exact-match filtering works cleanly:
   ```python
   properties=[
       Property(name="text", data_type=DataType.TEXT),
       Property(
           name="category",
           data_type=DataType.TEXT,
           tokenization=Tokenization.FIELD,
       ),
       Property(name="is_active", data_type=DataType.BOOL),
   ]
   ```

### Part 4 — Loading `knowledge.json`
- Uses `json.load(f)` with `Path(__file__).parent` so running the script from the root folder (`ai-engineering\`) still finds `Phase 6/knowledge.json`:
  ```python
  knowledge_path = Path(__file__).parent / "knowledge.json"

  with open(knowledge_path, "r", encoding="utf-8") as f:
      documents: list[dict[str, Any]] = json.load(f)
  ```
- Contains 5 `{"text", "category", "is_active"}` objects (`leave`, `work_policy`, `reimbursement`, `hr_policy`).

### Part 5 — Creating Embeddings
- **Unchanged!** `SentenceTransformer("all-MiniLM-L6-v2")` still outputs 384 numbers per document (`texts = [document["text"] for document in documents]`).

### Part 6 — Building Records (`PointStruct` → `DataObject`)
- **Qdrant calls each item a "point":** `PointStruct(id=i + 1, vector=..., payload={"text": ..., "category": ...})`
- **Weaviate calls each item an "object":** `DataObject(properties=documents[i], vector=...)`
- Notice `id` is optional in Weaviate — it automatically assigns a unique UUID to each object.
- Notice `payload` is renamed to `properties`.

### Part 7 — Uploading (`upsert` → `insert_many`)
- **Qdrant:** `client.upsert(collection_name=COLLECTION_NAME, points=points)`
- **Weaviate:** `collection.data.insert_many(objects)` (notice you call it on the `collection` object you got in Part 3, so you don't have to pass `collection_name` again!).
- **Free-tier `hfresh` gotcha (async indexing):** When we ran the script right after `insert_many`, the first search returned `0` results because `hfresh` indexes vectors in the background over 1–3 seconds. The script waits up to 15s until all uploaded objects appear in `near_vector(...)`, warns if indexing doesn't finish in time, and accounts for any `insert_response.errors`.

### Part 8 — Searching & Filtering (`query_points` → `near_vector`)
- **Qdrant:** `client.query_points(collection_name=..., query=query_vector, query_filter=..., limit=top_k, with_payload=True).points`
- **Weaviate:**
  ```python
  collection.query.near_vector(
      near_vector=query_vector,
      limit=top_k,
      filters=query_filter,
      return_properties=["text", "category", "is_active"],
      return_metadata=MetadataQuery(distance=True),
  ).objects
  ```
- `search(query, top_k)` simply delegates to `search_with_filter(query, None, top_k)`.
- `reimbursement_filter = Filter.by_property("category").equal("reimbursement")` matches Qdrant's `FieldCondition(key="category", match=MatchValue("reimbursement"))`.
- **Tip:** Both return a wrapper object — Qdrant uses `.points`, Weaviate uses `.objects`.

### Part 9 — Reading Scores & Text (`score` vs `distance`)
- **This is the #1 gotcha when switching!**
  - **Qdrant `result.score`** is **cosine similarity** → **higher is better** (`1.0` = identical, `0.0` = unrelated).
  - **Weaviate `result.metadata.distance`** is **cosine distance** → **lower is better** (`0.0` = identical, `1.0` = unrelated).
- To display a familiar Qdrant-style score, the code converts it:
  ```python
  score = 1 - distance
  ```
- And `result.payload["text"]` becomes `result.properties["text"]`.

### Parts 10, 11 & 12 — Groq LLM & Full RAG Pipeline
- **Virtually unchanged!**
- Only two small repo-standard adjustments:
  1. Uses `model="openai/gpt-oss-20b"` (the default model across this repo — you can switch it back to `"llama-3.3-70b-versatile"` if you want).
  2. Adds `messages: list[ChatCompletionMessageParam] = [...]` for clean Pylance typing.
  3. Uses `result.properties["text"]` instead of `result.payload["text"]` in Part 12.

---

## 3. Running the Script

```powershell
& 'c:\Users\Lenovo\ai-engineering\.venv\Scripts\python.exe' 'c:\Users\Lenovo\ai-engineering\Phase 6\RAG_VectorDB.py'
```
