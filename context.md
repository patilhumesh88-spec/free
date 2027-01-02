# AI Engineering — Project Context

Single source of truth for catching up on the `ai-engineering` repository at the start of every session. Keep this file updated as new phases, scripts, dependencies, and conventions are added.

---

## 1. Repository Overview
- **Path:** `C:\Users\Lenovo\ai-engineering`
- **Remote:** `https://github.com/patilhumesh88-spec/free.git` (`main` branch)
- **Python:** `3.11` (`.python-version`, `requires-python = ">=3.11"`)
- **Package Manager:** `uv` (single root project — no per-phase `.venv/` or `pyproject.toml`)
- **LLM Provider:** Groq API (`GROQ_API_KEY` loaded from root `.env` via `python-dotenv`)
- **Default Model:** `openai/gpt-oss-20b` (note: free tier has a **100 RPD** daily request limit on this model)
- **Editor Note:** `.vscode/settings.json` enables `"python.terminal.useEnvFile": true`. Always keep Groq SDK type annotations (`ChatCompletionMessageParam`, `ResponseFormat`, `Literal[...]`) so Pylance has no red squiggles.

---

## 2. Directory Structure
```text
ai-engineering/
├── .env                          # API keys (gitignored — never commit)
├── .gitignore                    # Ignores .env, .venv/, __pycache__/, .vscode/, .eva_cache/, node_modules/, dist/
├── .python-version               # 3.11
├── .venv/                        # Shared root venv for all phases (gitignored)
├── .vscode/settings.json         # Editor config (gitignored)
├── AGENTS.md                     # Auto-loads context.md at session start in Antigravity
├── context.md                    # This file (renamed from README.md)
├── pyproject.toml                # Root uv project config (readme = "context.md")
├── uv.lock                       # Locked dependency versions
├── Phase 1/
│   └── 1.py                      # Multi-prompt Groq chat completion basics
├── Phase 2/
│   └── json_pydantic.py          # Strict JSON Schema structured output with Pydantic v2
├── Phase 3/
│   ├── .gitkeep
│   ├── EVA_V1.py                 # Single-pass PDF/DOCX/HTML/TXT Resume Evaluator (formerly RES_REV.py)
│   ├── EVA_V2.py                 # Council-optimized Evaluator + LEGIT + ATS + opt-in classic text ReAct (--react) (formerly EVA.py)
│   ├── Atharv_Lalage_Resume.57f005fd.pdf # Local test resume (untracked — avoid committing PII)
│   ├── Harsh_Pandhe_Resume.pdf   # Local test resume (untracked — avoid committing PII)
│   └── Humesh_Patil_Resume.pdf   # Local test resume (untracked — avoid committing PII)
├── Phase 4/
│   ├── .gitkeep                  # Placeholder for Phase 4 work
│   ├── PROMPT_CHAINING.py        # Basic 3-step prompt chaining demo (resume -> JD -> match)
│   └── STREAMING.py              # Groq streaming completion demo (moved from root)
├── Phase 5/
│   ├── api.py                    # FastAPI backend (POST /ask streaming, POST /match JD JSON, EN/HI, CORS)
│   ├── requirements.txt          # Pinned 5 backend deps for Render deploy only (local dev uses root uv .venv)
│   ├── UM.py                     # Candidate profile models, Groq client, real links, and single system_prompt
│   └── frontend/                 # React 19 + Vite 6 + CSS Chat UI (_humesh7, Night/Cream glass, voice, seasons)
│       ├── .env.example          # Documents VITE_API_URL for Vercel deployment
│       ├── index.html
│       ├── package.json
│       ├── package-lock.json
│       ├── vite.config.js
│       └── src/
│           ├── App.css
│           ├── App.jsx
│           └── main.jsx
└── Phase 6/
    ├── CHAN_DB.md                # Beginner Qdrant vs Weaviate comparison guide for RAG_VectorDB.py
    ├── embeddings.py             # Basic semantic RAG system (all-MiniLM-L6-v2 + NumPy cosine_similarity + Groq)
    ├── knowledge.json            # Sample HR knowledge array read by RAG_VectorDB.py (text, category, is_active)
    ├── RAG_intro.py              # Beginner RAG intro (dict knowledge base + keyword retrieve_info + Groq)
    └── RAG_VectorDB.py           # 12-part Weaviate Cloud RAG pipeline (all-MiniLM-L6-v2 + hfresh + Groq)
```

---

## 3. Installed Dependencies (Root `.venv/`)
Managed via `uv add` in root `pyproject.toml`:
| Package | Version | Purpose |
| --- | --- | --- |
| `groq` | `1.7.0` | Groq API client (`client.chat.completions.create`) |
| `pydantic` | `2.14.4` | Schema definition (`BaseModel`, `ConfigDict`) & validation (`model_validate_json`) |
| `python-dotenv` | `1.2.4` | Loads `GROQ_API_KEY` from root `.env` (walks up parent dirs automatically) |
| `pypdf` | `7.4.2` | PDF text extraction (`PdfReader`) |
| `python-docx` | `1.2.0` | DOCX text extraction (paragraphs + tables) |
| `beautifulsoup4` | `4.15.0` | HTML text extraction (strips `script`/`style`/`noscript`) |
| `fastapi` | `0.168.5` | Minimal backend API + `StreamingResponse` (`Phase 5/api.py`) |
| `uvicorn` | `0.58.0` | ASGI server to run `Phase 5/api.py` locally |
| `numpy` | `2.4.6` | Vector dot product & norm for `cosine_similarity` (`Phase 6/embeddings.py`) |
| `sentence-transformers` | `6.3.0` | Local text embeddings with `all-MiniLM-L6-v2` (`Phase 6/embeddings.py`, `RAG_VectorDB.py`) |
| `weaviate-client` | `4.25.1` | Weaviate Cloud v4 vector DB client (`Phase 6/RAG_VectorDB.py`) |

Always run scripts using the root venv:
```powershell
& 'c:\Users\Lenovo\ai-engineering\.venv\Scripts\python.exe' '<script_path>'
```

---

## 4. Phase-by-Phase Summary

### Phase 1 — Groq Basics (`Phase 1/1.py`)
- Loads `GROQ_API_KEY` from `.env`, initializes `Groq` client.
- Loops through a list of 3 creative prompts (fantasy power systems) using `temperature = 1.5` and `openai/gpt-oss-20b`.
- Establishes typing pattern for Pylance (`ChatCompletionMessageParam`, `role: Literal["user"] = "user"`).

