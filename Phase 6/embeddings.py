import os
from dotenv import load_dotenv
from groq import Groq
import numpy as np 
from sentence_transformers import SentenceTransformer
from groq.types.chat import ChatCompletionMessageParam



load_dotenv()
my_api_key = os.getenv("GROQ_API_KEY")
if not my_api_key:
    raise ValueError("GROQ_API_KEY environment variable not set")
client=Groq(api_key=my_api_key)
model_groq="openai/gpt-oss-20b"
model=SentenceTransformer("all-MiniLM-L6-v2")

DOC=[
    "Employees receive 24 days of paid leave per year.",
   
    "Employees work from the office on Tuesday, Wednesday and Thursday. "
    "Monday and Friday are optional work-from-home days.",
   
    "Employees receive Rs 3000 per month for gym reimbursement.",
   
    "Employees can claim Rs 2000 per month for home internet.",
   
    "Employees have a 90 day notice period."
]
DOC_embedd=model.encode(DOC)


def cosine_similarity(a, b):
    denom = np.linalg.norm(a) * np.linalg.norm(b)
    if denom == 0:
        return 0.0
    return np.dot(a, b) / denom
def retrieve(query_embedd):
    scores=[]
    for i,emb in enumerate(DOC_embedd):
        score=cosine_similarity(query_embedd,emb)
        scores.append((score,DOC[i]))
    scores.sort(key=lambda x: x[0], reverse=True)
    return scores[0]

def ask_llm(question: str, context: str):
    sys_prompt = (
        f"Answer in one line using only this context: {context} "
        "If the context doesn't answer the question, say you don't know."
    )
    messages: list[ChatCompletionMessageParam] = [
        {"role": "system", "content": sys_prompt},
        {"role": "user", "content": question},
    ]
    response = client.chat.completions.create(
        model=model_groq,
        messages=messages,
        temperature=0,
    )
    if not response.choices:
        return ""
    return response.choices[0].message.content


if __name__ == "__main__":
    que = "how much vacation do i get?"
    query_embedd = model.encode(que)
    score, context = retrieve(query_embedd)
    print(f"Matched ({score:.2f}): {context}")
    answer = ask_llm(que, context)
    print(answer)
