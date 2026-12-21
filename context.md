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
├── .gitignore                    # Ignores .env, .venv/, __pycache__/, .vscode/, .eva_cache/
├── .python-version               # 3.11
├── .venv/                        # Shared root venv for all phases (gitignored)
├── .vscode/settings.json         # Editor config (gitignored)
├── AGENTS.md                     # Auto-loads context.md at session start in Antigravity
├── COUNCIL.md                    # LLM Council methodology (5 advisors + peer review + chairman)
├── context.md                    # This file (renamed from README.md)
├── pyproject.toml                # Root uv project config (readme = "context.md")
├── uv.lock                       # Locked dependency versions
├── Phase 1/
│   └── 1.py                      # Multi-prompt Groq chat completion basics
├── Phase 2/
│   └── json_pydantic.py          # Strict JSON Schema structured output with Pydantic v2
└── Phase 3/
    ├── .gitkeep
    ├── EVA.py                    # Council-optimized Resume Evaluator (JD cache + Python scoring + batch ranking)
    ├── RES_REV.py                # Single-pass PDF/DOCX/HTML/TXT Resume Evaluator
    └── Humesh_Patil_Resume.pdf   # Local test resume (untracked — avoid committing PII)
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

### Phase 3 — Resume Evaluators (`Phase 3/RES_REV.py` & `Phase 3/EVA.py`)
#### `RES_REV.py` (Single-pass baseline)
- **Supported inputs:** `.pdf`, `.docx` (paragraphs + tables), `.html`/`.htm`, and `.txt`.
- **Schema (`ResumeEvaluation`):** `extracted_*`, `matched_*`, `missing_*`, `match_percentage` (`0–100`, validated with `@field_validator`), `verdict` (`"Strong Match"` / `"Moderate Match"` / `"Weak Match"`), and `summary`.
- **HR checklist:** Editable `DEFAULT_HR_REQUIREMENTS` in script, or override with `--hr-json <file.json>` (`skills`, `experience`, `projects` lists).
- **Output modes:** Formatted human-readable report by default (no duplicate JSON); pass `--json` for validated JSON output only.
- **Refusal lesson learned:** `openai/gpt-oss-20b` with `strict: True` can return plain-text refusals (`400 json_validate_failed`) if prompted as an automated hiring decider on unrelated/PII-heavy text. Keep system prompts framed as **informational parsing and comparison** with empty-list fallbacks for missing sections.
- **Verified:** Tested on HTML, DOCX (tables + paragraphs), PDF, and live on `Phase 3/Humesh_Patil_Resume.pdf` (78%, `Strong Match`).

#### `EVA.py` (Council-optimized evaluator)
- **Core boundary:** *LLM extracts structured facts & evidence quotes; pure Python reconciles, calculates scores, assigns verdicts, caches, and ranks.*
- **Quota efficiency:** `1 + N` calls max on first run (`--jd` parsed once, `1` call per resume), `0` calls on cached reruns via SHA-256 disk cache (`Phase 3/.eva_cache/`, gitignored).
- **Schemas:** Strict nested Pydantic v2 (`JobChecklist`, `RequirementMatch`, `ResumeExtraction`) with **no redundant schema JSON in the prompt** and **no contact PII (`email`/`phone`) extraction**.
- **Safety & reliability:** `<resume_data>` prompt-injection delimiters, empty-evidence rejection for `met=True`, duplicate/paraphrase reconciliation (`unmatched_checklist_items`), 24,000-char truncation guard, `Retry-After` backoff on RPM/TPM `429`, graceful stop on daily RPD exhaustion, and per-file fault isolation.
- **Deterministic weighted scoring:** Skills `50%`, Experience `30%`, Projects `20%` (normalized automatically if a category is empty); verdict thresholds `>=75` / `>=45` / `<45`.
- **Batch mode:** Supports single file OR folder with overlap-safe Top-N / Lowest-N ranking (`--top`, default `2`).
- **Usage:**
  ```powershell
  # Single resume + default checklist
  & 'c:\Users\Lenovo\ai-engineering\.venv\Scripts\python.exe' 'c:\Users\Lenovo\ai-engineering\Phase 3\EVA.py' 'path\to\resume.pdf'

  # Folder batch + raw JD file (cached)
  & 'c:\Users\Lenovo\ai-engineering\.venv\Scripts\python.exe' 'c:\Users\Lenovo\ai-engineering\Phase 3\EVA.py' 'resumes\' --jd 'jd.txt' --top 2

  # Custom HR JSON / JSON-only / bypass cache
  & 'c:\Users\Lenovo\ai-engineering\.venv\Scripts\python.exe' 'c:\Users\Lenovo\ai-engineering\Phase 3\EVA.py' 'resume.pdf' --hr-json 'hr.json' --json --no-cache
  ```
- **Verified:** 7/7 local unit tests passed (0 API calls), live Groq smoke test with Amazon SDE-I JD (`45%`, `Moderate Match`, verbatim evidence quotes), and offline rerun (`[cached]`, 0 API calls).
- **Future improvement idea:** Support `any_of` OR-groups in `JobChecklist` so alternatives like `"Java, Python, C++, or TypeScript"` count as 1 met requirement instead of penalizing missing alternatives.

---

## 5. Git Status & History Notes
- **Latest pushed milestone:** `COUNCIL.md`, Council-optimized `Phase 3/EVA.py`, `.eva_cache/` gitignore rule, and updated `context.md`.
- **Commit history (previous commits, newest first):**
  - `ffa11ce` feat: add Phase 3 Resume Evaluator and context.md auto-load
  - `cc7d818` feat: fix Phase 2 json_pydantic, clean up repo, and add Phase 3
  - `eac4c3f` feat: add TIC_TRA project to uv workspace
  - `70307b3` feat: move Groq script into Phase 1/1.py with multi-prompt loop
  - `26c57b7` refactor: remove unused src package boilerplate and update uv config
  - `3bc2840` solved the red color font problem
  - `fa13ead` Add temperature=1.5 and fantasy power system prompt to 1.py
  - `02042c0` Consolidate uv project at root and add working Groq script (1.py)
  - `4d626fa` Initial commit: add Phase 1 uv project and .gitignore
- **Kept local / untracked:** `Phase 3/Humesh_Patil_Resume.pdf` (personal test resume — excluded from commits).

---

## 6. Conventions & Guidelines Moving Forward
1. **One shared root environment:** Do not create `.venv/` or `pyproject.toml` inside individual `Phase X/` folders; install dependencies at root with `uv add`.
2. **Pydantic v2 + strict JSON Schema:** Always use `model_json_schema()`, `ConfigDict(extra="forbid")`, `temperature = 0` for extraction, and `model_validate_json()` for parsing.
3. **Full typing:** Keep `ChatCompletionMessageParam`, `ResponseFormat`, and `Literal` annotations to avoid VS Code/Pylance errors.
4. **Watch API quota:** Batch/test carefully — `openai/gpt-oss-20b` has a 100 requests/day limit on Groq free tier.
5. **Keep secrets & PII out of git:** Never commit `.env` or personal resume PDFs.
6. **Keep `context.md` current:** Update this file whenever a phase is finished, dependencies change, or commits are pushed.
