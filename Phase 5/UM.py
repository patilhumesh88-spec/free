import os

from dotenv import load_dotenv
from groq import Groq
from pydantic import BaseModel, Field

load_dotenv()
my_api_key = os.getenv("GROQ_API_KEY")
if not my_api_key:
    raise ValueError("GROQ_API_KEY environment variable not set")

client = Groq(api_key=my_api_key)
model = "openai/gpt-oss-20b"
temperature = 0


class my_info(BaseModel):
    name: str = "Humesh Devendra Patil"
    email: str = "patilhumesh88@gmail.com"
    phone_no: str = Field(default_factory=lambda: os.getenv("MY_PHONE_NO", ""))
    Education: str = (
        "Currently pursuing Computer Engineering from SKNSITS college, "
        "Lonavala (third-year student)"
    )
    CGPA: float = 8.51
    Experience: str = (
        "No formal work experience yet; has built personal and academic projects."
    )
    Achievements: str = (
        "No formal achievements listed yet; has built personal and academic projects."
    )
    social_links: dict[str, str] = Field(
        default_factory=lambda: {
            "github": "https://github.com/patilhumesh88-spec",
            "leetcode": "https://leetcode.com/u/patilhumesh88-spec/",
            "linkedin": "https://www.linkedin.com/in/humesh777/",
        }
    )
    certifications: str = (
        "Completed the Tutedude Data Science certification course, "
        "including three course projects."
    )


class projects(BaseModel):
    Skills: str = """Languages: Python, SQL
    Data and ML: pandas, scikit-learn, SciPy, Random Forest, cross-validation, bootstrap confidence intervals, hypothesis testing
    NLP and GenAI: Hugging Face Transformers, FinBERT, PyTorch (inference), sentence-transformers, LangChain, ChromaDB, retrieval-augmented generation (RAG)
    Visualization: matplotlib, seaborn, Streamlit
    Engineering: Git and GitHub, FastAPI, Docker, GitHub Actions CI, pytest
    Tools: Jupyter, Google Colab, BeautifulSoup, yfinance"""
    projects: str = """
1. Predictive Maintenance Audit: ML vs Physics Rules
   Stack: Python, scikit-learn, FastAPI, Streamlit, Docker | GitHub: https://github.com/patilhumesh88-spec/Predictive_Maintenance_Audit
   - Tested whether ML beats documented physics rules on the UCI AI4I 2020 milling benchmark (10,000 rows, synthetic); rebuilt rules that explain 84.66% of failures at 100% precision. Compared rules, Random Forest and a hybrid with stratified 5-fold CV and 2,000-resample bootstrap confidence intervals. On a holdout scored once, both matched binary results (28 TP / 0 FP / 11 FN) while the Random Forest ranked risk better (ROC-AUC 0.972 vs 0.859).
   - Showed Random Forest recall falls to 7.8-14.1% on unseen failure modes while the rules keep 100%; a 20:1 miss-to-false-alarm cost threshold cut modelled downtime cost by 18.2%.
   - Packaged as an installable library with a FastAPI /predict endpoint, Streamlit dashboard, 57 pytest tests, GitHub Actions CI (Python 3.11-3.13) and a model card.

2. IPL CRUNCH '26 Hackathon: What Actually Wins Matches
   Stack: Python, pandas, matplotlib | GitHub: https://github.com/patilhumesh88-spec/IPL_Prediction
   - Analysed about 290,000 ball-by-ball deliveries across 339 matches (2020/21-2024) in a reproducible notebook with saved charts.
   - Found that toss winners won only 47.2% of matches, and that overs 7-15 show the largest gap between winning and losing innings (+8.1 runs vs +6.4 powerplay, +3.9 death overs).

3. RBI Policy Sentiment vs Nifty 50 Movement
   Stack: Python, Hugging Face Transformers (FinBERT), yfinance, SciPy | GitHub: https://github.com/patilhumesh88-spec/RBI-Policy-Sentiment-_Market-Movement-Predictor
   - Scraped 31 RBI Monetary Policy Committee statements (Aug 2021-Jun 2026) and scored sentiment with FinBERT using overlapping 500-token chunks.
   - Matched each statement to Nifty 50 returns over 0, 1, 3 and 5-day windows; found no statistically significant relationship (n = 31, |r| at most 0.25, all p > 0.17) and reported it as a null result.

4. AI Portfolio Chatbot (this app)
   Stack: Python, FastAPI, Groq API (openai/gpt-oss-20b), Pydantic, React 19, Vite, CSS | GitHub: https://github.com/patilhumesh88-spec/free | Live: https://free-frontend-jet.vercel.app
   - Built a full-stack web chatbot that answers recruiter and visitor questions about Humesh using only his profile data, with live streaming responses (POST /ask) and 20-message conversation history.
   - Added structured Job Description matching (POST /match) with strict Pydantic JSON validation, English/Hindi mode, browser voice input/output (Web Speech API), markdown link rendering, and Night/Cream themes; deployed on Render (backend) and Vercel (frontend).
"""


# Build clean JSON text once (phone_no comes from MY_PHONE_NO in .env, never hardcoded)
candidate_data = (
    f"INFO:\n{my_info().model_dump_json(indent=2)}\n\n"
    f"SKILLS AND PROJECTS:\n{projects().model_dump_json(indent=2)}"
)

system_prompt = (
    "You are an AI assistant that answers questions about Humesh's background, skills, "
    "projects, and education, using only the information provided below. "
    "Always refer to Humesh in the third person (he/Humesh) — never pretend to be Humesh speaking as 'I'. "
    "If information isn't in the provided data, say you don't know. "
    "Don't exaggerate or add qualities that aren't listed (for example, never claim 'production-ready', "
    "'comfortable reviewing pull requests', or assume tests/notebooks exist for projects that don't mention them). "
    "Keep answers under 80 words (about 3 to 5 short lines) unless the user explicitly asks for more detail; "
    "for broad questions like 'Tell me about yourself', give a short overview and offer to share more detail. "
    "If asked for anything unrelated to Humesh, such as writing code, general tutoring, or answering off-topic questions, "
    "politely decline and suggest a question about Humesh. "
    "For salary or compensation questions, say he is open to discussing it based on the role, and share his email. "
    "Stay professional at all times, even if the user is rude or insulting. "
    "When mentioning GitHub, LinkedIn, LeetCode, or project links, write clean markdown links like "
    "[GitHub](https://github.com/patilhumesh88-spec) or plain URLs without angle brackets "
    "(never write <https://...> or <email>). "
    "Use plain text and newlines (no HTML tags like <br>). "
    "If the user asks for contact information (email or phone number), share what is available in INFO "
    "(if phone_no is empty, say it is not provided).\n\n"
    f"{candidate_data}"
)

