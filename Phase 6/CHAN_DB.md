# Qdrant vs Weaviate — What Changed (`CHAN_DB.md`)

Beginner-friendly guide explaining every change made when converting your 12-part **Qdrant** RAG script to **Weaviate Cloud** in [RAG_VectorDB.py](RAG_VectorDB.py).

> **Good news:** Parts 4, 5, 10, 11, and 12 (loading `knowledge.txt`, creating embeddings with `all-MiniLM-L6-v2`, connecting to Groq, and asking the LLM) stay almost **identical**! Only the vector database parts changed.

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
| **3** | Text schema | No schema needed for payload | Declare `Property(name="text", data_type=DataType.TEXT)` |
| **6** | Record object | `PointStruct(id=..., vector=..., payload={"text": ...})` | `DataObject(properties={"text": ...}, vector=...)` (auto UUID) |
| **7** | Upload | `client.upsert(collection_name=..., points=points)` | `collection.data.insert_many(objects)` |
| **8** | Search | `client.query_points(..., query=vec, limit=k, with_payload=True).points` | `collection.query.near_vector(near_vector=vec, limit=k, return_properties=["text"], return_metadata=MetadataQuery(distance=True)).objects` |
| **9** | Match value | `result.score` (**higher** = closer, `1.0` = exact) | `result.metadata.distance` (**lower** = closer, `0.0` = exact) |
| **9/12** | Read text | `result.payload["text"]` | `result.properties["text"]` |
| **End** | Close client | Optional | **Required:** `client.close()` (done in `try/finally`) |

---

## 2. Part-by-Part Changes Explained

### Part 1 — Imports & Environment Variables
- **Package swap:** Replaced `qdrant_client` imports with `weaviate` and its helper classes (`Auth`, `Configure`, `VectorDistances`, `Property`, `DataType`, `DataObject`, `MetadataQuery`).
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
Five small differences:
1. **Capitalized name:** Changed `"knowledge"` → `"Knowledge"` (Weaviate convention for collection names).
2. **`self_provided` vectors:** Weaviate can generate embeddings on its own with paid/external integrations, so `Configure.Vectors.self_provided(...)` explicitly says *"I'm generating my own embeddings locally with SentenceTransformers."*
   - Note: In older Weaviate tutorials you might see `vectorizer_config=Configure.Vectorizer.none()`. In `weaviate-client` **v4.16+** (you have **v4.25.1**), the current API is `vector_config=Configure.Vectors.self_provided(...)`.
3. **Vector index on free tier (`hfresh` vs `hnsw`):** Weaviate Cloud's free tier rejects `hnsw` with a `422 CONFIG_NOT_ALLOWED` error and requires `hfresh`:
   ```python
   vector_config=Configure.Vectors.self_provided(
       vector_index_config=Configure.VectorIndex.hfresh(
           distance_metric=VectorDistances.COSINE,
       )
   )
   ```
4. **No `EMBEDDING_SIZE = 384` needed:** Unlike Qdrant, Weaviate auto-detects the vector size from the first vector you insert.
5. **Explicit `properties` schema:** Unlike Qdrant's schemaless `payload`, Weaviate wants you to list the fields you'll store:
   ```python
   properties=[
       Property(name="text", data_type=DataType.TEXT),
   ]
   ```

### Part 4 — Loading `knowledge.txt`
- **Same logic**, plus one tiny quality-of-life fix:
  ```python
  knowledge_path = Path(__file__).parent / "knowledge.txt"
  ```
  So running the script from the root folder (`ai-engineering\`) still finds `Phase 6/knowledge.txt`.
- **Small note about your `knowledge.txt`:** Right now it contains Python list quotes/commas copied from `embeddings.py` (and the office/WFH sentence is split across 2 lines). It still works, or you can rewrite it as 5 plain sentences (one fact per line) for cleaner search results.

### Part 5 — Creating Embeddings
- **Unchanged!** `SentenceTransformer("all-MiniLM-L6-v2")` still outputs 384 numbers per document.

### Part 6 — Building Records (`PointStruct` → `DataObject`)
- **Qdrant calls each item a "point":** `PointStruct(id=i + 1, vector=..., payload={"text": ...})`
- **Weaviate calls each item an "object":** `DataObject(properties={"text": ...}, vector=...)`
- Notice `id` is optional in Weaviate — it automatically assigns a unique UUID to each object.
- Notice `payload` is renamed to `properties`.

### Part 7 — Uploading (`upsert` → `insert_many`)
- **Qdrant:** `client.upsert(collection_name=COLLECTION_NAME, points=points)`
- **Weaviate:** `collection.data.insert_many(objects)` (notice you call it on the `collection` object you got in Part 3, so you don't have to pass `collection_name` again!).
- **Free-tier `hfresh` gotcha (async indexing):** When we ran the script right after `insert_many`, the first search returned `0` results because `hfresh` indexes vectors in the background over 1–3 seconds. We added a tiny loop right after upload that waits until all `len(objects)` vectors show up in `near_vector(...)`. We also check `insert_response.has_errors`.

### Part 8 — Searching (`query_points` → `near_vector`)
- **Qdrant:** `client.query_points(collection_name=..., query=query_vector, limit=top_k, with_payload=True).points`
- **Weaviate:**
  ```python
  collection.query.near_vector(
      near_vector=query_vector,
      limit=top_k,
      return_properties=["text"],
      return_metadata=MetadataQuery(distance=True),
  ).objects
  ```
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
