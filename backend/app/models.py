from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class ResumeProject(BaseModel):
    name: str
    summary: str
    tech: list[str] = Field(default_factory=list)


class ResumeProfile(BaseModel):
    filename: Optional[str] = None
    raw_text: str = ""
    char_count: int = 0
    candidate_name: Optional[str] = None
    skills: list[str] = Field(default_factory=list)
    projects: list[ResumeProject] = Field(default_factory=list)
    experience_lines: list[str] = Field(default_factory=list)
    warning: Optional[str] = None


class InterviewConfig(BaseModel):
    role: str
    company: Literal["", "TCS", "Cognizant", "Infosys", "Accenture", "Amazon", "Microsoft", "Google", "Atlassian", "Adobe"] = ""
    job_description: str = ""
    length_minutes: Literal[5, 10, 20, 30, 40] = 10
    difficulty: Literal["junior", "mid", "senior"] = "mid"
    focus: Literal["balanced", "project_deep_dive", "technical", "behavioral", "hr", "communication"] = "balanced"
    skill: Literal["", "SQL", "JavaScript", "Python", "System design", "Testing"] = ""
    followups: bool = True
    persona: Literal["female", "male"] = "female"
    voice: str = "en-US-AriaNeural"
    resume_only: bool = True
    coaching_memory: Optional[dict[str, Any]] = None


class QuestionPlanItem(BaseModel):
    id: str
    order: int
    category: Literal["intro", "resume_project", "technical", "behavioral", "closing"]
    text: str
    source_evidence: str
    max_followups: int = 1
    expected_keywords: list[str] = Field(default_factory=list)
    ideal_answer_hint: str = ""


class StartInterviewRequest(BaseModel):
    config: InterviewConfig
    resume: ResumeProfile
    custom_questions: Optional[list[QuestionPlanItem]] = None


class PreviewQuestionsResponse(BaseModel):
    provider: str
    questions: list[QuestionPlanItem]
    opening_message: str
    demo_mode: bool = False
    notice: Optional[str] = None
    focus_applied: str = "balanced"
    role_bank_used: str = "general"


class StartInterviewResponse(BaseModel):
    session_id: str
    provider: str
    questions: list[QuestionPlanItem]
    opening_message: str
    demo_mode: bool = False
    notice: Optional[str] = None


class SpeechMetrics(BaseModel):
    duration_sec: float = 0.0
    word_count: int = 0
    wpm: Optional[float] = None
    filler_count: int = 0
    filler_words: dict[str, int] = Field(default_factory=dict)
    long_pauses: int = 0
    longest_pause_sec: float = 0.0
    volume_cv: Optional[float] = None
    measured: bool = False
    unmeasured_reason: Optional[str] = None


class VisionMetrics(BaseModel):
    measured: bool = False
    face_detected_ratio: Optional[float] = None
    eye_contact_ratio: Optional[float] = None
    posture_upright_ratio: Optional[float] = None
    head_stability_score: Optional[float] = None
    fidget_events: int = 0
    framing_ok_ratio: Optional[float] = None
    posture_measured: bool = False
    avg_brightness: Optional[float] = None
    unmeasured_reasons: list[str] = Field(default_factory=list)


class IntegrityEvent(BaseModel):
    time_sec: float = 0.0
    type: str
    detail: str


class TurnRecord(BaseModel):
    turn_id: str
    question_id: str
    category: str = "technical"
    is_followup: bool = False
    question_text: str
    answer_text: str
    started_at_sec: float = 0.0
    ended_at_sec: float = 0.0
    expected_keywords: list[str] = Field(default_factory=list)
    ideal_answer_hint: str = ""
    speech_metrics: SpeechMetrics = Field(default_factory=SpeechMetrics)
    vision_metrics: VisionMetrics = Field(default_factory=VisionMetrics)


class NextTurnRequest(BaseModel):
    session_id: str
    config: InterviewConfig
    resume: ResumeProfile
    plan: list[QuestionPlanItem]
    current_question_index: int
    followups_used_on_current: int = 0
    history: list[TurnRecord]
    latest_answer: str


class NextTurnResponse(BaseModel):
    coaching: Optional[dict[str, Any]] = None
    action: Literal["followup", "next_question", "finish"]
    question_id: Optional[str] = None
    question_index: int
    category: str
    spoken_text: str
    is_followup: bool = False
    provider: str = "fallback"
    demo_mode: bool = False


class DimensionScore(BaseModel):
    label: str
    score: Optional[int] = None
    measured: bool = True
    rubric_anchor: str = "Evaluated"
    unmeasured_reason: Optional[str] = None
    signals: dict[str, Any] = Field(default_factory=dict)
    formula_breakdown: list[dict[str, Any]] = Field(default_factory=list)
    why_it_mattered: str = ""
    evidence: list[str] = Field(default_factory=list)
    one_fix: str


class KeyMoment(BaseModel):
    timestamp_sec: float
    label: str
    question_id: str
    category: str


class QuestionReview(BaseModel):
    question_id: str
    question_text: str
    timestamp_sec: float
    speech: Optional[SpeechMetrics] = None
    answer_snippet: str
    score: int = 0
    correctness_verdict: str = "Reviewed"
    expected_keywords: list[str] = Field(default_factory=list)
    matched_keywords: list[str] = Field(default_factory=list)
    missing_keywords: list[str] = Field(default_factory=list)
    reference_answer: str = ""
    tags: list[str] = Field(default_factory=list)
    evidence_note: str
    one_fix: str


class FinishInterviewRequest(BaseModel):
    session_id: str
    config: InterviewConfig
    resume: ResumeProfile
    turns: list[TurnRecord]
    total_duration_sec: float = 0.0
    integrity_events: list[IntegrityEvent] = Field(default_factory=list)


class InterviewReport(BaseModel):
    session_id: str
    provider: str
    demo_mode: bool = False
    notice: Optional[str] = None
    role: str
    difficulty: str
    length_minutes: int
    total_duration_sec: float
    scoring_method: str = "content_v2"
    overall_score: Optional[int] = None
    overall_summary: str
    dimensions: dict[str, DimensionScore]
    key_moments: list[KeyMoment]
    question_reviews: list[QuestionReview]
    integrity_events: list[IntegrityEvent] = Field(default_factory=list)
    integrity_summary: dict[str, Any] = Field(default_factory=dict)
    disclaimer: str = (
        "Confidence and body language are practice feedback based on observable audio/video "
        "signals (pace, fillers, pauses, framing, head angle), not judgments of emotion or personality."
    )


class TTSRequest(BaseModel):
    text: str
    voice: Optional[str] = None
