import os
from dotenv import load_dotenv
from groq import Groq
from groq.types.chat import ChatCompletionMessageParam
load_dotenv()
my_api_key = os.getenv("GROQ_API_KEY")
if not my_api_key:
    raise ValueError("GROQ_API_KEY environment variable not set")
client=Groq(api_key=my_api_key)
model="openai/gpt-oss-20b"

knowledge_base = {
    "leave policy": "Employees receive 24 days of paid leave per year.",
    "office hours": "Core working hours are 10 AM to 6 PM, Monday to Friday.",
}


def retrieve_info(question: str):
    q = question.lower()
    if "leave" in q or "vacation" in q:
        return knowledge_base["leave policy"]
    elif "office hours" in q or "working hours" in q:
        return knowledge_base["office hours"]
    else:
        return None

def ask_llm(question: str):
    context = retrieve_info(question)
    if context is None:
        sys_prompt = (
            "Answer in one line using only the available knowledge. "
            "No relevant context was found, so say you don't know."
        )
    else:
        sys_prompt = (
            f"Answer in one line using only this knowledge: {context} "
            "If it doesn't answer the question, say you don't know."
        )
    messages: list[ChatCompletionMessageParam] = [
        {"role": "system", "content": sys_prompt},
        {"role": "user", "content": question},
    ]
    response = client.chat.completions.create(
        model=model,
        messages=messages,
        temperature=0,
    )
    if not response.choices:
        return ""
    return response.choices[0].message.content


if __name__ == "__main__":
    QUE = "What is the company gym reimbursement limit?"
    print(ask_llm(QUE))
