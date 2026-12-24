import os
import pathlib as path
from dotenv import load_dotenv
from groq import Groq
from groq.types.chat import ChatCompletionMessageParam
from time import sleep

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
    response=client.chat.completions.create(model=model,messages=messages)
    return response.choices[0].message.content

def step1_res_extract(resume: str):
    system_prompt=f""" 
                you are the professional hr assistant .Extract the skills from the candidate resume which is provided 
                only return the skills and no other information as well as don't invent new any skills by yourself.
"""
    user_prompt=f"""
                Extract the skill form this resume {resume} and return only the skills in a list format.
"""
    return ask_llm(system_prompt,user_prompt)

def step2_Job_Des_extract(job_description: str):
    system_prompt=f""" 
                you are the professional hr assistant .Extract the Job Description from the candidate resume which is provided 
                only return the Job Description and no other information as well as don't invent new any Job Description by yourself.
"""
    user_prompt=f"""
                Extract the Job Description form this resume {job_description} and return only the Job Description in a list format.
"""
    return ask_llm(system_prompt,user_prompt)

def step3_match(candidate_skills,job_description):
    system_prompt=f""" 
                you are the professional hr assistant .Match the candidate skills with the job description and return the it in the percentage format whether its a good match or not also produce a short verdict and whether its a good fit or not .
"""
    user_prompt=f"""
               compare and match the skills
               JOB_DESCRIPTION :
               {job_description}
               candidate_skills:
               {candidate_skills}.
"""
    return ask_llm(system_prompt,user_prompt)

candidate=step1_res_extract(RESUME)
print(candidate)
sleep(2)
jd=step2_Job_Des_extract(Job_DES)
print(jd)
sleep(2)
score=step3_match(candidate,jd)
print(score)
