from typing import Literal

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from groq.types.chat import ChatCompletionMessageParam
from pydantic import BaseModel

# Reuse your existing Groq client, model, temperature, and system prompt from UM.py
from UM import client, model, system_prompt, temperature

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


# Simple test route to check if the server is running
@app.get("/")
def home():
    return {"message": "Candidate API is running"}


# Main route: receives a question, asks Groq with your profile prompt, streams back text
@app.post("/ask")
def ask(data: Question):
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
