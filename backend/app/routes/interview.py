import uuid
from fastapi import APIRouter, HTTPException

from app.models import (
    FinishInterviewRequest,
    InterviewReport,
    NextTurnRequest,
    NextTurnResponse,
    PreviewQuestionsResponse,
    StartInterviewRequest,
    StartInterviewResponse,
)
from app.services.interviewer import decide_next_turn
from app.services.question_gen import _detect_role_bank, create_question_plan
from app.services.scorer import build_report

router = APIRouter(prefix="/api/interview", tags=["interview"])


@router.post("/preview", response_model=PreviewQuestionsResponse)
async def preview_questions(req: StartInterviewRequest) -> PreviewQuestionsResponse:
    if req.config.resume_only and len(req.resume.raw_text.strip()) < 80:
        raise HTTPException(
            status_code=400,
            detail="Upload or paste a readable resume (at least 80 characters) in Resume-Only mode to preview tailored questions.",
        )
    questions, opening, provider, demo_mode, notice = await create_question_plan(req.config, req.resume)
    return PreviewQuestionsResponse(
        provider=provider,
        questions=questions,
        opening_message=opening,
        demo_mode=demo_mode,
        notice=notice,
        focus_applied=req.config.focus,
        role_bank_used=_detect_role_bank(req.config.role),
    )


@router.post("/start", response_model=StartInterviewResponse)
async def start_interview(req: StartInterviewRequest) -> StartInterviewResponse:
    if req.config.resume_only and len(req.resume.raw_text.strip()) < 80 and not req.custom_questions:
        raise HTTPException(
            status_code=400,
            detail="A readable resume (PDF/DOCX or pasted text) is required in Resume-Only mode. Upload your resume on Setup or switch to Role-Only mode.",
        )
    session_id = str(uuid.uuid4())

    # If the candidate reviewed/edited/approved an exact question list on Setup, honor it verbatim!
    if req.custom_questions and len(req.custom_questions) >= 1:
        normalized = []
        for idx, q in enumerate(req.custom_questions, start=1):
            if not q.text.strip():
                continue
            normalized.append(
                q.model_copy(
                    update={
                        "id": q.id or f"q{idx}",
                        "order": idx,
                    }
                )
            )
        if normalized:
            return StartInterviewResponse(
                session_id=session_id,
                provider="approved_plan",
                questions=normalized,
                opening_message=f"Hi, glad you could join your {req.config.role} interview.",
                demo_mode=False,
                notice=None,
            )

    questions, opening, provider, demo_mode, notice = await create_question_plan(req.config, req.resume, live=True)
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
    # Keep turn routing focused on choosing a follow-up or the next question.
    # Full answer evaluation runs once in /finish and appears in the final report.
    return await decide_next_turn(req)


@router.post("/finish", response_model=InterviewReport)
async def finish_interview(req: FinishInterviewRequest) -> InterviewReport:
    return await build_report(req)


@router.get("/banks")
async def practice_banks():
    from app.services.company import BANKS
    return BANKS
