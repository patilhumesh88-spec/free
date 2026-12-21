import json
import os
from typing import Literal
from dotenv import load_dotenv
from groq import Groq
from groq.types.chat import ChatCompletionMessageParam
from groq.types.chat.completion_create_params import ResponseFormat
from pydantic import BaseModel, ConfigDict

load_dotenv()
my_api_key = os.getenv("GROQ_API_KEY")
if not my_api_key:
    raise ValueError("GROQ_API_KEY environment variable not set")

client = Groq(api_key=my_api_key)
model = "openai/gpt-oss-20b"
temperature = 0


class TicketDetails(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str
    phone_no: str
    reason_of_raising_ticket: str


schema_dict = TicketDetails.model_json_schema()
schema = json.dumps(schema_dict, indent=2)
response_format: ResponseFormat = {
    "type": "json_schema",
    "json_schema": {
        "name": "ticket_details",
        "strict": True,
        "schema": schema_dict,
    },
}

text_prompts = [
    "hello my name is humesh and i have joined the classes of germany but i am unable to keep up and can you please switch me another new class where i can learn and from the start my mail is patilhumesh88@gmail.com and phone no 8822334455",
]
system_prompt = (
    "You are a customer ticket collection system. "
    "Extract only the customer's name, phone number, and reason for raising the ticket "
    "from the user's message. Return the result strictly as valid JSON matching this schema, "
    f"using the exact keys `name`, `phone_no`, and `reason_of_raising_ticket`:\n{schema}"
)
role: Literal["user"] = "user"


for prompt in text_prompts:
    messages: list[ChatCompletionMessageParam] = [
        {"role": "system", "content": system_prompt},
        {"role": role, "content": prompt},
    ]

    response = client.chat.completions.create(
        model=model,
        messages=messages,
        temperature=temperature,
        response_format=response_format,
    )
    content = response.choices[0].message.content
    if not content:
        raise ValueError("Model returned an empty response")

    ticket = TicketDetails.model_validate_json(content)
    print(ticket.model_dump_json(indent=2))
    print(ticket.name)
    print(ticket.phone_no)
    print(ticket.reason_of_raising_ticket)
