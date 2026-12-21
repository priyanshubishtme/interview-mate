from fastapi import APIRouter, File, HTTPException, UploadFile
from pydantic import BaseModel

from app.models import ResumeProfile
from app.services.resume_parser import build_resume_profile, extract_text_from_bytes

router = APIRouter(prefix="/api/resume", tags=["resume"])

MAX_FILE_BYTES = 5 * 1024 * 1024  # 5 MB


class PasteResumeRequest(BaseModel):
    text: str


@router.post("/parse", response_model=ResumeProfile)
async def parse_resume_file(file: UploadFile = File(...)) -> ResumeProfile:
    filename = file.filename or "resume.pdf"
    data = await file.read()
    if len(data) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(data) > MAX_FILE_BYTES:
        raise HTTPException(status_code=400, detail="Resume exceeds the 5 MB limit.")

    try:
        text = extract_text_from_bytes(filename, data)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=422,
            detail="Could not read this resume file. Try a text-based PDF, DOCX, or paste your text directly.",
        ) from exc

    return build_resume_profile(text, filename=filename)


@router.post("/parse-text", response_model=ResumeProfile)
async def parse_resume_text(payload: PasteResumeRequest) -> ResumeProfile:
    return build_resume_profile(payload.text, filename="Pasted Resume")
