/**
 * 100% local in-browser face, gaze, framing & posture tracking via @mediapipe/tasks-vision.
 * Analysis stays on device. The optional local session recording is handled separately.
 */

let faceLandmarkerPromise = null;
let poseLandmarkerPromise = null;

const WASM_URL = '/vision-runtime';
const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

export async function loadVisionModels(faceOnly = false) {
  const vision = await import('@mediapipe/tasks-vision');
  const { FilesetResolver, FaceLandmarker, PoseLandmarker } = vision;

  if (!faceLandmarkerPromise) {
    faceLandmarkerPromise = (async () => {
      const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
      return FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: faceOnly ? 'CPU' : 'GPU' },
        runningMode: 'VIDEO',
        numFaces: 2,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false,
      }).catch((error) => {
        if (faceOnly) throw error;
        return FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numFaces: 2,
          outputFaceBlendshapes: false,
        });
      });
    })();
  }

  if (!faceOnly && !poseLandmarkerPromise) {
    poseLandmarkerPromise = (async () => {
      const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
      return PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: POSE_MODEL_URL, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numPoses: 1,
      }).catch(() =>
        PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: POSE_MODEL_URL, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numPoses: 1,
        }),
      );
    })();
  }

  const currentFace = faceLandmarkerPromise;
  const currentPose = faceOnly ? null : poseLandmarkerPromise;
  const [face, pose] = await Promise.allSettled([currentFace, currentPose]);
  if (face.status === 'rejected' && currentFace === faceLandmarkerPromise)
    faceLandmarkerPromise = null;
  if (pose.status === 'rejected' && currentPose === poseLandmarkerPromise)
    poseLandmarkerPromise = null;
  return {
    faceLandmarker: face.status === 'fulfilled' ? face.value : null,
    poseLandmarker: pose.status === 'fulfilled' ? pose.value : null,
  };
}

/** Measures average frame luminance (0..255) locally using a tiny offscreen canvas. */
export function measureBrightness(videoEl, canvasEl) {
  if (!videoEl || videoEl.readyState < 2) return null;
  const ctx = canvasEl.getContext('2d', { willReadFrequently: true });
  canvasEl.width = 64;
  canvasEl.height = 36;
  ctx.drawImage(videoEl, 0, 0, 64, 36);
  const { data } = ctx.getImageData(0, 0, 64, 36);
  let sum = 0;
  const pixels = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  }
  return Math.round(sum / pixels);
}

/**
 * Evaluates a single video frame for framing, gaze estimate, head pose & shoulder alignment.
 */
