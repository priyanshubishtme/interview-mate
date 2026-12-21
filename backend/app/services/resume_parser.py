import io
import re
from typing import Optional

from docx import Document
from pypdf import PdfReader

from app.models import ResumeProfile, ResumeProject

KNOWN_SKILLS = [
    "Python", "JavaScript", "TypeScript", "React", "Next.js", "Vue", "Angular",
    "Node.js", "Express", "FastAPI", "Django", "Flask", "SQL", "PostgreSQL",
    "MySQL", "MongoDB", "Redis", "Docker", "Kubernetes", "AWS", "GCP", "Azure",
    "Git", "GitHub", "HTML", "CSS", "Tailwind", "Bootstrap", "Java", "C++", "C#",
    "Go", "Rust", "REST API", "GraphQL", "WebRTC", "Three.js", "PyTorch",
    "TensorFlow", "Scikit-learn", "Pandas", "NumPy", "Machine Learning", "NLP",
    "Figma", "UI/UX", "Excel", "Power BI", "Tableau", "Linux", "CI/CD", "Testing",
    "Jest", "Pytest", "Vite", "Supabase", "Firebase", "MediaPipe", "OpenCV",
]

MAX_RESUME_CHARS = 12000


def extract_text_from_bytes(filename: str, data: bytes) -> str:
    lower = filename.lower()
    if lower.endswith(".pdf"):
        reader = PdfReader(io.BytesIO(data))
        pages = [page.extract_text() or "" for page in reader.pages]
        return "\n".join(pages).strip()
    if lower.endswith(".docx"):
        doc = Document(io.BytesIO(data))
        parts: list[str] = [p.text for p in doc.paragraphs if p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_text:
                    parts.append(row_text)
        return "\n".join(parts).strip()
    if lower.endswith(".txt") or lower.endswith(".md"):
        return data.decode("utf-8", errors="ignore").strip()
    raise ValueError("Unsupported file type. Please upload a PDF or DOCX resume.")


def _find_skills(text: str) -> list[str]:
    found: list[str] = []
    for skill in KNOWN_SKILLS:
        pattern = r"(?<![A-Za-z0-9])" + re.escape(skill) + r"(?![A-Za-z0-9])"
        if re.search(pattern, text, flags=re.IGNORECASE):
            found.append(skill)
    return found[:25]


def _extract_candidate_name(lines: list[str]) -> Optional[str]:
    for line in lines[:5]:
        cleaned = line.strip()
        if not cleaned or len(cleaned) > 48:
            continue
        if any(tok in cleaned.lower() for tok in ["@", "http", "www", "resume", "curriculum", "phone", "linkedin", "github"]):
            continue
        if sum(c.isdigit() for c in cleaned) > 0:
            continue
        words = cleaned.split()
        if 2 <= len(words) <= 4 and all(w.replace(".", "").replace("-", "").isalpha() for w in words):
            return cleaned
    return None


def _extract_sections(lines: list[str]) -> tuple[list[ResumeProject], list[str]]:
    section: Optional[str] = None
    project_lines: list[str] = []
    exp_lines: list[str] = []

    project_headers = ("project", "projects", "selected work", "academic projects", "personal projects")
    exp_headers = ("experience", "work experience", "employment", "internships", "internship")
    stop_headers = ("education", "skills", "certifications", "awards", "summary", "objective", "contact", "languages")

    for raw in lines:
        line = raw.strip()
        if not line:
            continue
        low = line.lower().rstrip(":")
        if len(line) <= 36 and any(low == h or low.startswith(h + " ") for h in project_headers):
            section = "projects"
            continue
        if len(line) <= 36 and any(low == h or low.startswith(h + " ") for h in exp_headers):
            section = "experience"
            continue
        if len(line) <= 36 and any(low == h or low.startswith(h + " ") for h in stop_headers):
            section = None
            continue

        if section == "projects":
            project_lines.append(line)
        elif section == "experience":
            exp_lines.append(line)

    projects: list[ResumeProject] = []
    current_name: Optional[str] = None
    current_summary: list[str] = []

    def flush() -> None:
        if current_name:
            summary_text = " ".join(current_summary).strip()
            projects.append(
                ResumeProject(
                    name=current_name[:90],
                    summary=summary_text[:300] or current_name[:300],
                    tech=_find_skills(f"{current_name} {summary_text}")[:6],
                )
            )

    for line in project_lines:
        is_bullet = line.startswith(("•", "-", "*", "–", "—"))
        clean = line.lstrip("•-*–— ").strip()
        if not clean:
            continue
        if not is_bullet and "|" in clean and len(clean.split("|", 1)[0].strip()) <= 55:
            if current_name:
                flush()
            head, tail = clean.split("|", 1)
            current_name = head.strip()
            current_summary = [tail.strip()] if tail.strip() else []
        elif not is_bullet and len(clean) <= 80 and not clean.endswith("."):
            if current_name:
                flush()
            if " - " in clean and len(clean.split(" - ", 1)[0]) <= 45:
                head, tail = clean.split(" - ", 1)
                current_name = head.strip()
                current_summary = [tail.strip()] if tail.strip() else []
            else:
                current_name = clean
                current_summary = []
        else:
            if current_name:
                current_summary.append(clean)
            else:
                current_name = clean[:70]
                current_summary = [clean]
        if len(projects) >= 6:
            break

    if len(projects) < 6 and current_name:
        flush()

    experience_clean = [ln.lstrip("•-*–— ").strip()[:220] for ln in exp_lines if ln.strip()][:8]
    return projects, experience_clean


def build_resume_profile(raw_text: str, filename: Optional[str] = None) -> ResumeProfile:
    normalized = re.sub(r"\r\n?", "\n", raw_text).strip()
    truncated = normalized[:MAX_RESUME_CHARS]
    lines = [ln.strip() for ln in truncated.splitlines() if ln.strip()]

    warning: Optional[str] = None
    if len(truncated) < 80:
        warning = (
            "Very little readable text was found in this resume (it may be a scanned image PDF). "
            "Please upload a text-based PDF/DOCX or paste your resume text directly so questions stay accurate."
        )

    projects, experience_lines = _extract_sections(lines)
    skills = _find_skills(truncated)

    return ResumeProfile(
        filename=filename,
        raw_text=truncated,
        char_count=len(truncated),
        candidate_name=_extract_candidate_name(lines),
        skills=skills,
        projects=projects,
        experience_lines=experience_lines,
        warning=warning,
    )
