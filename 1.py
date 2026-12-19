import os
from dotenv import load_dotenv
from groq import Groq

load_dotenv()
my_api_key = os.getenv("GROQ_API_KEY")
if not my_api_key:
    raise ValueError("GROQ_API_KEY environment variable not set")

client = Groq(api_key=my_api_key)
model = "openai/gpt-oss-20b"
temperature = 1.5
system_prompt = (
    "You are a worldbuilding expert who creates detailed, imaginative "
    "magical fantasy power systems with clear rules, costs, and limitations."
)
role = "user"
prompt = "Create a power system around space and cosmic energy "
messages = [
    {"role": "system", "content": system_prompt},
    {"role": role, "content": prompt},
]

response = client.chat.completions.create(
    model=model,
    messages=messages,
    temperature=temperature,
)
print(response.choices[0].message.content)
