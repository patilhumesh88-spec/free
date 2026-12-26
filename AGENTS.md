# Antigravity Workspace Instructions

At the start of every session, use the project context below to stay up to date on repository layout, installed dependencies, past fixes, conventions, current progress, and the latest session checkpoint/next steps.

@[Project Context](context.md)

## Style & Teaching Approach
- **Keep code beginner-friendly by default:** Favor simple, minimal, readable code with short plain-English comments over abstractions or fancy libraries—this repo is for learning by understanding every line afterwards.
- **Keep edits focused & safe:** When asked for basic bug fixes or step-by-step features, fix only what's needed without over-refactoring or silently rewriting the user's files.
- **Check disk state before editing:** The user actively edits files in VS Code alongside agent sessions, so re-read a file before modifying it if it may have changed.

## Maintenance
- Update `context.md` and `AGENTS.md` (when conventions or layout rules change) whenever a new phase is added, dependencies change, notable bugs are fixed, a study/review checkpoint ends, or changes are committed and pushed.
- Keep all dependencies in the shared root `.venv/` and `pyproject.toml`.
- Keep new learning scripts inside the appropriate `Phase X/` folder (not loose at repo root) and avoid unused imports or dead commented-out blocks.
- Keep Groq SDK typing (`ChatCompletionMessageParam`, `ResponseFormat`, `Literal`) inline on message lists (and narrow `Literal` unions with `if/else` when appending) so Pylance resolves `client.chat.completions.create(...)` overloads cleanly.
- Do not commit `.env`, `node_modules/`, `dist/`, or any personal resume PDFs (e.g., `Phase 3/Humesh_Patil_Resume.pdf`, `Phase 3/Harsh_Pandhe_Resume.pdf`, `Phase 3/Atharv_Lalage_Resume.57f005fd.pdf`). Avoid committing hardcoded personal phone numbers or PII (keep `MY_PHONE_NO` in `.env` and load it at runtime).
- In `Phase 5/`, keep `UM.py` as the single source of truth for `system_prompt` (reused by `api.py`), and keep `renderMarkdown()` / `renderInlineMarkdown()` in `App.jsx` instantiating a fresh `RegExp` inside each recursive call (never share a global `/g` regex across recursion), normalizing `<br>` tags and `<https://...>` autolinks, and validating link schemes (`http://`, `https://`, `mailto:`, `tel:`).
- `Phase 5/` is deployed on **Vercel** (`https://free-frontend-jet.vercel.app`, root `Phase 5/frontend`, `VITE_API_URL` as Config) and **Render** (`https://free-lrs4.onrender.com`, root `Phase 5`, `ALLOWED_ORIGINS`, `GROQ_API_KEY`, optional `MY_PHONE_NO`). Keep `Phase 5/requirements.txt` strictly for Render's pip build (do not create local per-phase `.venv/`).
