import React from 'react';

/**
 * Clean, scalable visual architecture diagram for the Home page.
 * Shows the exact local-vs-external data boundary in one glance.
 */
export default function ArchitectureDiagram() {
  return (
    <div className="rounded-[22px] border border-white/10 bg-[#0d0c13] p-5 sm:p-7">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9A97A6]">
          System Data-Flow Blueprint
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#5FD6A8]/30 bg-[#5FD6A8]/10 px-2.5 py-0.5 text-[11px] text-[#5FD6A8]">
          0 video bytes uploaded
        </span>
      </div>

      <svg
        viewBox="0 0 920 290"
        className="w-full"
        role="img"
        aria-label="Architecture diagram showing browser-only camera, MediaPipe WASM, and IndexedDB separated from the FastAPI text-only proxy for LLM and Edge TTS"
      >
        <defs>
          <linearGradient id="archMint" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#5FD6A8" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#5FD6A8" stopOpacity="0.03" />
          </linearGradient>
          <linearGradient id="archLav" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#CBA6E8" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#CBA6E8" stopOpacity="0.03" />
          </linearGradient>
          <marker
            id="arrowMint"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#5FD6A8" />
          </marker>
          <marker
            id="arrowLime"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#E1F534" />
          </marker>
        </defs>

        {/* Left Zone: Your Browser */}
        <rect
          x="16"
          y="18"
          width="388"
          height="254"
          rx="18"
          fill="url(#archMint)"
          stroke="rgba(95,214,168,0.38)"
          strokeWidth="1.5"
        />
        <text x="38" y="48" fontSize="13" fontWeight="600" fill="#5FD6A8">
          YOUR BROWSER · STAYS ON DEVICE
        </text>

        {/* Node 1 */}
        <rect
          x="38"
          y="68"
          width="162"
          height="72"
          rx="12"
          fill="#13131b"
          stroke="rgba(255,255,255,0.14)"
        />
        <text x="54" y="96" fontSize="13" fontWeight="500" fill="#FFFFFF">
          Webcam &amp; Mic
        </text>
        <text x="54" y="116" fontSize="11" fill="#9A97A6">
          Live mirror · Web Audio
        </text>
        <text x="54" y="130" fontSize="10.5" fill="#5FD6A8">
          Stays in browser RAM
        </text>

        {/* Node 2 */}
        <rect
          x="220"
          y="68"
          width="162"
          height="72"
          rx="12"
          fill="#13131b"
          stroke="rgba(255,255,255,0.14)"
        />
        <text x="236" y="96" fontSize="13" fontWeight="500" fill="#FFFFFF">
          MediaPipe WASM
        </text>
        <text x="236" y="116" fontSize="11" fill="#9A97A6">
          Gaze · Posture · Framing
        </text>
        <text x="236" y="130" fontSize="10.5" fill="#5FD6A8">
          Numeric % only
        </text>

        {/* Node 3 */}
        <rect
          x="38"
          y="166"
          width="162"
          height="78"
          rx="12"
          fill="#13131b"
          stroke="rgba(255,255,255,0.14)"
        />
        <text x="54" y="194" fontSize="13" fontWeight="500" fill="#FFFFFF">
          3D Pixel Interviewer
        </text>
        <text x="54" y="214" fontSize="11" fill="#9A97A6">
          Three.js · Lip-sync
        </text>
        <text x="54" y="229" fontSize="10.5" fill="#CBA6E8">
          Female &amp; Male personas
        </text>

        {/* Node 4 */}
        <rect
          x="220"
          y="166"
          width="162"
          height="78"
          rx="12"
          fill="#13131b"
          stroke="rgba(255,255,255,0.14)"
        />
        <text x="236" y="194" fontSize="13" fontWeight="500" fill="#FFFFFF">
          IndexedDB Vault
        </text>
        <text x="236" y="214" fontSize="11" fill="#9A97A6">
          AI + Mic .webm replay
        </text>
        <text x="236" y="229" fontSize="10.5" fill="#E1F534">
          Max 3 local videos
        </text>

        {/* Internal Browser Arrow */}
        <line
          x1="200"
          y1="104"
          x2="218"
          y2="104"
          stroke="#5FD6A8"
          strokeWidth="1.4"
          markerEnd="url(#arrowMint)"
        />
        <line
          x1="301"
          y1="140"
          x2="301"
          y2="164"
          stroke="#5FD6A8"
          strokeWidth="1.4"
          markerEnd="url(#arrowMint)"
        />
        <line
          x1="200"
          y1="205"
          x2="218"
          y2="205"
          stroke="#5FD6A8"
          strokeWidth="1.4"
          markerEnd="url(#arrowMint)"
        />

        {/* Center Privacy Wall */}
        <line
          x1="460"
          y1="16"
          x2="460"
          y2="54"
          stroke="rgba(225,245,52,0.45)"
          strokeWidth="2"
          strokeDasharray="5 5"
        />
        <line x1="460" y1="98" x2="460" y2="106" stroke="rgba(225,245,52,0.45)" strokeWidth="2" />
        <line x1="460" y1="184" x2="460" y2="196" stroke="rgba(225,245,52,0.45)" strokeWidth="2" />
        <line
          x1="460"
          y1="244"
          x2="460"
          y2="274"
          stroke="rgba(225,245,52,0.45)"
          strokeWidth="2"
          strokeDasharray="5 5"
        />
        <rect
          x="415"
          y="106"
          width="90"
          height="78"
          rx="10"
          fill="#16141d"
          stroke="rgba(225,245,52,0.55)"
          strokeWidth="1.2"
        />
        <text x="460" y="130" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#E1F534">
          PRIVACY
        </text>
        <text x="460" y="146" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#E1F534">
          WALL
        </text>
        <text x="460" y="164" textAnchor="middle" fontSize="9.5" fill="#C8C6D2">
          Text + % only
        </text>
        <text x="460" y="176" textAnchor="middle" fontSize="9" fill="#FF8A9B">
          No video out
        </text>

        {/* Crossing Arrows */}
        <line
          x1="404"
          y1="86"
          x2="516"
          y2="86"
          stroke="#E1F534"
          strokeWidth="1.8"
          markerEnd="url(#arrowLime)"
        />
        <rect x="408" y="61" width="104" height="19" rx="6" fill="#0d0c13" />
        <text x="460" y="74" textAnchor="middle" fontSize="9.5" fill="#C8C6D2">
          Resume + Transcript
        </text>
        <line
          x1="516"
          y1="214"
          x2="404"
          y2="214"
          stroke="#5FD6A8"
          strokeWidth="1.8"
          markerEnd="url(#arrowMint)"
        />
        <rect x="408" y="220" width="104" height="19" rx="6" fill="#0d0c13" />
        <text x="460" y="233" textAnchor="middle" fontSize="9.5" fill="#C8C6D2">
          Questions + MP3 Voice
        </text>

        {/* Right Zone: FastAPI Proxy */}
        <rect
          x="518"
          y="18"
          width="386"
          height="254"
          rx="18"
          fill="url(#archLav)"
          stroke="rgba(203,166,232,0.38)"
          strokeWidth="1.5"
        />
        <text x="540" y="48" fontSize="13" fontWeight="600" fill="#CBA6E8">
          FASTAPI PROXY · KEYS STAY SERVER-SIDE
        </text>

        {/* Backend Node 1 */}
        <rect
          x="540"
          y="68"
          width="162"
          height="72"
          rx="12"
          fill="#13131b"
          stroke="rgba(255,255,255,0.14)"
        />
        <text x="556" y="96" fontSize="13" fontWeight="500" fill="#FFFFFF">
          Resume Parser
        </text>
        <text x="556" y="116" fontSize="11" fill="#9A97A6">
          PDF / DOCX / Text
        </text>
        <text x="556" y="130" fontSize="10.5" fill="#CBA6E8">
          Grounded facts only
        </text>

        {/* Backend Node 2 */}
        <rect
          x="720"
          y="68"
          width="162"
          height="72"
          rx="12"
          fill="#13131b"
          stroke="rgba(255,255,255,0.14)"
        />
        <text x="736" y="96" fontSize="13" fontWeight="500" fill="#FFFFFF">
          Zero-Base Scorer
        </text>
        <text x="736" y="116" fontSize="11" fill="#9A97A6">
          4 dimensions · Verdicts
        </text>
        <text x="736" y="130" fontSize="10.5" fill="#E1F534">
          Formula breakdown
        </text>

        {/* Backend Node 3 */}
        <rect
          x="540"
          y="166"
          width="162"
          height="78"
          rx="12"
          fill="#13131b"
          stroke="rgba(255,255,255,0.14)"
        />
        <text x="556" y="194" fontSize="13" fontWeight="500" fill="#FFFFFF">
          LLM Fallback Chain
        </text>
        <text x="556" y="214" fontSize="11" fill="#9A97A6">
          Gemini → Groq →
        </text>
        <text x="556" y="229" fontSize="10.5" fill="#9A97A6">
          OpenRouter → Offline
        </text>

        {/* Backend Node 4 */}
        <rect
          x="720"
          y="166"
          width="162"
          height="78"
          rx="12"
          fill="#13131b"
          stroke="rgba(255,255,255,0.14)"
        />
        <text x="736" y="194" fontSize="13" fontWeight="500" fill="#FFFFFF">
          Edge Neural TTS
        </text>
        <text x="736" y="214" fontSize="11" fill="#9A97A6">
          6 free voices · 0 keys
        </text>
        <text x="736" y="229" fontSize="10.5" fill="#5FD6A8">
          WordBoundary lip-sync
        </text>

        <line x1="621" y1="140" x2="621" y2="164" stroke="#CBA6E8" strokeWidth="1.4" />
        <line x1="702" y1="205" x2="718" y2="205" stroke="#CBA6E8" strokeWidth="1.4" />
        <line x1="801" y1="140" x2="801" y2="164" stroke="#CBA6E8" strokeWidth="1.4" />
      </svg>
    </div>
  );
}
