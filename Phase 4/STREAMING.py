import os
from dotenv import load_dotenv
from groq import Groq
from groq.types.chat import ChatCompletionMessageParam

load_dotenv()
my_api_key = os.getenv("GROQ_API_KEY")
if not my_api_key:
    raise ValueError("GROQ_API_KEY environment variable not set")
client = Groq(api_key=my_api_key)
model = "openai/gpt-oss-20b"


def main() -> None:
    prompt = "write a whole history of blackrock company from the naming to upto date covering every minute things it have done"
    messages: list[ChatCompletionMessageParam] = [
        {"role": "user", "content": prompt}
    ]
    stream = client.chat.completions.create(model=model, messages=messages, stream=True)
    for chunk in stream:
        if not chunk.choices:
            continue
        content = chunk.choices[0].delta.content
        if content:
            print(content, end="", flush=True)
    print()


if __name__ == "__main__":
    main()
