import os
from dotenv import load_dotenv
from groq import Groq

load_dotenv()
my_api_key = os.getenv("GROQ_API_KEY")
if not my_api_key:
    raise ValueError("GROQ_API_KEY environment variable not set")

client = Groq(api_key=my_api_key)
model = "openai/gpt-oss-20b"
role = "user"
prompt = "Write a short poem about the anime."
messages = [{"role": role, "content": prompt}]

response = client.chat.completions.create(model=model, messages=messages)
print(response.choices[0].message.content)
