import React, { useEffect, useRef, useState } from 'react';
import { loadVisionModels } from '../lib/vision';

export default function TrialCamera({ onFlag }) {
  const video = useRef(null);
  const [enabled, setEnabled] = useState(false);
  const [status, setStatus] = useState('');
  const flag = useRef(onFlag);
  useEffect(() => {
    flag.current = onFlag;
  });
  useEffect(() => {
    if (!enabled) return;
    let stopped = false,
      stream,
      timer;
    function stop() {
      stopped = true;
      clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
    }
    async function monitor() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320 }, audio: false });
        if (stopped) {
          stop();
          return;
        }
        video.current.srcObject = stream;
        await video.current.play();
        const { faceLandmarker } = await loadVisionModels();
        if (stopped) return;
        if (!faceLandmarker) throw new Error();
        let last = '',
          since = 0,
          reported = false;
        timer = setInterval(() => {
          if (document.hidden || !video.current || video.current.readyState < 2) {
            last = '';
            return;
          }
          try {
            const now = performance.now();
            const count = faceLandmarker.detectForVideo(video.current, now).faceLandmarks.length;
            const reason =
              count === 1 ? '' : count === 0 ? 'Face outside view' : 'Multiple faces visible';
            setStatus(reason || 'One face visible');
            if (last !== reason) {
              last = reason;
              since = now;
              reported = false;
            }
            if (reason && !reported && now - since >= 3000) {
              reported = true;
              flag.current(reason);
            }
          } catch {
            stop();
            setStatus('Face checks unavailable');
            setEnabled(false);
          }
        }, 750);
      } catch {
        if (!stopped) {
          stop();
          setStatus('Camera or face checks unavailable');
          setEnabled(false);
        }
      }
    }
    monitor();
    return stop;
  }, [enabled]);
  return (
    <aside className="flex flex-wrap items-center gap-3 text-sm">
      <button
        className="qt-btn-secondary"
        onClick={() => {
          setStatus(enabled ? '' : 'Starting…');
          setEnabled(!enabled);
        }}
      >
        {enabled ? 'Stop camera' : 'Enable camera checks'}
      </button>
      <video className={enabled ? 'w-24 rounded-lg' : 'hidden'} muted playsInline ref={video} />
      <span>{status || 'Optional · Face counts stay local. No video is saved.'}</span>
    </aside>
  );
}