export function analyzeFrame(videoEl, models, brightCanvas, timestampMs) {
  if (!videoEl || videoEl.readyState < 2) return null;
  const brightness = measureBrightness(videoEl, brightCanvas);
  const result = {
    brightness,
    faceDetected: false,
    framingOk: false,
    eyeContactOk: false,
    noseX: null,
    noseY: null,
    postureDetected: false,
    postureUpright: false,
    shoulderX: null,
    shoulderY: null,
  };

  if (models?.faceLandmarker) {
    try {
      const fRes = models.faceLandmarker.detectForVideo(videoEl, timestampMs);
      result.faceCount = fRes.faceLandmarks?.length || 0;
      const lm = fRes?.faceLandmarks?.[0];
      if (lm && lm.length >= 468) {
        result.faceDetected = true;
        result.lipGap =
          Math.abs(lm[13].y - lm[14].y) / Math.max(0.01, Math.abs(lm[152].y - lm[10].y));
        const nose = lm[1];
        const leftCheek = lm[234];
        const rightCheek = lm[454];
        const topHead = lm[10];
        const chin = lm[152];

        result.noseX = nose.x;
        result.noseY = nose.y;

        const faceWidth = Math.abs(rightCheek.x - leftCheek.x);
        const faceHeight = Math.abs(chin.y - topHead.y);
        const centerX = (leftCheek.x + rightCheek.x) / 2;
        const centerY = (topHead.y + chin.y) / 2;

        // Safe framing window
        result.framingOk =
          centerX >= 0.24 &&
          centerX <= 0.76 &&
          centerY >= 0.16 &&
          centerY <= 0.72 &&
          faceHeight >= 0.16 &&
          faceHeight <= 0.65;

        // Horizontal yaw proxy from nose distance to cheeks
        const distLeft = Math.abs(nose.x - leftCheek.x);
        const distRight = Math.abs(rightCheek.x - nose.x);
        const yawRatio = faceWidth > 0.001 ? Math.abs(distLeft - distRight) / faceWidth : 1;

        // Iris offset proxy if refined landmarks exist (478 points)
        let irisCentered = true;
        if (lm.length >= 478) {
          const leftIris = lm[468];
          const lOuter = lm[33];
          const lInner = lm[133];
          const eyeW = Math.abs(lInner.x - lOuter.x);
          if (eyeW > 0.002) {
            const rel = (leftIris.x - Math.min(lOuter.x, lInner.x)) / eyeW;
            irisCentered = rel >= 0.3 && rel <= 0.7;
          }
        }
        result.eyeContactOk = yawRatio < 0.32 && irisCentered;
      }
    } catch {
      // ignore transient detection error
    }
  }

  if (models?.poseLandmarker) {
    try {
      const pRes = models.poseLandmarker.detectForVideo(videoEl, timestampMs);
      const plm = pRes?.landmarks?.[0];
      if (plm && plm.length > 12) {
        const lSh = plm[11];
        const rSh = plm[12];
        if ((lSh.visibility ?? 0.5) > 0.4 && (rSh.visibility ?? 0.5) > 0.4) {
          result.postureDetected = true;
          const dy = Math.abs(lSh.y - rSh.y);
          const dx = Math.max(0.05, Math.abs(lSh.x - rSh.x));
          const tiltDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
          result.postureUpright = tiltDeg < 11;
          result.shoulderX = (lSh.x + rSh.x) / 2;
          result.shoulderY = (lSh.y + rSh.y) / 2;
        }
      }
    } catch {
      // ignore
    }
  }

  return result;
}

export function createVisionTurnAggregator() {
  let frames = 0;
  let faceFrames = 0;
  let framingOkFrames = 0;
  let eyeOkFrames = 0;
  let postureFrames = 0;
  let postureOkFrames = 0;
  let brightSum = 0;
  let brightCount = 0;
  let prevNose = null;
  let noseDeltaSum = 0;
  let prevShoulder = null;
  let fidgetEvents = 0;
  let lastFidgetMs = 0;

  return {
    reset() {
      frames = 0;
      faceFrames = 0;
      framingOkFrames = 0;
      eyeOkFrames = 0;
      postureFrames = 0;
      postureOkFrames = 0;
      brightSum = 0;
      brightCount = 0;
      prevNose = null;
      noseDeltaSum = 0;
      prevShoulder = null;
      fidgetEvents = 0;
      lastFidgetMs = 0;
    },
    push(sample, nowMs = performance.now()) {
      if (!sample) return;
      frames += 1;
      if (sample.brightness !== null) {
        brightSum += sample.brightness;
        brightCount += 1;
      }
      if (sample.faceDetected) {
        faceFrames += 1;
        if (sample.framingOk) framingOkFrames += 1;
        if (sample.eyeContactOk) eyeOkFrames += 1;
        if (prevNose) {
          noseDeltaSum += Math.hypot(sample.noseX - prevNose.x, sample.noseY - prevNose.y);
        }
        prevNose = { x: sample.noseX, y: sample.noseY };
      }
      if (sample.postureDetected) {
        postureFrames += 1;
        if (sample.postureUpright) postureOkFrames += 1;
        if (prevShoulder) {
          const shift = Math.hypot(
            sample.shoulderX - prevShoulder.x,
            sample.shoulderY - prevShoulder.y,
          );
          if (shift > 0.055 && nowMs - lastFidgetMs > 2500) {
            fidgetEvents += 1;
            lastFidgetMs = nowMs;
          }
        }
        prevShoulder = { x: sample.shoulderX, y: sample.shoulderY };
      }
    },
    finish() {
      const reasons = [];
      const avgBrightness = brightCount ? Math.round(brightSum / brightCount) : null;
      if (frames < 5) {
        reasons.push('Camera tracking was inactive or paused during this answer.');
        return {
          measured: false,
          unmeasured_reasons: reasons,
          avg_brightness: avgBrightness,
          fidget_events: 0,
        };
      }
      const faceRatio = faceFrames / frames;
      if (avgBrightness !== null && avgBrightness < 40) {
        reasons.push('Lighting was too dim for reliable face/gaze tracking.');
      }
      if (avgBrightness !== null && avgBrightness < 40)
        return { measured: false, unmeasured_reasons: reasons, avg_brightness: avgBrightness };
      if (faceRatio < 0.2) {
        reasons.push('Face was out of frame for most of this answer.');
        return {
          measured: false,
          face_detected_ratio: Number(faceRatio.toFixed(2)),
          avg_brightness: avgBrightness,
          fidget_events: 0,
          unmeasured_reasons: reasons,
        };
      }

      const avgNoseDelta = faceFrames > 1 ? noseDeltaSum / (faceFrames - 1) : 0;
      const headStability = Math.max(0.25, Math.min(1, 1 - Math.max(0, avgNoseDelta - 0.008) * 14));
      const postureMeasured = postureFrames >= Math.max(3, frames * 0.2);

      return {
        measured: true,
        face_detected_ratio: Number(faceRatio.toFixed(2)),
        eye_contact_ratio: Number((eyeOkFrames / Math.max(1, faceFrames)).toFixed(2)),
        framing_ok_ratio: Number((framingOkFrames / Math.max(1, faceFrames)).toFixed(2)),
        head_stability_score: Number(headStability.toFixed(2)),
        posture_measured: postureMeasured,
        posture_upright_ratio: postureMeasured
          ? Number((postureOkFrames / Math.max(1, postureFrames)).toFixed(2))
          : null,
        fidget_events: fidgetEvents,
        avg_brightness: avgBrightness,
        unmeasured_reasons: postureMeasured
          ? []
          : ['Shoulders were outside the frame; posture excluded.'],
      };
    },
  };
}

