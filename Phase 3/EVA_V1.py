import argparse
import json
import os
import sys
from pathlib import Path
from typing import Literal

from bs4 import BeautifulSoup
from docx import Document
from dotenv import load_dotenv
from groq import APIConnectionError, APIStatusError, BadRequestError, Groq, RateLimitError
from groq.types.chat import ChatCompletionMessageParam
from groq.types.chat.completion_create_params import ResponseFormat
from pydantic import BaseModel, ConfigDict, Field, field_validator
from pypdf import PdfReader

load_dotenv()

MODEL = "openai/gpt-oss-20b"
TEMPERATURE = 0
MAX_RESUME_CHARS = 24_000
SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".html", ".htm", ".txt"}

# Default HR checklist (edit these lists or pass --hr-json <file.json>)
DEFAULT_HR_REQUIREMENTS: dict[str, list[str]] = {
    "skills": [
        "Python",
        "FastAPI or Flask",
        "SQL",
        "Git",
        "REST APIs",
    ],
    "experience": [
        "1+ years backend or Python development",
        "Working with APIs and databases",
    ],
    "projects": [
        "Built a web API or backend service",
        "Built a project using AI/LLMs or data processing",
    ],
}


class ResumeEvaluation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    extracted_skills: list[str]
    extracted_experience: list[str]
    extracted_projects: list[str]
    matched_skills: list[str]
    missing_skills: list[str]
    matched_experience: list[str]
    missing_experience: list[str]
    matched_projects: list[str]
    missing_projects: list[str]
    match_percentage: int = Field(
        description="Overall match percentage from 0 to 100 against the HR checklist."
    )
    verdict: Literal["Strong Match", "Moderate Match", "Weak Match"]
    summary: str

    @field_validator("match_percentage")
    @classmethod
    def validate_percentage(cls, value: int) -> int:
        if not 0 <= value <= 100:
            raise ValueError("match_percentage must be between 0 and 100")
        return value


def extract_pdf_text(file_path: Path) -> str:
    reader = PdfReader(str(file_path))
    pages = [page.extract_text() or "" for page in reader.pages]
    return "\n".join(pages).strip()


def extract_docx_text(file_path: Path) -> str:
    doc = Document(str(file_path))
    parts: list[str] = []
    seen_header_footer: set[str] = set()
    for section in doc.sections:
        for area in (section.header, section.footer):
            for p in area.paragraphs:
                line = p.text.strip()
                if line and line not in seen_header_footer:
                    seen_header_footer.add(line)
                    parts.append(line)
    parts.extend(p.text.strip() for p in doc.paragraphs if p.text.strip())
    for table in doc.tables:
        for row in table.rows:
            row_text = " | ".join(
                cell.text.strip() for cell in row.cells if cell.text.strip()
            )
            if row_text:
                parts.append(row_text)
    return "\n".join(parts).strip()


def extract_html_text(file_path: Path) -> str:
    html = file_path.read_text(encoding="utf-8", errors="ignore")
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "noscript"]):
        tag.decompose()
    return soup.get_text(separator="\n", strip=True)


def extract_resume_text(file_path: Path) -> str:
    if not file_path.exists():
        raise FileNotFoundError(f"Resume file not found: {file_path}")

    suffix = file_path.suffix.lower()
    if suffix not in SUPPORTED_EXTENSIONS:
        supported = ", ".join(sorted(SUPPORTED_EXTENSIONS))
        raise ValueError(
            f"Unsupported file format '{suffix}'. Supported formats: {supported}"
        )

    if suffix == ".pdf":
        text = extract_pdf_text(file_path)
    elif suffix == ".docx":
        text = extract_docx_text(file_path)
    elif suffix in {".html", ".htm"}:
        text = extract_html_text(file_path)
    else:
        text = file_path.read_text(encoding="utf-8", errors="ignore").strip()

    if not text:
        raise ValueError(
            f"No readable text found in '{file_path.name}'. "
            "If it is a scanned PDF, please use a text-based PDF, DOCX, or HTML file."
        )
    if len(text) > MAX_RESUME_CHARS:
        print(
            f"Warning: '{file_path.name}' truncated from {len(text)} to {MAX_RESUME_CHARS} chars.",
            file=sys.stderr,
        )
        text = text[:MAX_RESUME_CHARS]
    return text


def load_hr_requirements(hr_json_path: Path | None) -> dict[str, list[str]]:
    if hr_json_path is None:
        return DEFAULT_HR_REQUIREMENTS

    if not hr_json_path.exists():
        raise FileNotFoundError(f"HR requirements file not found: {hr_json_path}")

    data = json.loads(hr_json_path.read_text(encoding="utf-8"))
    required_keys = ("skills", "experience", "projects")
    for key in required_keys:
        if key not in data or not isinstance(data[key], list):
            raise ValueError(
                f"HR JSON must contain '{key}' as a list of strings."
            )
    return {key: [str(item) for item in data[key]] for key in required_keys}


