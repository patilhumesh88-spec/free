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
prompt = "write a whole history of blackrock company from the naming to upto date covering every minute things it have done"
messages: list[ChatCompletionMessageParam] = [
    {"role": "user", "content": prompt}
]
stream = client.chat.completions.create(model=model, messages=messages, stream=True)
for chunk in stream:
    content=chunk.choices[0].delta.content
    if content:
        print(content,end="",flush=True)
