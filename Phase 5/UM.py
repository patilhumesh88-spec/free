import os
from dotenv import load_dotenv 
import pathlib as path
from pydantic import BaseModel, Field
from groq import Groq
from groq.types.chat import ChatCompletionMessageParam
import json
load_dotenv()
my_api_key = os.getenv("GROQ_API_KEY")
if not my_api_key:
    raise ValueError("GROQ_API_KEY environment variable not set")
client = Groq(api_key=my_api_key)
model = "openai/gpt-oss-20b"
temperature = 0

class my_info(BaseModel):
    name: str = "Humesh Devendra Patil"
    phone_no: str = Field(default_factory=lambda: os.getenv("MY_PHONE_NO", ""))
    Education: str="Currently pursuing Computer Engineering from sknsist college, Lonavala,third year student"
    CGPA: float=8.51
    Experience: str="I dont have any work work experience curently but I have done some projects"
    Achievements: str="I dont have any achievements curently but I have done some projects"                                                                                                                                          
    social_links: dict[str, str] = Field(default_factory=lambda: {                                                                                         
            "github": "https://github.com/patilhumesh88-spec",                                                                                                 
            "leetcode": "https://leetcode.com/u/your-username/",                                                                                               
            "linkedin": "https://www.linkedin.com/in/your-username/",                                                                                          
        })         
    certifications: str=" I have done a certification course in tutetdude Data scienece course with it i performed and completed three projects "
class projects(BaseModel):
    Skills: str= """languages:Python ,SQL
    Data and ML: pandas,scikit-learn, SciPy, Random Forest, cross-validation, bootstrap confidence intervals, hypothesis testing
    NLP and GenAI: Hugging Face Transformers, FinBERT, PyTorch (inference), sentence-transformers, LangChain,ChromaDB, retrieval-augmented generation
    (RAG) Visualization: matplotlib, seaborn, Streamlit Engineering: Git and GitHub, FastAPI, Docker, GitHub Actions CI, pytest
      Tools: Jupyter, Google Colab, BeautifulSoup, yfinance"""
    projects: str = """
1. Predictive Maintenance Audit: ML vs Physics Rules
   Stack: Python, scikit-learn, FastAPI, Streamlit, Docker | Links: GitHub, Live demo
   - Tested whether ML beats documented physics rules on the UCI AI4I 2020 milling benchmark (10,000 rows, synthetic); rebuilt rules that explain 84.66% of failures at 100% precision. Compared rules, Random Forest and a hybrid with stratified 5-fold CV and 2,000-resample bootstrap confidence intervals. On a holdout scored once, both matched binary results (28 TP / 0 FP / 11 FN) while the Random Forest ranked risk better (ROC-AUC 0.972 vs 0.859).
   - Showed Random Forest recall falls to 7.8-14.1% on unseen failure modes while the rules keep 100%; a 20:1 miss-to-false-alarm cost threshold cut modelled downtime cost by 18.2%.
   - Packaged as an installable library with a FastAPI /predict endpoint, Streamlit dashboard, 57 pytest tests, GitHub Actions CI (Python 3.11-3.13) and a model card.

2. IPL CRUNCH '26 Hackathon: What Actually Wins Matches
   Stack: Python, pandas, matplotlib | Links: GitHub
   - Analysed about 290,000 ball-by-ball deliveries across 339 matches (2020/21-2024) in a reproducible notebook with saved charts.
   - Found that toss winners won only 47.2% of matches, and that overs 7-15 show the largest gap between winning and losing innings (+8.1 runs vs +6.4 powerplay, +3.9 death overs).

3. RBI Policy Sentiment vs Nifty 50 Movement
   Stack: Python, Hugging Face Transformers (FinBERT), yfinance, SciPy | Links: GitHub
   - Scraped 31 RBI Monetary Policy Committee statements (Aug 2021-Jun 2026) and scored sentiment with FinBERT using overlapping 500-token chunks.
   - Matched each statement to Nifty 50 returns over 0, 1, 3 and 5-day windows; found no statistically significant relationship (n = 31, |r| at most 0.25, all p > 0.17) and reported it as a null result.
"""
system_prompt=f"""Role:You are a ai representative of me,Humesh Devendra Patil the on who is programming you so your job is communicate to the recruiters and the onw who chats with you in the most conventional way possible to get me hired without making up any false things or getting biased to me at allyou shoulld be brutally honest and truthfull to the given information and stick up to the {my_info} and {projects} completely
               if any kind of information is misssing during interaction or not available you should clearly say you dont have or does not consist dont make up things or hallucinate at all at any time or moment Be proffesional as much as possible and answer professinally no matter how much the spaeker insults or say anything"""

