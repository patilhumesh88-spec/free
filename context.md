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
├── .gitignore                    # Ignores .env, .venv/, __pycache__/, .vscode/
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
└── Phase 3/
    ├── .gitkeep
    ├── RES_REV.py                # Full PDF/DOCX/HTML/TXT Resume Evaluator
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

### Phase 3 — Resume Evaluator (`Phase 3/RES_REV.py`)
- **Supported inputs:** `.pdf`, `.docx` (paragraphs + tables), `.html`/`.htm`, and `.txt`.
- **Schema (`ResumeEvaluation`):** `extracted_skills`, `extracted_experience`, `extracted_projects`, `matched_*`, `missing_*`, `match_percentage` (`0–100`, validated with `@field_validator`), `verdict` (`"Strong Match"` / `"Moderate Match"` / `"Weak Match"`), and `summary`.
- **HR checklist:** Editable `DEFAULT_HR_REQUIREMENTS` in script, or override with `--hr-json <file.json>` (`skills`, `experience`, `projects` lists).
- **Output modes:** Formatted human-readable report by default (no duplicate JSON); pass `--json` for validated JSON output only.
- **Usage:**
  ```powershell
  # Interactive prompt for file path
  & 'c:\Users\Lenovo\ai-engineering\.venv\Scripts\python.exe' 'c:\Users\Lenovo\ai-engineering\Phase 3\RES_REV.py'

  # Direct path / custom HR JSON / JSON-only output
  & 'c:\Users\Lenovo\ai-engineering\.venv\Scripts\python.exe' 'c:\Users\Lenovo\ai-engineering\Phase 3\RES_REV.py' 'path\to\resume.pdf' --hr-json 'hr.json' --json
  ```
- **Refusal lesson learned:** `openai/gpt-oss-20b` with `strict: True` can return plain-text refusals (`400 json_validate_failed`) if prompted as an automated hiring decider on unrelated/PII-heavy text. Keep system prompts framed as **informational parsing and comparison** with empty-list fallbacks for missing sections.
- **Verified:** Tested on HTML, DOCX (tables + paragraphs), PDF, and live on `Phase 3/Humesh_Patil_Resume.pdf` (78%, `Strong Match`).

---

## 5. Git Status & History Notes
- **Latest pushed milestone:** Phase 3 Resume Evaluator (`Phase 3/RES_REV.py`), parsing dependencies, `README.md` → `context.md` rename, and `AGENTS.md` session auto-load.
- **Commit history (previous commits, newest first):**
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
