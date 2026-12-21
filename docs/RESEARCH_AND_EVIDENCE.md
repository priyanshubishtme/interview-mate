# Research & Evidence Behind InterviewMate

This document summarizes the peer-reviewed research supporting InterviewMate's design choices, how local personal AI training memory works, and the exact role of API keys.

---

## 1. Verified Peer-Reviewed Citations

1. **Automated Multimodal Interview Coaching**  
   Hoque, M. E., Courgeon, M., Martin, J.-C., Mutlu, B., & Picard, R. W. (2013). *MACH: My Automated Conversation coacH.* ACM UbiComp ’13, pp. 697–706.  
   DOI: https://doi.org/10.1145/2493432.2493502  
   *Takeaway:* Practicing with a 3D virtual interviewer plus post-session visual analytics (rate, fillers, head gestures, expressions) drove measurable improvements in expert-rated interview performance across 90 undergraduates.

2. **Active Retrieval Practice (Why Speaking Cold Beats Reading Notes)**  
   Roediger, H. L., & Karpicke, J. D. (2006). *Test-enhanced learning: Taking memory tests improves long-term retention.* *Psychological Science*, 17(3), 249–255.  
   DOI: https://doi.org/10.1111/j.1467-9280.2006.01693.x  
   *Takeaway:* Effortful retrieval without notes strengthens recall far more than passive re-reading, combating the "illusion of competence."

3. **Deliberate Practice With Immediate Feedback**  
   Ericsson, K. A., Krampe, R. T., & Tesch-Römer, C. (1993). *The role of deliberate practice in the acquisition of expert performance.* *Psychological Review*, 100(3), 363–406.  
   DOI: https://doi.org/10.1037/0033-295X.100.3.363  
   *Takeaway:* Repetition only drives expertise when paired with clear goals, diagnostic feedback, and targeted drilling of weak sub-skills.

4. **Interview Anxiety & Performance Fluency**  
   McCarthy, J. M., & Goffin, R. D. (2004). *Measuring job interview anxiety: Beyond weak knees and sweaty palms.* *Personnel Psychology*, 57(3), 607–637.  
   DOI: https://doi.org/10.1111/j.1744-6570.2004.00002.x  
   *Takeaway:* Interview anxiety spans multiple dimensions (communication, social, performance) and impairs verbal fluency under high-stakes evaluation — motivating calm, private, zero-upload simulation.

5. **Mastery Experiences & Self-Efficacy (Confidence)**  
   Bandura, A. (1977). *Self-efficacy: Toward a unifying theory of behavioral change.* *Psychological Review*, 84(2), 191–215.  
   DOI: https://doi.org/10.1037/0033-295X.84.2.191  
   *Takeaway:* Successfully completing realistic simulated challenges ("mastery experiences") is the strongest driver of genuine task confidence.

---

## 2. How Personal AI Training Memory Works

- Stored 100% locally in your browser (`localStorage` key `interviewmate_profile_v1` — no cloud account or password needed).
- Tracks your **name**, **target role**, **personal goal**, **session score timeline** (`Starting → Latest`), **best score**, **lowest dimension**, and **recurring missing keywords**.
- Sent only as compact coaching context (`coaching_memory`) when planning questions (`/api/interview/preview`, `/api/interview/start`) and live follow-ups (`/api/interview/turn`).
- Resettable anytime inside the **Research → Personal AI Memory** section.

---

## 3. API Key Role & Beginner Setup

| Variable | Required? | Exact Role |
|---|---|---|
| `GEMINI_API_KEY` | Recommended (Free) | Primary LLM for grounded questions, live follow-ups, strict semantic grading, and audio STT fallback |
| `GROQ_API_KEY` | Optional Backup | Automatic fallback LLM + Whisper STT |
| `OPENROUTER_API_KEY` | Optional Backup | Tertiary free-model LLM fallback |
| Edge TTS / MediaPipe / IndexedDB | **0 Keys** | Voices, webcam face/gaze/posture tracking, PDF/DOCX parsing & local video vault |

**How to add locally:** Copy `backend/.env.example` → `backend/.env`, paste `GEMINI_API_KEY=<your key>`, and restart `uvicorn`. Never commit `.env` files to GitHub.