def build_client() -> Groq:
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise ValueError("GROQ_API_KEY environment variable not set")
    return Groq(api_key=api_key)


def evaluate_resume(
    resume_text: str,
    hr_requirements: dict[str, list[str]],
    client: Groq,
) -> ResumeEvaluation:
    schema_dict = ResumeEvaluation.model_json_schema()
    hr_json = json.dumps(hr_requirements, indent=2)

    response_format: ResponseFormat = {
        "type": "json_schema",
        "json_schema": {
            "name": "resume_evaluation",
            "strict": True,
            "schema": schema_dict,
        },
    }

    system_prompt = (
        "You are a technical resume parsing and job-requirements comparison assistant. "
        "Your task is informational comparison only (not an automated hiring decision).\n"
        "1. Extract skills, experience entries, and projects found in the resume text. "
        "If a section is missing or the text is not a resume, return empty lists for missing sections.\n"
        "2. Compare the extracted details strictly against the HR checklist below and populate "
        "matched/missing lists for skills, experience, and projects.\n"
        "3. Compute an integer match_percentage from 0 to 100 reflecting how well the resume "
        "covers the HR checklist items.\n"
        "4. Assign verdict: 'Strong Match' (75-100), 'Moderate Match' (45-74), or 'Weak Match' (0-44), "
        "and write a concise factual summary.\n"
        f"HR Checklist:\n{hr_json}"
    )

    role: Literal["user"] = "user"
    messages: list[ChatCompletionMessageParam] = [
        {"role": "system", "content": system_prompt},
        {"role": role, "content": f"Resume text:\n{resume_text}"},
    ]

    response = client.chat.completions.create(
        model=MODEL,
        messages=messages,
        temperature=TEMPERATURE,
        response_format=response_format,
    )
    if not response.choices:
        raise ValueError("Model returned no choices")
    content = response.choices[0].message.content
    if not content:
        raise ValueError("Model returned an empty response")

    return ResumeEvaluation.model_validate_json(content)


def print_report(file_path: Path, evaluation: ResumeEvaluation) -> None:
    print(f"\n=== Resume Evaluation: {file_path.name} ===")
    print(f"Match Percentage : {evaluation.match_percentage}%")
    print(f"Verdict          : {evaluation.verdict}")
    print(f"Summary          : {evaluation.summary}")

    print("\n-- Extracted from Resume --")
    print(f"Skills     : {evaluation.extracted_skills}")
    print(f"Experience : {evaluation.extracted_experience}")
    print(f"Projects   : {evaluation.extracted_projects}")

    print("\n-- Matched vs HR Checklist --")
    print(f"Matched Skills     : {evaluation.matched_skills}")
    print(f"Missing Skills     : {evaluation.missing_skills}")
    print(f"Matched Experience : {evaluation.matched_experience}")
    print(f"Missing Experience : {evaluation.missing_experience}")
    print(f"Matched Projects   : {evaluation.matched_projects}")
    print(f"Missing Projects   : {evaluation.missing_projects}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Evaluate a PDF, DOCX, HTML, or TXT resume against an HR checklist."
    )
    parser.add_argument(
        "resume",
        nargs="?",
        help="Path to the resume file (.pdf, .docx, .html, .htm, .txt).",
    )
    parser.add_argument(
        "--hr-json",
        type=Path,
        default=None,
        help="Optional path to a JSON file with 'skills', 'experience', and 'projects' lists.",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Print only the validated JSON output instead of the formatted report.",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    resume_arg = args.resume
    if not resume_arg:
        resume_arg = input(
            "Enter path to resume (.pdf, .docx, .html, .txt): "
        ).strip().strip('"').strip("'")

    if not resume_arg:
        print("Error: No resume path provided.", file=sys.stderr)
        return 1

    resume_path = Path(resume_arg)

    try:
        hr_requirements = load_hr_requirements(args.hr_json)
        resume_text = extract_resume_text(resume_path)
        client = build_client()
        evaluation = evaluate_resume(resume_text, hr_requirements, client)
    except RateLimitError as exc:
        print(f"Rate limit reached on Groq API: {exc}", file=sys.stderr)
        return 1
    except (BadRequestError, APIConnectionError, APIStatusError) as exc:
        print(f"Groq API error: {exc}", file=sys.stderr)
        return 1
    except (FileNotFoundError, ValueError, json.JSONDecodeError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    if args.json:
        print(evaluation.model_dump_json(indent=2))
    else:
        print_report(resume_path, evaluation)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
