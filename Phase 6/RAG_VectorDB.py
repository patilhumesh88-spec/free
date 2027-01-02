# ============================================================
# PART 1 — IMPORTS AND ENVIRONMENT
# ============================================================

import json
import os
import time
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
import weaviate
from weaviate.classes.init import Auth
from weaviate.classes.config import (
    Configure,
    VectorDistances,
    Property,
    DataType,
    Tokenization,
)
from weaviate.classes.data import DataObject
from weaviate.classes.query import Filter, MetadataQuery
from sentence_transformers import SentenceTransformer
from groq import Groq
from groq.types.chat import ChatCompletionMessageParam


# Load variables from .env (finds root .env automatically)
load_dotenv()

WEAVIATE_URL = os.getenv("REST_Endpoint")
WEAVIATE_API_KEY = os.getenv("cluster_api_key")
GROQ_API_KEY = os.getenv("GROQ_API_KEY")

if not WEAVIATE_URL or not WEAVIATE_API_KEY:
    raise ValueError("REST_Endpoint or cluster_api_key missing in .env")
if not GROQ_API_KEY:
    raise ValueError("GROQ_API_KEY missing in .env")


# ============================================================
# PART 2 — CONNECT TO WEAVIATE CLOUD
# ============================================================

client = weaviate.connect_to_weaviate_cloud(
    cluster_url=WEAVIATE_URL,
    auth_credentials=Auth.api_key(WEAVIATE_API_KEY),
)

print("Connected to Weaviate Cloud!")


