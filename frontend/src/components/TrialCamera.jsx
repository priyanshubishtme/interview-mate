import React, { useEffect, useRef, useState } from 'react';
import { loadVisionModels, loadPhoneDetector, createPhoneMonitor } from '../lib/vision';

export default function TrialCamera({ onFlag }) {
  const video = useRef(null);
  const [enabled, setEnabled] = useState(false);
  const [phone, setPhone] = useState('');
  const [status, setStatus] = useState('');
  const flag = useRef(onFlag);
  useEffect(() => {
    flag.current = onFlag;
  });
  useEffect(() => {
    if (!enabled) return;
    let stopped = false,
      detector,
      stream,
      timer;
    function stop() {
      stopped = true;
      clearInterval(timer);
      detector?.close();
      detector = null;
      stream?.getTracks().forEach((track) => {
        track.onended = null;
        track.stop();
      });
    }
    async function monitor() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320 }, audio: false });
        if (stopped) {
          stop();
          return;
        }
        stream.getVideoTracks()[0].onended = () => {
          if (stopped) return;
          setStatus('Camera disconnected');
          setEnabled(false);
          flag.current('Camera disconnected');
        };
        video.current.srcObject = stream;
        await video.current.play();
        if (stopped) return;
        const checkPhone = createPhoneMonitor();
        setPhone('Loading phone checks…');
        loadPhoneDetector()
          .then((model) => {
            if (stopped) {
              model.close();
              return;
            }
            detector = model;
            setPhone('Phone checks on');
          })
          .catch(() => {
            if (!stopped) setPhone('Phone checks unavailable');
          });
        const { faceLandmarker } = await loadVisionModels(true);
        if (stopped) return;
        if (!faceLandmarker) throw new Error();
        let last = '',
          since = 0,
          reported = false;
        timer = setInterval(() => {
          if (document.hidden || !video.current || video.current.readyState < 2) {
            last = '';
            checkPhone([]);
            return;
          }
          try {
            const now = performance.now();
            if (detector) {
              try {
                if (checkPhone(detector.detectForVideo(video.current, now).detections)) {
                  setPhone('Possible phone flagged');
                  flag.current('Possible phone visible');
                }
              } catch {
                detector.close();
                detector = null;
                setPhone('Phone checks unavailable');
              }
            }
            const count = faceLandmarker.detectForVideo(video.current, now).faceLandmarks.length;
            const reason =
              count === 1 ? '' : count === 0 ? 'No face detected' : 'Multiple faces visible';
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
          setPhone('');
          setStatus(enabled ? '' : 'Starting…');
          setEnabled(!enabled);
        }}
      >
        {enabled ? 'Stop camera' : 'Enable camera checks'}
      </button>
      <video className={enabled ? 'w-24 rounded-lg' : 'hidden'} muted playsInline ref={video} />
      <span role="status">
        {status || 'Optional · Face and phone checks run on this device. No video is saved.'}
        {enabled && phone ? ' · ' + phone : ''}
      </span>
    </aside>
  );
}
