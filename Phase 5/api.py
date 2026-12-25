from typing import Literal

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from groq.types.chat import ChatCompletionMessageParam
from pydantic import BaseModel

# Reuse your existing Groq client, model, and profile classes from UM.py
from UM import client, model, my_info, projects, temperature

# Create the FastAPI app
app = FastAPI()

# Allow the React frontend (localhost:5173) to call this backend from the browser
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# A single previous message in the conversation
class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


# Define what the user sends in the POST request body
class Question(BaseModel):
    question: str
    history: list[ChatMessage] = []  # Optional: previous messages for follow-up context


# Load your candidate data as JSON text (excluding phone number for privacy)
def load_candidate_data() -> str:
    info_json = my_info().model_dump_json(indent=2, exclude={"phone_no"})
    projects_json = projects().model_dump_json(indent=2)
    return f"INFO:\n{info_json}\n\nSKILLS AND PROJECTS:\n{projects_json}"


# Simple test route to check if the server is running
@app.get("/")
def home():
    return {"message": "Candidate API is running"}


# Main route: receives a question, loads data, asks Groq, streams back text
@app.post("/ask")
def ask(data: Question):
    candidate_data = load_candidate_data()

    system_prompt = (
        "You are an AI representative of Humesh Devendra Patil. "
        "Answer questions strictly using the candidate data below. "
        "Be honest and professional. If something is missing, say you do not have that information. "
        "Do not make anything up.\n\n"
        f"{candidate_data}"
    )

    messages: list[ChatCompletionMessageParam] = [
        {"role": "system", "content": system_prompt},
    ]

    # Add earlier conversation turns (last 20 messages) so follow-up questions work
    for msg in data.history[-20:]:
        if msg.role == "user":
            messages.append({"role": "user", "content": msg.content})
        else:
            messages.append({"role": "assistant", "content": msg.content})

    # Add the new question at the end
    messages.append({"role": "user", "content": data.question})

    # Ask Groq to stream the answer word by word
    stream = client.chat.completions.create(
        model=model,
        messages=messages,
        temperature=temperature,
        stream=True,
    )

    # Generator function: sends each piece of text as soon as Groq produces it
    def generate_reply():
        for chunk in stream:
            if not chunk.choices:
                continue
            text = chunk.choices[0].delta.content
            if text:
                yield text

    return StreamingResponse(generate_reply(), media_type="text/plain")
