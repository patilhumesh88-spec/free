import os
from dotenv import load_dotenv
from groq import Groq
from groq.types.chat import ChatCompletionMessageParam
load_dotenv()
my_api_key = os.getenv("GROQ_API_KEY")
if not my_api_key:
    raise ValueError("GROQ_API_KEY environment variable not set")
client=Groq(api_key=my_api_key)
model="openai/gpt-oss-20b"

knowledge_base= {
    "dressing style":"elon mainly wears black t shirt and black color clothes",
    "medical_condition":"he is very very fat ,and no good body structure"
    }
def retrieve_info(QUE):
    QUE=QUE.lower()
    if "dressing style" in QUE:
        return knowledge_base["dressing_style"]
    elif "medical condition" in QUE:
        return knowledge_base["medical_condition"]
    else:
        return None

def ask_llm(question: str):   
    context=retrieve_info(QUE)                                                                                                                             
    sys_prompt = f"""answer in one line only or from the available knowldge{context} """                                                                                                                 
    messages: list[ChatCompletionMessageParam] = [                                                                                                         
        {"role": "system", "content": sys_prompt},                                                                                                         
        {"role": "user", "content": question},                                                                                                             
    ]                                                                                                                                                      
    response = client.chat.completions.create(                                                                                                             
        model=model,                                                                                                                                       
        messages=messages,                                                                                                                                 
    )                                                                                                                                                      
    return response.choices[0].message.content


QUE="what brand underwear he wears?"
print(ask_llm(QUE))