### Phase 2 — Structured JSON Output (`Phase 2/json_pydantic.py`)
- Extracts `TicketDetails` (`name`, `phone_no`, `reason_of_raising_ticket`) from a support ticket message.
- Uses `temperature = 0`, Pydantic v2 `model_json_schema()` + `ConfigDict(extra="forbid")`, and Groq strict `json_schema` (`ResponseFormat`).
- Validates output in one step with `TicketDetails.model_validate_json(content)` and prints JSON + individual fields inside the loop.
- **Historical bugs fixed:** looping over a string instead of a list (burned ~100 RPD quota), `response_foramt` typo/unused, `temperature = 1.5` on extraction, schema vs prompt key mismatch, deprecated `schema_json()`, redundant `json.loads` + `ticket(...)` call outside loop, and removed unused `TIC_TRA/` / `Phase 2/.venv/` boilerplate.

### Phase 3 — Resume Evaluators (`Phase 3/EVA_V1.py` & `Phase 3/EVA_V2.py`)
#### `EVA_V1.py` (Single-pass baseline, formerly `RES_REV.py`)
- **Supported inputs:** `.pdf`, `.docx` (paragraphs + tables), `.html`/`.htm`, and `.txt`.
- **Schema (`ResumeEvaluation`):** `extracted_*`, `matched_*`, `missing_*`, `match_percentage` (`0–100`, validated with `@field_validator`), `verdict` (`"Strong Match"` / `"Moderate Match"` / `"Weak Match"`), and `summary`.
- **HR checklist:** Editable `DEFAULT_HR_REQUIREMENTS` in script, or override with `--hr-json <file.json>` (`skills`, `experience`, `projects` lists).
- **Output modes:** Formatted human-readable report by default (no duplicate JSON); pass `--json` for validated JSON output only.
- **Refusal lesson learned:** `openai/gpt-oss-20b` with `strict: True` can return plain-text refusals (`400 json_validate_failed`) if prompted as an automated hiring decider on unrelated/PII-heavy text. Keep system prompts framed as **informational parsing and comparison** with empty-list fallbacks for missing sections.
- **Verified:** Tested on HTML, DOCX (tables + paragraphs), PDF, and live on `Phase 3/Humesh_Patil_Resume.pdf` (78%, `Strong Match`).

#### `EVA_V2.py` (Council-optimized evaluator + `LEGIT` + `ATS` + opt-in `--react`, formerly `EVA.py`, 2,564 lines)
- **Core boundary:** *LLM reads/reasons and quotes facts; pure Python reconciles, checks links, scores ATS readiness, calculates match percentages, assigns verdicts, caches, and ranks.*
- **Quota efficiency:** `1 + N` calls max in default mode (`--jd` parsed once, `1` call per uncached resume, `0` extra calls for `LEGIT` & `ATS`); `0` calls on cached reruns via SHA-256 disk cache (`Phase 3/.eva_cache/`, gitignored; namespaces: `jd`, `resume`, `legit`, `react_text_resume`).
- **Schemas:** Strict nested Pydantic v2 (`JobChecklist`, `RequirementMatch`, `ResumeExtraction`) with **no redundant schema JSON in the prompt** and **no contact PII (`email`/`phone`) extraction**, plus `ExtractedLink`, `LinkCheckResult`, `LegitReport`, `ATSScoreReport`, `ReactRunPayload`, and extended `CandidateEvaluation`.
- **Safety & reliability:** `<job_description>` / `<resume_data>` prompt-injection delimiters, empty-evidence rejection for `met=True`, duplicate/paraphrase reconciliation (`unmatched_checklist_items`), 24,000-char truncation guard, `Retry-After` backoff on RPM/TPM `429`, graceful stop on daily RPD exhaustion, and per-file fault isolation.
- **Hyperlink & page extraction:** Pulls hidden clickable links from PDF `/Annots` `/URI`, DOCX `w:hyperlink` XML + anchor text, and HTML `<a href>`, plus visible URLs from text (strips punctuation, skips `mailto:`/`tel:`), plus PDF page count.
- **Tool 1 — `LEGIT` (Section 6B, pure Python stdlib, 0 deps / 0 LLM calls):** SSRF-guarded link diagnostics (`urllib` + `ipaddress` + `socket`), blocks non-HTTP schemes, localhost/private/link-local/reserved IPs on every redirect hop (max 5 hops, 5s timeout, 16 KB cap), checks HTTPS, raw IP, punycode (`xn--`), shorteners, cross-domain redirects, anchor-vs-destination mismatch, and HTML `<title>` soft-404s. Classifies `401`/`403`/`429`/`999` (e.g., LinkedIn) as `auth_or_bot_blocked` / `Unverified` (not `Broken`). Cached under `legit` (online runs only).
- **Tool 2 — `ATS` (Section 6C, pure Python, 0 LLM calls):** Transparent 5-pillar readiness rubric (`parseability` 20, `sections` 20, `keywords` 25, `impact` 20, `contact_hygiene` 15), reported **separately** from `match_percentage`. Word-boundary keyword matching (`C++` works, `Go` won't match `Google`, `C` won't match `contact`), small `SKILL_ALIASES` map, OR-splitting (`FastAPI or Flask`), and boolean-only contact checks (no raw email/phone stored or sent to the LLM).
- **Opt-in Classic Text ReAct Loop (Section 6D, `--react`, max 4 steps):** System prompt embeds all 7 explicit ReAct rules + fake-trace injection defense + `Thought: / Action: Tool_name(ARGUMENT) / Observation: / Final Answer:` format. Enforced in Python with `stop` sequences (with colons), tolerant markdown parser (handles `**Action:**`, backticks, quotes, multi-line `Final Answer:`), strips hallucinated `Observation:` lines, takes only the first `Action:`, repeat guard (`LEGIT()` ≡ `LEGIT("all")`, `ATS()` ≡ `ATS("full")`), single-URL `LEGIT("<url>")`, `ATS("full"|"keywords"|"sections")`, live trace (suppressed in `--json`), final strict `json_schema` `ResumeExtraction` step, and full trace caching under `react_text_resume`.
- **Deterministic weighted scoring:** Skills `50%`, Experience `30%`, Projects `20%` (normalized automatically if a category is empty); verdict thresholds `>=75` / `>=45` / `<45`.
- **Batch mode:** Supports single file OR folder with overlap-safe Top-N / Lowest-N ranking (`--top`, default `2`), showing `ATS XX/100` and link status tags side by side.
- **Usage:**
  ```powershell
  # Default fast mode (LEGIT live + ATS, 0 extra LLM calls)
  & 'c:\Users\Lenovo\ai-engineering\.venv\Scripts\python.exe' 'c:\Users\Lenovo\ai-engineering\Phase 3\EVA_V2.py' 'path\to\resume.pdf'

  # Offline fast mode (skip live HTTP checks in LEGIT)
  & 'c:\Users\Lenovo\ai-engineering\.venv\Scripts\python.exe' 'c:\Users\Lenovo\ai-engineering\Phase 3\EVA_V2.py' 'path\to\resume.pdf' --no-network

  # Opt-in classic text ReAct loop with live trace
  & 'c:\Users\Lenovo\ai-engineering\.venv\Scripts\python.exe' 'c:\Users\Lenovo\ai-engineering\Phase 3\EVA_V2.py' 'path\to\resume.pdf' --react --no-network

  # Folder batch + raw JD file (cached)
  & 'c:\Users\Lenovo\ai-engineering\.venv\Scripts\python.exe' 'c:\Users\Lenovo\ai-engineering\Phase 3\EVA_V2.py' 'resumes\' --jd 'jd.txt' --top 2

  # Custom HR JSON / JSON-only / bypass cache
  & 'c:\Users\Lenovo\ai-engineering\.venv\Scripts\python.exe' 'c:\Users\Lenovo\ai-engineering\Phase 3\EVA_V2.py' 'resume.pdf' --hr-json 'hr.json' --json --no-cache
  ```
