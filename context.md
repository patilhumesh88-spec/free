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
├── catchup.md                    # Friendly deep-dive map of Phase 3/EVA_V2.py (formerly EVA.py)
├── context.md                    # This file (renamed from README.md)
├── pyproject.toml                # Root uv project config (readme = "context.md")
├── STREAMING.py                  # Groq streaming completion demo (currently at root — candidate to move into a Phase folder)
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
└── Phase 4/
    ├── .gitkeep                  # Placeholder for Phase 4 work
    └── PROMPT_CHAINING.py        # Basic 3-step prompt chaining demo (resume -> JD -> match)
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

### Root Streaming Demo (`STREAMING.py`)
- Minimal Groq streaming script using `client.chat.completions.create(model=model, messages=messages, stream=True)` and printing `chunk.choices[0].delta.content` with `flush=True`.
- Fixed Pylance typing (`ChatCompletionMessageParam` inline on `messages`) and removed the erroneous `from groq.types import chat` import (which had shadowed `client.chat`).
- Verified live against `openai/gpt-oss-20b` (`exit code 0`, streamed output).
- **Cleanup note:** Currently lives at repo root instead of inside a `Phase X/` folder; has unused `import pathlib as path` and `from time import sleep`, no `if chunk.choices:` guard, and no trailing `print()`.

### Latest Session Checkpoint (2026-12-24 — `STREAMING.py` & Full Folder Audit)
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
  - `STREAMING.py`: at repo root (consider moving into `Phase 4/`), unused `pathlib`/`sleep` imports, no `if chunk.choices:` guard, no trailing `print()`.
  - `Phase 4/PROMPT_CHAINING.py`: unused `pathlib` import, `step2_Job_Des_extract()` still says "from the candidate resume", `step1_res_extract()` drops experience (`3 years` vs JD's `2+ years`), minor prompt typos, no `temperature=0`, no `if __name__ == "__main__":`.
  - `Phase 1/1.py`: dead commented-out block (lines 37–48).
  - `Phase 2/json_pydantic.py`: sample prompt contains an email/phone string already in git history.
  - `catchup.md` & `Phase 3/EVA_V2.py` line 767: stale references to `EVA.py` (broken link in `catchup.md`) and `RES_REV.py`.
  - `pyproject.toml`: placeholder `description = "Add your description here"`.

---

## 5. Git Status & History Notes
- **Latest milestone (2026-12-24):** Added root `STREAMING.py`, trailing newline in `Phase 4/PROMPT_CHAINING.py`, full-repo syntax/hygiene audit, and updated `context.md` and `AGENTS.md`.
- **Commit history (previous commits, newest first):**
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
