import uuid
from fastapi import APIRouter, HTTPException

from app.models import (
    FinishInterviewRequest,
    InterviewReport,
    NextTurnRequest,
    NextTurnResponse,
    StartInterviewRequest,
    StartInterviewResponse,
)
from app.services.interviewer import decide_next_turn
from app.services.question_gen import create_question_plan
from app.services.scorer import build_report

router = APIRouter(prefix="/api/interview", tags=["interview"])


@router.post("/start", response_model=StartInterviewResponse)
async def start_interview(req: StartInterviewRequest) -> StartInterviewResponse:
    if req.config.resume_only and len(req.resume.raw_text.strip()) < 80:
        raise HTTPException(
            status_code=400,
            detail="A readable resume (PDF/DOCX or pasted text) is required in Resume-Only mode. Upload your resume on Setup or switch to Role-Only mode.",
        )
    session_id = str(uuid.uuid4())
    questions, opening, provider, demo_mode, notice = await create_question_plan(req.config, req.resume)
    return StartInterviewResponse(
        session_id=session_id,
        provider=provider,
        questions=questions,
        opening_message=opening,
        demo_mode=demo_mode,
        notice=notice,
    )


@router.post("/turn", response_model=NextTurnResponse)
async def next_turn(req: NextTurnRequest) -> NextTurnResponse:
    return await decide_next_turn(req)


@router.post("/finish", response_model=InterviewReport)
async def finish_interview(req: FinishInterviewRequest) -> InterviewReport:
    return await build_report(req)