- **Verified:** `py_compile` passed; all offline tests passed (0 API calls) covering SSRF guards, hyperlink extraction, offline & mocked `LEGIT`, `ATS` word-boundaries/aliases/no-PII, classic ReAct parser (`**Action:**`, Rule #3 truncation, fake `Observation:` stripping, repeat guard, trace suppression, 0-call cache hit), and `--help`.
- **Future improvement idea:** Support `any_of` OR-groups in Stage 3 `JobChecklist` scoring (currently OR-splitting is in `ATS` keyword matching only), save unit tests into a committed `tests/` folder, and deduplicate double cache-key checks on misses.

### Phase 4 — Prompt Chaining (`Phase 4/PROMPT_CHAINING.py`)
- Basic 3-step Groq prompt-chaining script: `step1_res_extract(resume)` → `step2_Job_Des_extract(job_description)` → `step3_match(candidate, jd)` with `sleep(2)` between calls.
- Fixed minimal runtime/typing errors: `ChatCompletionMessageParam` typing on `messages`, added `resume: str` / `job_description: str` parameters, and updated line 85 call from `step2_JD_extract(JD)` to `step2_Job_Des_extract(Job_DES)`.
- Note: `step2_Job_Des_extract` prompt wording still mentions "from the candidate resume" (left untouched per user request).

### Streaming Demo (`Phase 4/STREAMING.py`, moved from root)
- Minimal Groq streaming script using `client.chat.completions.create(model=model, messages=messages, stream=True)` and printing `chunk.choices[0].delta.content` with `flush=True`.
- Fixed Pylance typing (`ChatCompletionMessageParam` inline on `messages`) and removed the erroneous `from groq.types import chat` import (which had shadowed `client.chat`).
- Verified live against `openai/gpt-oss-20b` (`exit code 0`, streamed output).
- **Cleanup note:** Moved from repo root into `Phase 4/`; still has unused `import pathlib as path` and `from time import sleep`, no `if chunk.choices:` guard, and no trailing `print()`.

### Phase 5 — Full-Stack Candidate Chat (`Phase 5/`)
- **`UM.py`:** Candidate profile models (`my_info`, `projects`), Groq client (`openai/gpt-oss-20b`), real `github`/`leetcode`/`linkedin` + project repo URLs, `email` (`patilhumesh88@gmail.com`), runtime `phone_no` loaded from `MY_PHONE_NO` in `.env` (never hardcoded in git), clean JSON `candidate_data`, and the single `system_prompt` reused by `api.py`.
- **`api.py` (FastAPI + StreamingResponse):**
  - `GET /` health check, `POST /ask` accepting `{ "question": str, "history": [{ "role": "user"|"assistant", "content": str }], "job_description": str, "language": "en"|"hi" }` (`history` defaults to `[]`, capped to last `20` messages; optional `job_description` enables JD follow-ups in chat; `language` defaults to `"en"`).
  - `POST /match` (Step 8) accepts `{ "job_description": str, "language": "en"|"hi" }`, excludes `phone_no`, wraps `<candidate_data>` and `<job_description>`, calls Groq with strict `json_schema`, and returns validated `JobMatchResult` (`is_suitable`, `suitability_verdict` kept in English even in Hindi mode, `match_percentage`, `strengths`, `missing_skills`, `should_interview`, `interview_reason`, `summary`).
  - Reuses `client`, `model`, `temperature`, `my_info`, `projects`, and `system_prompt` from `UM.py`.
  - `CORSMiddleware` reads comma-separated `ALLOWED_ORIGINS` env var (defaults to `http://localhost:5173,http://127.0.0.1:5173`).
  - `Phase 5/requirements.txt` pins the 5 backend packages (`fastapi`, `uvicorn`, `groq`, `pydantic`, `python-dotenv`) for Render deployment only (local dev still uses root `uv` `.venv/`).
  - Uses explicit `if msg.role == "user": ... else: ...` narrowing for Pylance/Groq `ChatCompletionMessageParam`.
- **`frontend/` (React 19 + Vite 6 + plain CSS):**
  - Reads backend URL from `VITE_API_URL` (falls back to `http://127.0.0.1:8000`; documented in `.env.example`) for Vercel deployment.
  - Polished `_humesh7` ChatGPT-style UI (`App.jsx`, `App.css`):
    - Floating rounded translucent glass bars (`backdrop-filter: blur(18px)`) over a subtle animated ambient glow, with Night (`#0f172a` midnight slate, `#2563eb` user bubbles) & Cream (`#f6f0e1` warm cream, `#243b53` user bubbles) toggle (`humesh_theme`).
    - Collapsible **Tools** drawer: English / Hindi (`EN` / `हिंदी`, `humesh_language`), **Auto-Speak** toggle (`humesh_auto_speak`), **Season** ambient animation (`Auto` by calendar month: Dec–Feb snowfall, Mar–May cherry blossoms, Jun–Aug rain, Sep–Nov autumn leaves, with manual preview pills + **Animation On/Off** toggle, `humesh_season_fx` / `humesh_season_override`), and **Why Hire?**.
    - Free browser voice support: Speech-to-Text mic button (`SpeechRecognition`, `en-IN`/`hi-IN`) inside `.input-bar`, and Text-to-Speech **Speak / Stop** button (`speechSynthesis`, strips URLs/markdown) beside **Copy** below each completed reply.
    - Scroll-responsive **Match JD** panel (`humesh_job_description`) with `Expand JD` / `Shrink JD` toggle and animated color-coded match percentage progress bar.
    - Live streaming, typing animation, spinners & 5s Render cold-start hint, Enter to send (`Shift+Enter` for newline, IME-safe), mobile responsive (`100dvh`, `16px` mobile input), dependency-free structured markdown renderer (`renderMarkdown`: headings, bold/italic, rules, nested lists, tables, code blocks, unwraps `<https://...>`, converts `<br>` to `\n`, clickable links & `mailto:` emails), auto-scroll, `localStorage` history (`humesh_chat_history`, wrapped in `try/catch`), and **Clear Chat** button with Thanos Snap dust-wipe animation.
  - `.gitignore` updated with `node_modules/` and `dist/`.
- **Verified:** `npm run build` passed (`✓ built in 519ms`); offline `TestClient` verified CORS + `history` narrowing; live tests against Groq verified streaming (`613` chunks for `"Tell me about this candidate."`) and 2-turn memory (`"Tell me about his projects."` → `"Which one was the hardest?"` correctly resolved `"one"` to the projects and honestly declined to fabricate which was hardest).

### Phase 6 — RAG Intro, Embeddings & Vector DB (`Phase 6/`)
#### `RAG_intro.py`
- Beginner-friendly minimal RAG starter using an in-memory `knowledge_base` dict, keyword-based `retrieve_info(QUE)`, and `ask_llm(question: str)` injecting retrieved context into the system prompt with `openai/gpt-oss-20b`.
- **Fixes completed this session:** Fixed `messges=messsages` typo, added `str` / `ChatCompletionMessageParam` typing (resolving Pylance `reportCallIssue` & `reportAssignmentType`), removed unused `pathlib` import, added `return response.choices[0].message.content`, and separated `system` and `user` into two distinct dicts in `messages` (previously duplicate keys inside one dict caused `system` to overwrite `user`).
- **Known bugs to fix next (left untouched in user's file):**
  - Line 19: `knowledge_base["dressing_style"]` raises `KeyError` (dict key on line 13 is `"dressing style"` with a space).
  - Line 26: `retrieve_info(QUE)` reads global `QUE` instead of the `question` parameter.
  - Line 27: missing space before `{context}` and minor typo (`knowldge`).

#### `embeddings.py`
- Basic end-to-end semantic RAG system over 5 HR policy sentences (`DOC`): encodes documents & query with `SentenceTransformer("all-MiniLM-L6-v2")`, retrieves the top match via NumPy `cosine_similarity(a, b)`, prints `Matched (<score>): <context>`, and answers strictly from that context using Groq (`openai/gpt-oss-20b`, typed with `ChatCompletionMessageParam`).
- **Fixes completed this session:** Added missing `ChatCompletionMessageParam` import (user), renamed shadowed loop var `DOC` -> `emb` and passed `emb` into `cosine_similarity`, sorted explicitly by score (`key=lambda x: x[0]`), added `context: str`, fixed `sys_prompt` typo/grounding (`Answer in one line using only this context...`), removed unused `Path` import & commented-out demo lines, added trailing newline, and added retrieved-match debug print.
- **Verified:** `py_compile` passed (not run live to save Groq quota); `numpy==2.4.6` and `sentence-transformers==6.3.0` installed in root `pyproject.toml` / `uv.lock`.

#### `RAG_VectorDB.py` & `CHAN_DB.md` (Weaviate Cloud)
- 12-part beginner-friendly Weaviate Cloud conversion of the Qdrant RAG script: loads `REST_Endpoint`, `cluster_api_key`, and `GROQ_API_KEY` from root `.env` (`Gprc_Endpoint` in `.env` has a typo but isn't needed by `connect_to_weaviate_cloud`).
- Uses `weaviate-client==4.25.1` (`Configure.Vectors.self_provided` + `Configure.VectorIndex.hfresh(distance_metric=VectorDistances.COSINE)`), `KnowledgeFilter` collection with `Tokenization.FIELD` on `category`, `DataObject` / `insert_many` with `has_errors` check + async-indexing wait loop, `near_vector` with `Filter` (`search_with_filter` + `reimbursement_filter`) and `MetadataQuery(distance=True)` (`score = 1 - distance`), `Path(__file__).parent / "knowledge.json"` loaded via `json.load(f)`, `ChatCompletionMessageParam` typing with `openai/gpt-oss-20b`, and `try/finally: client.close()`.
- **Free-tier Weaviate Cloud gotchas discovered & fixed live:**
  1. `hnsw` is rejected with `422 CONFIG_NOT_ALLOWED` — free tier requires `hfresh`.
  2. `hfresh` indexes asynchronously right after `insert_many` (immediate search returned 0 hits) — added a short poll loop until all uploaded objects appear.
  3. **1-collection limit per cluster** (`429 USAGE_LIMIT_EXCEEDED`) — switching `Knowledge` → `KnowledgeFilter` failed until the old `Knowledge` collection was deleted.
- **Companion guide:** [CHAN_DB.md](Phase%206/CHAN_DB.md) gives a Qdrant-vs-Weaviate cheat sheet and part-by-part walkthrough.
- **Verified live:** Connected (`is_ready: True`, `is_live: True`), uploaded 6 lines from `knowledge.txt`, top match `Score: 0.426` (`"Employees receive 24 days of paid leave per year.",`), Groq answered `"24 days."`, connection closed cleanly.
- **Cleanup & filter update completed:** Converted `Phase 6/knowledge.txt` → [knowledge.json](Phase%206/knowledge.json) as 5 `{"text", "category"}` objects (`leave`, `work_policy`, `reimbursement`, `hr_policy`) and updated [RAG_VectorDB.py](Phase%206/RAG_VectorDB.py) to use `Tokenization.FIELD` on `category`, `search_with_filter()`, and `reimbursement_filter` (verified offline with `py_compile` + JSON schema check).

### Latest Session Checkpoint (2027-01-02 — Full Audit, `catchup.md` Deleted & Quick Fixes Applied)
- **Removed:** Deleted stale `catchup.md`.
- **Fixed across all phases (offline, 0 Groq calls):**
  - `pyproject.toml`: Updated placeholder `description`.
  - `Phase 1/1.py`: Removed dead commented-out duplicate block, fixed prompt typos, added empty-`choices` guard.
  - `Phase 2/json_pydantic.py`: Removed redundant pasted `{schema}` from `system_prompt` (`strict: True` already enforces it) and empty-`choices` guard.
  - `Phase 3/EVA_V1.py`: Removed redundant `schema_json` from prompt, added `MAX_RESUME_CHARS = 24_000`, DOCX header/footer extraction, empty-`choices` guard, and `APIConnectionError`/`APIStatusError` handling.
  - `Phase 3/EVA_V2.py`: Fixed relative URL normalization in `_clean_extracted_url()`, aligned redirect-limit `status="redirected"` with `legit_verdict="Warning"`, fixed stale `RES_REV.py` comment, added DOCX header/footer text & hyperlink scanning, and deduplicated double cache-key checks on cache misses (`check_cache=False`).
  - `Phase 4/STREAMING.py`: Removed unused `pathlib`/`sleep` imports, added `if not chunk.choices: continue`, trailing `print()`, and `if __name__ == "__main__":`.
  - `Phase 4/PROMPT_CHAINING.py`: Removed unused `pathlib` import, fixed `step2_Job_Des_extract` resume-vs-JD wording and typos, updated `step1_res_extract` to include experience, added `: str` types to `step3_match`, `temperature=0`, empty-`choices` guard, and `if __name__ == "__main__":`.
  - `Phase 5/api.py`: Added empty-question HTTP 400 validation, Groq error handling (429/502) on `/ask` and `/match`, mid-stream error catch, empty-`choices` check, and `Cache-Control`/`X-Accel-Buffering` SSE headers.
  - `Phase 5/frontend/index.html` & `App.jsx`: Added `_humesh7 — AI Chat` title + inline SVG favicon, final `decoder.decode()` UTF-8 flush (for Hindi/emoji), `try/catch` around remaining `localStorage` calls and `recognition.start()`, environment-neutral backend error message, `type="button"` on header/JD buttons, and removed unused `theme-btn` class.
  - `Phase 6/RAG_intro.py`: Fixed `dressing_style` `KeyError` (`"dressing style"`), fixed `retrieve_info(QUE)` global leak → `question`, fixed `knowldge{context}` typo & `None` handling, added `temperature=0`, empty-`choices` guard, `if __name__ == "__main__":`, and trailing newline.
  - `Phase 6/embeddings.py`: Guarded `cosine_similarity` against zero-norm vectors, added `temperature=0`, empty-`choices` guard, and `if __name__ == "__main__":`.
  - `Phase 6/RAG_VectorDB.py`: Adjusted indexing wait loop count for `insert_response.errors` + timeout warning, simplified `search()` to call `search_with_filter(query, None, top_k)`, added `temperature=0` and empty-`choices` guard.
  - `Phase 6/CHAN_DB.md`: Updated for `KnowledgeFilter`, `Tokenization.FIELD`, `Filter`/`search_with_filter`, `reimbursement_filter`, indexing timeout warning, and 1-collection free-tier limit.
- **User decisions applied (same session):**
  - Merged `"is_active": true` into `Phase 6/knowledge.json` (5 objects), added `DataType.BOOL` `is_active` property to `Phase 6/RAG_VectorDB.py` + `CHAN_DB.md`, and deleted `Phase 6/knowledge.txt`.
  - Replaced `Phase 6/RAG_intro.py` sample dict/query with clean HR policy examples (`"leave policy"`, `"office hours"`, unanswerable gym reimbursement query).
  - Translated Phase 5 `App.jsx` header buttons, Match JD panel labels, verdict badges, loading/typing indicators, and fetch errors into Hindi when `हिंदी` is selected (API enum stays English for Pydantic strict validation).
  - Kept `Phase 3/EVA_V2.py` `MODEL`/`PROMPT_VERSION` (`"eva-v1"`) cache keys untouched so existing `.eva_cache/` stays valid.
  - Replaced sample email/phone in `Phase 2/json_pydantic.py` with obvious dummy values (`alice@example.com` / `5550100123`).
- **Remaining optional items:** Live runs (`RAG_VectorDB.py` vs `KnowledgeFilter`, `EVA_V2.py --react`, Phase 5 Render/Vercel smoke test), `UM.py` hardest-project/hackathon outcome note, `Gprc_Endpoint` typo in local `.env`, and optional `EVA_V2.py` `any_of` OR-groups / `tests/`.

### Previous Session Checkpoint (2026-12-30 — Phase 6 Sync & Free-Tier Gotcha #3 Pushed)
- **Committed & pushed:** [RAG_VectorDB.py](Phase%206/RAG_VectorDB.py), [RAG_intro.py](Phase%206/RAG_intro.py), `Phase 6/knowledge.txt` (user's 6-item JSON with `"is_active": true`), and [context.md](context.md) (added Weaviate Cloud 1-collection free-tier limit note).
- **Kept excluded/untracked:** Only the 3 personal resume PDFs in `Phase 3/`.
- **Previous commit on `origin/main`:** `d6622fb` (Weaviate metadata filtering + [knowledge.json](Phase%206/knowledge.json)).
- **Next step:** Run [RAG_VectorDB.py](Phase%206/RAG_VectorDB.py) live against `KnowledgeFilter` (old `Knowledge` collection already cleared), decide whether to merge `"is_active": true` from `knowledge.txt` into `knowledge.json` (and remove `knowledge.txt`), and continue building out Phase 6 (e.g., chunking, top-k tuning, similarity threshold).

- **Previous milestone (2026-12-30 — Weaviate Filter + `knowledge.json` Pushed):**
- **Committed & pushed (`d6622fb`):** [RAG_VectorDB.py](Phase%206/RAG_VectorDB.py) (`KnowledgeFilter`, `Tokenization.FIELD`, `search_with_filter`, `reimbursement_filter`), [knowledge.json](Phase%206/knowledge.json) (5 `{"text", "category"}` objects), [CHAN_DB.md](Phase%206/CHAN_DB.md), and [context.md](context.md).

- **Previous milestone (2026-12-30 — Weaviate Cloud RAG Pushed):**
- **Committed & pushed (`9d4e9ab`):** [RAG_VectorDB.py](Phase%206/RAG_VectorDB.py), [CHAN_DB.md](Phase%206/CHAN_DB.md), [knowledge.txt](Phase%206/knowledge.txt), `pyproject.toml`, `uv.lock` (`weaviate-client==4.25.1`), and [context.md](context.md).
- **Previous commit on `origin/main`:** `4e3829e` (`embeddings.py` semantic RAG).

- **Previous milestone (2026-12-29 — Basic Semantic RAG in `embeddings.py` Pushed):**
- **Committed & pushed (`4e3829e`):** [embeddings.py](Phase%206/embeddings.py) and [context.md](context.md).
- **Left excluded/unstaged:** The 3 personal resume PDFs in `Phase 3/` (untracked) and the 1-line whitespace diff in `Phase 6/RAG_intro.py` (unstaged).

- **Previous milestone (2026-12-29 — Phase 6 Initial Embeddings Demo Pushed):**
- **Committed & pushed (`ce93e90`):** [embeddings.py](Phase%206/embeddings.py), [pyproject.toml](pyproject.toml), [uv.lock](uv.lock), and [context.md](context.md).
- **Safety note:** The 3 local personal resume PDFs in `Phase 3/` had been staged — they were unstaged and excluded from the commit. A 1-line whitespace edit in `Phase 6/RAG_intro.py` was also left unstaged.

- **Previous milestone (2026-12-29 — Session Ended, Phase 6 RAG Intro Pushed):**
- **Committed & pushed (`b786eb3`, checkpoint `727a7df`):** [RAG_intro.py](Phase%206/RAG_intro.py) — first Phase 6 script with dictionary knowledge base, keyword retrieval, and properly typed Groq `ChatCompletionMessageParam` messages.
- **Note:** Only `Phase 6/RAG_intro.py` and `context.md` were committed; untracked local resume PDFs in `Phase 3/` remain excluded. Also watch for unsaved/dirty VS Code tabs overwriting edits made to disk.

- **Previous milestone (2026-12-27 / 2026-12-28 — Phase 5 Guardrails, Conciseness & Chatbot Project Live):**
- **Committed & pushed (`d57f674`, triggers Render + Vercel redeploy):**
  - [UM.py](Phase%205/UM.py): Switched `Experience`/`Achievements`/`certifications` to third person, added Project #4 (**AI Portfolio Chatbot (this app)** with real GitHub & Vercel links, strictly factual features), and updated `system_prompt` to enforce: AI-assistant third-person identity, stay on topic (decline unrelated/code requests), no exaggeration (`"production-ready"`, PR reviews, unstated tests/notebooks), concise `<80` word replies (3–5 short lines, offer more detail), and salary reply pointing to Humesh's email.
  - [api.py](Phase%205/api.py): Reinforced `<80` word replies in Hindi mode (`POST /ask`) and anti-exaggeration rules in `match_prompt` (`POST /match`).
  - [App.jsx](Phase%205/frontend/src/App.jsx): Updated empty-state welcome line (EN/HI) to clearly state `"I'm an AI assistant that answers questions about Humesh..."`, tightened `Why Hire?` quick prompt to `<80` words, and hardened `INLINE_TOKEN_PATTERN` (`gi` flag, optional whitespace inside `(...)`, strips outer `*`/`**` inside link labels).
- **Verified offline (0 Groq calls):** `py_compile` + import/prompt checks on `UM.py`/`api.py`, `npm run build` (`602ms`), and markdown link regex edge-case check via `node`.
- **Optional next step:** Smoke-test the redeployed live app (off-topic prompt, salary, `"Tell me about yourself"`, projects); if `POST /ask` looks buffered on Render, consider adding `Cache-Control: no-cache` and `X-Accel-Buffering: no` headers plus a final `decoder.decode()` flush.
- **Live URLs:**
  - **Frontend (Vercel, Root Dir `Phase 5/frontend`):** `https://free-frontend-jet.vercel.app` (`VITE_API_URL` = Render URL, type **Config**).
  - **Backend (Render, Root Dir `Phase 5`):** `https://free-lrs4.onrender.com` (`ALLOWED_ORIGINS` = `https://free-frontend-jet.vercel.app`, `GROQ_API_KEY`, `PYTHON_VERSION=3.11.11`, `MY_PHONE_NO` optional — left unset publicly shows "not provided").
- **What was completed (2026-12-26 / 2026-12-27):**
  1. Completed **Step 8 JD Matching** (`POST /match` strict Pydantic `JobMatchResult`, optional `job_description` in `POST /ask`) with scroll-responsive **Match JD** panel, `Expand JD`/`Shrink JD` toggle, and color-coded animated progress bar.
  2. Added **Render + Vercel** deployment prep (`ALLOWED_ORIGINS`, `VITE_API_URL`, `Phase 5/requirements.txt`, `Phase 5/frontend/.env.example`), debugged and fixed `Invalid API Key` (401) and preview-vs-production CORS URLs.
  3. Fixed `<https://...>` angle-bracket links in `App.jsx` & `UM.py` and added a dependency-free **structured markdown renderer** (`renderMarkdown` + `renderInlineMarkdown` with fresh local `RegExp` per recursive call — fixed infinite-loop hang `fa58dab`).
  4. Polished `_humesh7` UI: floating rounded translucent glass bars, **Night** (bluish dark) / **Cream** (light) theme toggle, typing animation + blinking cursor, loading spinners + 5s Render cold-start hint, Enter-to-send (`Shift+Enter` newline), mobile responsive (`100dvh`), **Copy** + **Speak / Stop** buttons, **Clear Chat** with **Thanos Snap** dust-wipe animation.
  5. Added collapsible **Tools** drawer: **English / Hindi** (`EN` / `हिंदी` across `/ask` & `/match`), free browser **Speech-to-Text** mic button & **Text-to-Speech** (`Auto-Speak`), **Why Hire?**, and **month-based seasonal ambient animations** (`snow`, `blossom`, `rain`, `autumn` + `Auto`/preview pills + **Animation On/Off** toggle). Removed *Interview Questions* and *Export PDF* per user request; skipped *Upload Resume* for now.
  6. Stopped both local dev servers (`uvicorn` `8000`, `vite` `5173`). Final live build: `~19.9 KB CSS` + `~246 KB JS` (`~82 KB` gzipped); all UI/animations run client-side (0 extra Render load).
- **Suggested next step:** Begin Phase 6 (or next learning topic) or optionally add a 1-line "hardest project" note in `Phase 5/UM.py` / fix remaining Phase 1–4 audit items from `2026-12-24`.

- **Previous milestone (2026-12-26 — Phase 5 Polished, Clickable Links, Contact Info & `<br>` Fix):**
- **What was completed (2026-12-26):**
  1. Audited `Phase 5/` step-by-step (Steps 1–7) and confirmed all 7 assignment steps were implemented in beginner-friendly style.
  2. Polished [UM.py](Phase%205/UM.py): removed unused imports (`path`, `ChatCompletionMessageParam`, `json`), fixed typos (`SKNSITS`, `experience`, `Tutedude Data Science`), tidied `Skills` formatting, built clean JSON `candidate_data` with a single `system_prompt` reused by [api.py](Phase%205/api.py).
  3. Added real `github`, `leetcode`, `linkedin`, and 3 project repo URLs (pulled from local `Phase 3/Humesh_Patil_Resume.pdf`), added `email` (`patilhumesh88@gmail.com`), and included runtime `phone_no` loaded from `MY_PHONE_NO` in `.env` (never hardcoded in git) so the AI shares contact info when asked.
  4. Updated [App.jsx](Phase%205/frontend/src/App.jsx) & [App.css](Phase%205/frontend/src/App.css): wrapped `JSON.parse` on `localStorage` in `try/catch`, added `renderMessageWithLinks()` for clickable markdown/raw URLs and `mailto:` emails (with `<br>`/`<br/>`/`<br />` normalized to `\n` so raw `<br>` tags don't appear), styled `.bubble a`, and added `overflow-wrap: anywhere`.
  5. Updated `UM.py` `system_prompt` to request full URLs and plain text/newlines (no `<br>` HTML tags).
  6. Verified `py_compile`, `import api` (`0` Groq calls), `npm run build` (`597ms`), and live browser servers (`http://127.0.0.1:5173/` and `http://127.0.0.1:8000/`).
- **Suggested next step:** Optionally add a 1-line note in `Phase 5/UM.py` stating which project was hardest (for the Step 7 example), and note that deploying publicly exposes `MY_PHONE_NO` to any visitor who asks for it.

- **Previous milestone (2026-12-25 — Beginner-Friendly Full-Stack `Phase 5` Complete):**
- **Session style & learning goal:** Deliberately kept everything as **simple, readable, and beginner-friendly** as possible — plain comments, minimal files, no extra frameworks/TypeScript/Tailwind/state libraries, and small step-by-step iterations so the user can read and understand every line afterwards.
- **How the session went (Steps 4–7):**
  1. Cleaned up `Phase 5/UM.py` (fixed unclosed `projects` string + line wraps, added `social_links` with `Field(default_factory=...)`); user kept their own simple `UM.py` profile module.
  2. **Step 4 — Backend API ([api.py](Phase%205/api.py)):** Installed `fastapi==0.168.5` & `uvicorn==0.58.0` via `uv add`. Built a tiny 64-line FastAPI streaming server (`GET /`, `POST /ask`) reusing `UM.py`, dumping real JSON via `.model_dump_json(indent=2, exclude={"phone_no"})`, and streaming Groq chunks with `StreamingResponse`.
  3. **Step 5 — Chat UI (`Phase 5/frontend/`):** Built a minimal React 19 + Vite 6 + plain CSS ChatGPT-style app (`App.jsx`, `App.css`) with chat window, input box, Send button, auto-scroll, New Chat button, and live streaming text; updated `.gitignore` with `node_modules/` and `dist/`.
  4. **Step 6 — Connect Frontend & Backend:** Added `CORSMiddleware` to `api.py` and wired `App.jsx` via Fetch API (`response.body.getReader()` + `TextDecoder()`). Fixed Pylance union-narrowing error on `msg.role` using explicit `if/else`. Verified `npm run build` (`519ms`) and live Groq streaming (`613` chunks for `"Tell me about this candidate."`, `CORS: http://localhost:5173`).
  5. **Step 7 — Add Memory:** Added `localStorage` persistence (`humesh_chat_history`) in `App.jsx` and capped backend history to `data.history[-20:]` in `api.py`. Verified live 2-turn test (`"Tell me about his projects."` → `"Which one was the hardest?"` resolved `"one"` to the projects and honestly declined to fabricate an answer).
  6. Also moved `STREAMING.py` from repo root into `Phase 4/STREAMING.py`.
- **Suggested next step:** Run both servers locally (`uvicorn` + `npm run dev`) to explore the UI, swap in real LeetCode/LinkedIn handles, optionally add a 1-line note in `UM.py` for which project was hardest, and push pending commits once GitHub is reachable.
- **Previous milestone (2026-12-24 — `STREAMING.py` & Full Folder Audit):**
- **Completed:**
  1. Fixed `STREAMING.py` (`ChatCompletionMessageParam` typing, removed `from groq.types import chat`, switched back to `client.chat.completions.create(..., stream=True)`), verified live streaming run.
  2. Audited all `.py` files with `ast.parse` (`6/6 OK`) and reviewed the repo for unstructured code / hygiene issues.
  3. Updated `context.md` and `AGENTS.md`.
- **Previous milestone (2026-12-24 — `Phase 4/PROMPT_CHAINING.py`):**
  1. Added `Phase 4/PROMPT_CHAINING.py` (basic 3-step prompt chaining exercise).
  2. Fixed minimal runtime & Pylance errors (`ChatCompletionMessageParam`, missing function parameters, undefined `step2_JD_extract`/`JD` call) and pushed (`8cfda66`).
- **Previous milestone (2026-12-24 — `Phase 4` Created & `Phase 3` Renamed):**
  1. Created `Phase 4/` with `.gitkeep`.
  2. Renamed `Phase 3/RES_REV.py` → `Phase 3/EVA_V1.py` and `Phase 3/EVA.py` → `Phase 3/EVA_V2.py`.
  3. Updated `context.md` and pushed (`44c9678`).
- **Previous milestone (2026-12-23 / 2026-12-24 — `catchup.md`, `LEGIT`, `ATS`, & Classic Text ReAct):**
  1. Created and updated [catchup.md](catchup.md) — friendly deep-dive guide covering all sections of `EVA_V2.py` (formerly `EVA.py`).
  2. Added pure-Python `LEGIT` link diagnostics (SSRF-safe stdlib HTTP/redirect/soft-404/anchor checker, hidden PDF/DOCX/HTML hyperlink extraction, bot-wall honesty, online-only cache).
  3. Added pure-Python 5-pillar `ATS` readiness scorer (separate from `match_percentage`, word-boundary + alias keyword coverage, boolean-only contact hygiene).
  4. Added opt-in `--react` classic text ReAct loop (`Thought: / Action: Tool_name(ARGUMENT) / Observation: / Final Answer:`) with 7 rules, stop sequences, tolerant markdown parser, repeat guard, live trace (suppressed in `--json`), final strict JSON extraction, and `react_text_resume` caching.
  5. Verified offline with `py_compile`, classic ReAct suite, and regression checks (0 API calls used).
- **Local `.eva_cache/` state:** `1` `jd`, `2` `legit`, `4` `resume` cached files (gitignored).
- **Suggested next step:** Run a live smoke test of `EVA_V2.py <resume.pdf> --react` to observe `openai/gpt-oss-20b` executing `LEGIT` and `ATS` step by step, optionally update filename references in `catchup.md` and the line 767 comment in `EVA_V2.py`, then move into Phase 4.

- **Open cleanup items from 2026-12-24 repo audit (not auto-modified):**
  - `Phase 4/STREAMING.py`: unused `pathlib`/`sleep` imports, no `if chunk.choices:` guard, no trailing `print()`.
  - `Phase 4/PROMPT_CHAINING.py`: unused `pathlib` import, `step2_Job_Des_extract()` still says "from the candidate resume", `step1_res_extract()` drops experience (`3 years` vs JD's `2+ years`), minor prompt typos, no `temperature=0`, no `if __name__ == "__main__":`.
  - `Phase 1/1.py`: dead commented-out block (lines 37–48).
  - `Phase 2/json_pydantic.py`: sample prompt contains an email/phone string already in git history.
  - `catchup.md` & `Phase 3/EVA_V2.py` line 767: stale references to `EVA.py` (broken link in `catchup.md`) and `RES_REV.py`.
  - `pyproject.toml`: placeholder `description = "Add your description here"`.

---

## 5. Git Status & History Notes
- **Latest milestone (2027-01-02):** Full repo audit completed, `catchup.md` removed, and Section 2 quick bugs/cleanups applied offline across Phases 1–6 + docs.
- **Commit history (previous commits, newest first):**
  - `63ece58` chore(phase6): sync Phase 6 files and document Weaviate 1-collection limit
  - `d6622fb` feat(phase6): add Weaviate metadata filtering and knowledge.json
  - `9d4e9ab` feat(phase6): add Weaviate Cloud RAG pipeline, CHAN_DB guide, and update context.md
  - `4e3829e` feat(phase6): build basic semantic RAG in embeddings.py and update context.md
  - `ce93e90` feat(phase6): add embeddings.py, dependencies, and update context.md
  - `727a7df` docs: record end-of-session Phase 6 checkpoint (b786eb3)
  - `b786eb3` feat(phase6): add RAG_intro.py and update context.md
  - `611c20e` docs: record pushed Phase 5 guardrails checkpoint in context.md
  - `d57f674` feat(phase5): add prompt guardrails, concise replies, chatbot project, and AI welcome line
  - `10ca264` docs: finalize Phase 5 deployment and session checkpoint in context.md and AGENTS.md
  - `48fcf70` feat(phase5): add Thanos Snap dust-wipe animation on Clear Chat
  - `3ccb49c` feat(phase5): add month-based seasonal animations with on/off toggle
  - `fa58dab` fix(phase5): prevent infinite loop in recursive markdown regex
  - `95a487f` feat(phase5): render structured markdown cleanly in assistant replies
  - `6cdcd02` chore(phase5): remove Interview Questions and Export PDF from Tools drawer
  - `e755593` feat(phase5): add Tools drawer with EN/HI, voice STT/TTS, interview Qs, why-hire, and PDF export
  - `93d22f0` feat(phase5): fix JD collapse, add scroll-responsive height and match progress bar
  - `033c921` style(phase5): rename header title to _humesh7
  - `baeb552` style(phase5): make top bar, JD panel, and input bar rounded translucent glass
  - `5ac277e` feat(phase5): add night/cream theme toggle and final UI polish
  - `77fb15d` fix(phase5): strip angle brackets from links in chat UI and prompt
  - `c834b0d` feat(phase5): add Step 8 JD matching and Render/Vercel deployment prep
  - `a47d2a0` feat(phase5): polish profile prompt, add clickable links/contact info, fix <br> tags, and update docs
  - `6a10e1b` feat: add beginner-friendly Phase 5 FastAPI streaming backend and React chat UI with memory; move STREAMING.py to Phase 4 and update docs
  - `f5d89f8` feat: add STREAMING.py demo, update context.md and AGENTS.md after repo audit
  - `8cfda66` feat: add Phase 4 prompt chaining script with minimal fixes and update context.md
  - `44c9678` chore: create Phase 4, rename Phase 3 evaluators, and update context.md
  - `707c8f8` feat: add LEGIT, ATS, and classic text ReAct (--react) to EVA.py; add catchup.md and update docs
  - `dac6196` docs: update context.md and AGENTS.md with EVA review checkpoint; remove COUNCIL.md
  - `c0088f9` feat: add Council-optimized Phase 3 EVA.py, COUNCIL.md, and cache ignore
  - `ffa11ce` feat: add Phase 3 Resume Evaluator and context.md auto-load
  - `cc7d818` feat: fix Phase 2 json_pydantic, clean up repo, and add Phase 3
  - `eac4c3f` feat: add TIC_TRA project to uv workspace
  - `70307b3` feat: move Groq script into Phase 1/1.py with multi-prompt loop
  - `26c57b7` refactor: remove unused src package boilerplate and update uv config
  - `3bc2840` solved the red color font problem
  - `fa13ead` Add temperature=1.5 and fantasy power system prompt to 1.py
  - `02042c0` Consolidate uv project at root and add working Groq script (1.py)
  - `4d626fa` Initial commit: add Phase 1 uv project and .gitignore
- **Kept local / untracked:** `Phase 3/Humesh_Patil_Resume.pdf`, `Phase 3/Harsh_Pandhe_Resume.pdf`, and `Phase 3/Atharv_Lalage_Resume.57f005fd.pdf` (personal test resumes — excluded from commits).

---

## 6. Conventions & Guidelines Moving Forward
1. **One shared root environment:** Do not create `.venv/` or `pyproject.toml` inside individual `Phase X/` folders; install dependencies at root with `uv add`.
2. **Pydantic v2 + strict JSON Schema:** Always use `model_json_schema()`, `ConfigDict(extra="forbid")`, `temperature = 0` for extraction, and `model_validate_json()` for parsing.
3. **Full typing:** Keep `ChatCompletionMessageParam`, `ResponseFormat`, and `Literal` annotations to avoid VS Code/Pylance errors.
4. **Watch API quota:** Batch/test carefully — `openai/gpt-oss-20b` has a 100 requests/day limit on Groq free tier.
5. **Keep secrets & PII out of git:** Never commit `.env` or personal resume PDFs.
6. **Keep `context.md` current:** Update this file whenever a phase is finished, dependencies change, or commits are pushed.
