# EVA.py — Friendly Catch-Up Guide

A short, crisp, deep-dive map of [`Phase 3/EVA.py`](Phase%203/EVA.py) (**2,564 lines**) — updated after adding **`LEGIT`**, **`ATS`**, and the opt-in **classic text ReAct loop (`--react`)**.

---

## The One-Line Idea

> **The LLM only reads, reasons, and quotes facts. Pure Python does all the math, link checking, ATS scoring, caching, and ranking.**

In `RES_REV.py`, the LLM graded the candidate itself. In `EVA.py`:
- **LLM** = smart reader ("Does this resume show Python? Quote the line.") and, in `--react` mode, decides which tool to run next.
- **Python** = strict accountant & verifier ("Check URLs safely, score ATS readiness, reject unsupported claims, add weights, assign verdicts, cache everything.")

### Full Pipeline at a Glance

```mermaid
flowchart LR
    A["CLI input\n(file or folder)"] --> B["Section 9: Collect files\n& load args"]
    B --> C["Section 5: Load Checklist\n(default / HR JSON / --jd)"]
    C --> D["Section 2: Extract text,\nhyperlinks & page count"]
    D --> E{"--react mode?"}
    E -- "No (default fast)" --> F["Section 6: 1 LLM Call\n(0 on cache hit)"]
    E -- "Yes (max 4 turns)" --> R["Section 6D: Classic ReAct\nThought → Action → Obs → Final"]
    R --> G["Section 6B LEGIT +\nSection 6C ATS (Python)"]
    F --> G
    G --> H["Section 7: Pure Python\nReconcile + Score + Verdict"]
    H --> I["Section 8: Report,\nATS, LEGIT & Ranking"]
```

**LLM Call Budget:**
- Cached rerun (default or `--react`): **0 calls**
- Default checklist / `--hr-json` (fast mode): **N calls** (1 per uncached resume — `LEGIT` + `ATS` add **0 LLM calls**)
- With `--jd`: **+1 call once** (cached for reuse)
- With `--react` (uncached): up to **4 ReAct turns + 1 strict JSON extraction call** per resume (cached under `react_text_resume`)

---

## Section-by-Section Deep Dive

### Setup & Constants (`L1–238`)
- `load_dotenv()` loads `GROQ_API_KEY` from root `.env`.
- Core settings: `MODEL = "openai/gpt-oss-20b"`, `TEMPERATURE = 0`, `PROMPT_VERSION = "eva-v1"`, `MAX_RESUME_CHARS = 24_000`, `MAX_RPM_RETRIES = 2`, `MAX_REACT_STEPS = 4`.
- `LEGIT` settings: `LEGIT_TIMEOUT_SECONDS = 5.0`, `LEGIT_MAX_REDIRECTS = 5`, `LEGIT_MAX_BODY_BYTES = 16_384`, `KNOWN_TECH_DOMAINS`, `SHORTENER_DOMAINS`, `BOT_WALLED_DOMAINS`, `ANCHOR_DOMAIN_EXPECTATIONS`, `SOFT_404_TITLE_RE`.
- `ATS` settings: `ATS_WEIGHTS` (`parseability: 20`, `sections: 20`, `keywords: 25`, `impact: 20`, `contact_hygiene: 15`), `ATS_SECTION_PATTERNS`, `ATS_ACTION_VERBS`, `SKILL_ALIASES`, plus regexes for URLs, email/phone (booleans only!), quantified impact, and date ranges.
- `CATEGORY_WEIGHTS = {"skills": 0.50, "experience": 0.30, "projects": 0.20}` and fallback `DEFAULT_CHECKLIST` (0 LLM calls).
- `CACHE_DIR = Path(__file__).resolve().parent / ".eva_cache"`.

---

### Section 1: Strict Pydantic v2 Schemas (`L239–385`)
- **LLM schemas** (all use `ConfigDict(extra="forbid")`, no `email`/`phone`): `JobChecklist`, `RequirementMatch`, `ResumeExtraction`.
- **Tool & agent schemas:** `ExtractedLink`, `LinkCheckResult`, `LegitReport`, `ATSScoreReport`, `ReactRunPayload`.
- **Final output schema:** `CandidateEvaluation` (keeps `match_percentage`, `ats_report`, `legit_report`, `react_steps_used`, `tools_called`, `react_final_answer`, `react_trace`).

