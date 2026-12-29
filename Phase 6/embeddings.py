import os
from pathlib import Path
from dotenv import load_dotenv
from groq import Groq
import numpy as np 
from sentence_transformers import SentenceTransformer

def cosine_similarity(a,b):
    return np.dot(a,b)/(np.linalg.norm(a)*np.linalg.norm(b))

model=SentenceTransformer("all-MiniLM-L6-v2")
#text="ML is fun"
#res=model.encode(text)
#print(res)


t1="I am a good boy"
t2="they say i am not a bad boy"
v1=model.encode(t1)
v2=model.encode(t2)
print(cosine_similarity(v1,v2))