// Download model weights only. Inference reads the camera element on this device.
export async function loadPhoneDetector() {
  const { FilesetResolver, ObjectDetector } = await import('@mediapipe/tasks-vision');
  const files = await FilesetResolver.forVisionTasks(WASM_URL);
  return ObjectDetector.createFromOptions(files, {
    baseOptions: {
      modelAssetPath:
        'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite',
      delegate: 'CPU',
    },
    runningMode: 'VIDEO',
    scoreThreshold: 0.75,
    categoryAllowlist: ['cell phone'],
    maxResults: 1,
  });
}
export function createPhoneMonitor() {
  let consecutive = 0,
    absent = 0,
    flagged = false;
  return (detections) => {
    const seen = detections.some((d) =>
      d.categories?.some((c) => c.categoryName === 'cell phone' && c.score >= 0.75),
    );
    if (!seen) {
      consecutive = 0;
      if (++absent >= 3) flagged = false;
      return false;
    }
    absent = 0;
    if (++consecutive < 3 || flagged) return false;
    flagged = true;
    return true;
  };
}

// This counts consecutive observations, without identifying speakers or inferring intent.
export function createPresenceMonitor() {
  let multiple = 0;
  let unexpectedAudio = 0;
  let previousTime = null;
  return (sample, micLevel, listening, now) => {
    const gap = previousTime === null || now - previousTime > 1400;
    if (gap) {
      multiple = 0;
      unexpectedAudio = 0;
    }
    previousTime = now;
    const checkSound =
      listening &&
      (sample.faceCount === 0 || (sample.faceCount === 1 && Number.isFinite(sample.lipGap)));
    multiple = sample.faceCount > 1 ? multiple + 1 : 0;
    unexpectedAudio =
      checkSound && micLevel > 0.22 && (sample.faceCount === 0 || sample.lipGap < 0.025)
        ? unexpectedAudio + 1
        : 0;
    return { gap, checkSound, multipleFaces: multiple === 4, audioMismatch: unexpectedAudio === 5 };
  };
}