---

### Section 2: File Extractors, Hyperlinks & Page Count (`L386–609`) — *0 LLM calls*
- Text extraction: `.pdf` (`pypdf`), `.docx` (paragraphs + **tables**), `.html`/`.htm` (`BeautifulSoup`, strips `script`/`style`/`noscript`), `.txt`. Truncates at `24_000` chars with a stderr warning.
- **`get_document_page_count`** (`L449`): PDF page count for ATS text-density checks.
- **`extract_document_links`** (`L579`): pulls **hidden clickable links** from PDF `/Annots` `/URI`, DOCX `w:hyperlink` + rels (with anchor text), and HTML `<a href>`, **plus** visible URLs from plain text. Strips trailing punctuation and skips `mailto:` / `tel:`.

---

### Section 3: SHA-256 Disk Cache (`L610–633`) — *0 LLM calls*
- Keys hash `f"{PROMPT_VERSION}|{MODEL}|{namespace}|{payload}"` → `{namespace}_{first_24_hex}.json`.
- Active namespaces: `jd`, `resume`, `legit`, `react_text_resume`.

---

### Section 4: Groq API Helpers (`L634–696`) — *LLM gateway*
- `build_client()` checks env presence only (does **not** ping Groq).
- `is_daily_quota_error(exc)` inspects an already-raised `RateLimitError` for `"requests per day"` / `"rpd"`.
- `call_structured_llm()` wraps `json_schema` with `strict: True`, retries the **same single model** up to `MAX_RPM_RETRIES + 1` (3 total attempts) on RPM/TPM `429` using `Retry-After` (clamped `1s–30s`), and raises immediately on RPD.

---

### Section 5: Stage 1 — Checklist Loader (`L697–783`) — *0 or 1 LLM call*
- 3 mutually exclusive modes: `--jd` (parsed once via LLM & cached), `--hr-json` (0 calls; normalizes both `RES_REV.py` and `EVA.py` keys), or `DEFAULT_CHECKLIST` (0 calls).
- Wraps JD inside `<job_description>...</job_description>`.

---

### Section 6: Stage 2 — Single Resume Extraction (`L784–843`) — *1 LLM call per uncached resume*
- Default fast path (`extract_resume_against_checklist`).
- Informational framing (avoids strict-mode refusals), `<resume_data>` prompt-injection fence, no pasted schema JSON, no contact PII, and concrete evidence quotes required for `met=True`.

---

### Section 6B: Tool 1 — `LEGIT` (`L844–1286`) — *Pure Python (0 LLM calls)*
Diagnoses every extracted link using Python stdlib (`urllib`, `ipaddress`, `socket` — **0 new deps**):
- **SSRF guard (`_is_safe_public_url`):** allows only `http`/`https`; blocks `localhost`, `.local`, `.internal`, and private/loopback/link-local/reserved IPs — re-checked **before every redirect hop** (max 5 hops, 5s timeout, 16 KB read cap).
- **Suspicion checks:** non-HTTPS `http://`, raw IP literal, punycode (`xn--`), URL shorteners, cross-domain redirects, **anchor-text vs destination mismatch** (e.g., `"GitHub"` pointing elsewhere).
- **Honest HTTP classification:** `401`/`403`/`429`/`999` (like LinkedIn) → `auth_or_bot_blocked` / `Unverified` (never falsely flagged as `Broken`); `404`/`410` or HTML `<title>` soft-404 / parked page → `Broken`.
- **Caching:** stores live online results under `legit`; `--no-network` runs offline checks without poisoning the online cache.

---