# Wrap the rest in try/finally so the connection always closes cleanly
try:
    # ============================================================
    # PART 3 — CREATE WEAVIATE COLLECTION
    # ============================================================

    # Weaviate collection names start with a capital letter by convention
    COLLECTION_NAME = "KnowledgeFilter"

    # Delete collection if it already exists (fresh start for learning)
    if client.collections.exists(COLLECTION_NAME):
        print(f"Deleting existing collection: {COLLECTION_NAME}")
        client.collections.delete(COLLECTION_NAME)

    # Create collection (self_provided = we bring our own embeddings;
    # Weaviate automatically detects the vector size of 384 on first insert.
    # Weaviate Cloud free tier requires hfresh instead of hnsw.)
    collection = client.collections.create(
        name=COLLECTION_NAME,
        vector_config=Configure.Vectors.self_provided(
            vector_index_config=Configure.VectorIndex.hfresh(
                distance_metric=VectorDistances.COSINE,
            )
        ),
        properties=[
            Property(name="text", data_type=DataType.TEXT),
            Property(
                name="category",
                data_type=DataType.TEXT,
                tokenization=Tokenization.FIELD,
            ),
            Property(name="is_active", data_type=DataType.BOOL),
        ],
    )

    print(f"Created collection: {COLLECTION_NAME}")
    print("Distance: COSINE")


    # ============================================================
    # PART 4 — LOAD OUR KNOWLEDGE
    # ============================================================

    # Use Path(__file__).parent so this works no matter which folder you run from
    knowledge_path = Path(__file__).parent / "knowledge.json"

    with open(knowledge_path, "r", encoding="utf-8") as f:
        documents: list[dict[str, Any]] = json.load(f)

    print(f"Loaded {len(documents)} documents")


    # ============================================================
    # PART 5 — CREATE EMBEDDINGS
    # ============================================================

    print("Loading embedding model...")

    model = SentenceTransformer("all-MiniLM-L6-v2")  # outputs 384 numbers per document

    print("Embedding model ready!")

    texts = [document["text"] for document in documents]
    embeddings = model.encode(texts)

    print(f"Generated {len(embeddings)} embeddings")
    print(f"Embedding size: {len(embeddings[0])}")


    # ============================================================
    # PART 6 — CREATE WEAVIATE OBJECTS
    # ============================================================

    # In Qdrant these were PointStruct(id, vector, payload).
    # In Weaviate they are DataObject(properties, vector).
    # Weaviate generates a unique UUID for each object automatically.
    objects = []

    for i, embedding in enumerate(embeddings):
        obj = DataObject(
            properties=documents[i],  # {"text": ..., "category": ..., "is_active": ...}
            vector=embedding.tolist(),
        )
        objects.append(obj)


    # ============================================================
    # PART 7 — UPLOAD TO WEAVIATE
    # ============================================================

    insert_response = collection.data.insert_many(objects)
    error_count = len(insert_response.errors) if insert_response.has_errors else 0
    if insert_response.has_errors:
        print(f"Upload errors ({error_count}): {insert_response.errors}")

    expected_count = len(objects) - error_count
    print(f"Uploaded {expected_count}/{len(objects)} documents to Weaviate!")

    # Weaviate Cloud (hfresh) indexes vectors asynchronously in the background,
    # so wait a moment until all uploaded vectors are searchable.
    if expected_count > 0:
        print("Waiting for Weaviate to finish indexing...")
        indexed_count = 0
        for _ in range(15):
            indexed = collection.query.near_vector(
                near_vector=embeddings[0].tolist(),
                limit=expected_count,
            ).objects
            indexed_count = len(indexed)
            if indexed_count >= expected_count:
                break
            time.sleep(1)
        if indexed_count < expected_count:
            print(
                f"Warning: Only {indexed_count}/{expected_count} objects were indexed after 15s."
            )


    # ============================================================
    # PART 8 — SEARCH WEAVIATE
    # ============================================================

    def search(query: str, top_k: int = 3):
        return search_with_filter(query, None, top_k=top_k)


    def search_with_filter(query: str, query_filter=None, top_k: int = 3):
        # Convert the question into an embedding
        query_vector = model.encode(query).tolist()

        # Search Weaviate with an optional metadata filter
        results = collection.query.near_vector(
            near_vector=query_vector,
            limit=top_k,
            filters=query_filter,
            return_properties=["text", "category", "is_active"],
            return_metadata=MetadataQuery(distance=True),
        ).objects

        return results


    # Filter equivalent to Qdrant's must=[FieldCondition(key="category", match=MatchValue("reimbursement"))]
    reimbursement_filter = Filter.by_property("category").equal("reimbursement")


    # ============================================================
    # PART 9 — TEST SEARCH
    # ============================================================

    query = "How many vacation days do I get?"

    results = search_with_filter(query, reimbursement_filter, top_k=3)

    print("\nFiltered search results (category == 'reimbursement'):")

    for result in results:
        distance = result.metadata.distance
        if distance is not None:
            # Cosine similarity = 1 - cosine distance (higher score = better match)
            score = 1 - distance
            print(f"Score: {score:.3f} (Distance: {distance:.3f}) | Category: {result.properties['category']}")
        print(result.properties["text"])
        print()


    # ============================================================
    # PART 10 — CONNECT TO GROQ
    # ============================================================

    groq_client = Groq(api_key=GROQ_API_KEY)


    # ============================================================
    # PART 11 — ASK THE LLM
    # ============================================================

    def ask_llm(question: str, context: str):
        prompt = f"""
Answer the question using only the information provided below.

Context:
{context}

Question:
{question}

If the answer is not present in the context, say:
"I don't know based on the provided information."
"""
        messages: list[ChatCompletionMessageParam] = [
            {"role": "user", "content": prompt},
        ]

        response = groq_client.chat.completions.create(
            model="openai/gpt-oss-20b",  # repo default (or swap to "llama-3.3-70b-versatile")
            messages=messages,
            temperature=0,
        )

        if not response.choices:
            return ""
        return response.choices[0].message.content


    # ============================================================
    # PART 12 — COMPLETE RAG PIPELINE
    # ============================================================

    question = "How many vacation days do I get?"

    results = search(question, top_k=3)

    # Extract text from the search results
    context = "\n".join(
        str(result.properties["text"])
        for result in results
    )

    answer = ask_llm(question, context)

    print("\nFinal Answer:")
    print(answer)

finally:
    # Weaviate v4 holds an open gRPC connection, so always close it when done
    client.close()
    print("\nWeaviate connection closed.")
