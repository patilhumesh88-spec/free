import os
from time import sleep
from dotenv import load_dotenv
from groq import Groq
from groq.types.chat import ChatCompletionMessageParam

load_dotenv()
my_api_key = os.getenv("GROQ_API_KEY")
if not my_api_key:
    raise ValueError("GROQ_API_KEY environment variable not set")
client=Groq(api_key=my_api_key)
model="openai/gpt-oss-20b"

Job_DES=f"""
        We are hiring a Backend python developer
        Requirements:
- Strong Python
- FastAPI or Django
- PostgreSQL
- Docker
- AWS
- REST APIs
- 2+ years of experience
"""
RESUME=f"""
Name: Rahul Sharma

Experience:
3 years as a Software Developer.

Skills:
Python, FastAPI, MySQL, Docker,
REST APIs, Git

Projects:
Built a food delivery backend using
FastAPI and MySQL.

Deployed applications using Docker.
"""
def ask_llm(system_prompt: str, user_prompt: str):
    messages: list[ChatCompletionMessageParam] = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]
    response = client.chat.completions.create(
        model=model,
        messages=messages,
        temperature=0,
    )
    if not response.choices:
        return ""
    return response.choices[0].message.content or ""


def step1_res_extract(resume: str):
    system_prompt = (
        "You are a professional HR assistant. Extract the candidate's skills and years/entries of experience "
        "from the provided resume. Return only those facts and do not invent any skills or experience."
    )
    user_prompt = (
        f"Extract the skills and experience from this resume:\n{resume}\n"
        "Return them in a concise list format."
    )
    return ask_llm(system_prompt, user_prompt)


def step2_Job_Des_extract(job_description: str):
    system_prompt = (
        "You are a professional HR assistant. Extract the requirements from the provided job description. "
        "Return only the job description requirements and do not invent any new requirements."
    )
    user_prompt = (
        f"Extract the requirements from this job description:\n{job_description}\n"
        "Return only the requirements in a list format."
    )
    return ask_llm(system_prompt, user_prompt)


def step3_match(candidate_skills: str, job_description: str):
    system_prompt = (
        "You are a professional HR assistant. Match the candidate's skills and experience against the "
        "job description requirements. Return a match percentage and a short verdict on whether the candidate is a good fit."
    )
    user_prompt = (
        f"Compare and match the candidate profile against the job description.\n"
        f"JOB_DESCRIPTION:\n{job_description}\n\n"
        f"CANDIDATE_PROFILE:\n{candidate_skills}"
    )
    return ask_llm(system_prompt, user_prompt)


if __name__ == "__main__":
    candidate = step1_res_extract(RESUME)
    print(candidate)
    sleep(2)
    jd = step2_Job_Des_extract(Job_DES)
    print(jd)
    sleep(2)
    score = step3_match(candidate, jd)
    print(score)