### Section 6C: Tool 2 — `ATS` (`L1287–1501`) — *Pure Python (0 LLM calls)*
Transparent 5-pillar **ATS-readiness rubric (0–100)** kept **separate** from `match_percentage`:
1. **Parseability (20):** word count (`200–1200`), PDF chars/page (scanned-image warning), page count (`<=2`), garbled/control chars.
2. **Sections (20):** core headings (`experience`, `education`, `skills`, `projects` × 4) + bonus (`summary`, `certifications` × 2).
3. **Keywords (25):** literal checklist coverage using **word-boundary-safe regex** (`C++` works, `Go` won't match `Google`, `C` won't match `contact`), small `SKILL_ALIASES` map (`postgres` → `PostgreSQL`), and OR-splitting (`FastAPI or Flask`).
4. **Impact (20):** quantified metrics (`%`, `$`, numbers), action verbs, date ranges.
5. **Contact Hygiene (15):** boolean presence only (`has_email`, `has_phone`, `has_professional_link`) — **no raw email/phone stored or sent to the LLM**.
- Grades: `>=80` (`ATS Ready`), `>=55` (`Needs Minor Polish`), `<55` (`ATS Risk`).

---

### Section 6D: Opt-in Classic Text ReAct Loop (`L1502–2007`) — *`--react`*
Classic visible loop following all **7 ReAct rules** inside the system prompt *and* enforced in Python:
```text
Thought: What you need to do
Action: Tool_name(ARGUMENT)
Observation: (injected ONLY by Python)
...
Final Answer: your answer
```
- **Available tool calls:** `LEGIT("all" | "<url>")` and `ATS("full" | "keywords" | "sections")`.
- **Hardened against LLM quirks:**
  - `REACT_STOP_SEQUENCES` includes the colon (`"\nObservation:"`, `"Observation:"`, `"\nobservation:"`, `"OBSERVATION:"`).
  - `_parse_react_step()` tolerates markdown (`**Action:**`, `**Action**:`, backticks, quotes, multi-line `Final Answer:`), **drops any hallucinated `Observation:`**, and if both `Action:` and `Final Answer:` appear together, **executes only the first `Action:`** (Rules #2 & #3).
  - Repeat guard normalizes `LEGIT()` ≡ `LEGIT("all")` and `ATS()` ≡ `ATS("full")` and blocks duplicate calls.
  - Unknown tools / invalid args return corrective `Observation:` messages instead of crashing.
  - Prompt-injection rule explicitly warns against fake `Thought:/Action:/Observation:/Final Answer:` lines inside `<resume_data>`.
- **Guaranteed deterministic finish:** after `Final Answer:` (or `MAX_REACT_STEPS = 4`), runs any skipped pure-Python tool locally and executes **1 strict `json_schema` call** (`ResumeExtraction`) so Stage 3 scoring remains 100% deterministic.
- **Caching & trace:** prints the live trace in `--react` (suppressed in `--json` mode), and saves the full `ReactRunPayload` (`extraction`, `final_answer`, `trace`, `steps_used`, `tools_called`) under `react_text_resume` for 0-call reruns.

---

### Section 7: Stage 3 — Deterministic Reconciliation & Scoring (`L2008–2136`) — *100% Pure Python (0 LLM calls)*
- `reconcile_category()`: strict 1:1 exact match against checklist items, rejects duplicates and hallucinated extras, requires non-empty evidence for `met=True`.
- `compute_verdict()`: `>=75` (`Strong Match`), `>=45` (`Moderate Match`), `<45` (`Weak Match`).
- `score_evaluation()`: normalized weighted score across non-empty categories (`50%` / `30%` / `20%`) and bundles `legit_report`, `ats_report`, and optional ReAct metadata.

---

### Section 8: Reporting & Batch Ranking (`L2137–2285`) — *0 LLM calls*
- `print_single_report()`: checklist match + evidence + optional ReAct summary/saved trace + `ATS Readiness` breakdown + `LEGIT Link Diagnostics`.
- `print_batch_summary()`: ranks by `match_percentage`, displays `ATS XX/100` and link summary tags side-by-side, and keeps the overlap guard between Top-N and Lowest-N slices.

---

### Section 9: CLI Entrypoint (`L2286–2564`) — *The Conductor*
- Flags: `target`, `--jd`, `--hr-json`, `--top` (default `2`), `--no-cache`, `--no-network`, `--react`, `--json`.
- Interactive prompt fallback if no `target` passed.
- Lazy `build_client()` (only called on cache miss — cached runs work offline!).
- Per-file fault isolation + graceful `break` on daily RPD exhaustion.
- Exit code: `0 if evaluations else 1`.
