import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * 3D Depth-Grid Human Portrait Particle Bust
 * - Smooth Gaussian lip/jaw elasticity (`aMouthWeight` 0..1) + upper lip + brow lift (`aBrowWeight`)
 * - Crisp square micro-pixel lattice with Z-depth relief, dynamic scroll wave & dissolve/reform
 * - Interactive GPU click shockwave ripple (`uClickWave` + `uClickPos`) on landing/showcase
 * - Expressive interview animations: lip-sync, eye blinks, attentive brow lift, mic-driven nods
 * - Supports `persona`: 'female' | 'male'
 */

const VERTEX_SHADER = `
  attribute float aSeed;
  attribute float aMouthWeight;
  attribute float aUpperLip;
  attribute float aEyeWeight;
  attribute float aBrowWeight;
  attribute float aDepth;

  uniform float uTime;
  uniform float uPointSize;
  uniform float uMouthOpen;
  uniform float uBlink;
  uniform float uSpeakPulse;
  uniform float uListenGlow;
  uniform float uThinkWave;
  uniform float uScrollWave;
  uniform float uDissolve;
  uniform float uReform;
  uniform float uHoverActive;
  uniform vec2 uMouse;
  uniform vec2 uClickPos;
  uniform float uClickWave;
  uniform float uReducedMotion;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    vec3 col = color;
    float alpha = 1.0;

    // Gentle living chest/shoulder breath
    if (uReducedMotion < 0.5) {
      float breath = sin(uTime * 1.25) * 0.012;
      float shoulderMask = smoothstep(-0.28, -0.82, p.y);
      p.y += breath * shoulderMask;
      p.z += breath * 0.65 * shoulderMask;

      // Subtle continuous 3D pixel relief wave during scrolling transitions
      if (uScrollWave > 0.005) {
        float w = sin(p.y * 5.2 - uTime * 3.8) * cos(p.x * 3.4);
        p.z += w * uScrollWave * 0.11;
        col = mix(col, vec3(0.84, 0.72, 0.99), abs(w) * uScrollWave * 0.22);
      }
    }

    // Smooth organic Gaussian mouth/jaw articulation (continuous ramp, zero seam!)
    if (uMouthOpen > 0.002) {
      float jawDrop = uMouthOpen * 0.036;
      float smileLift = uMouthOpen * 0.008;
      p.y -= aMouthWeight * jawDrop;
      p.z += aMouthWeight * (uMouthOpen * 0.020);
      p.y += aUpperLip * (uMouthOpen * 0.012);
      p.y += aBrowWeight * (uMouthOpen * 0.010 + smileLift * 0.5);
      col = mix(col, vec3(0.96, 0.99, 0.65), (aMouthWeight + aUpperLip) * uMouthOpen * 0.24);
    }

    // Smooth eye-blink dimming + attentive slight brow lift while listening
    if (aEyeWeight > 0.01 && uBlink > 0.01) {
      col *= (1.0 - aEyeWeight * uBlink * 0.62);
      p.y -= aEyeWeight * uBlink * 0.008;
    }
    if (aBrowWeight > 0.01 && uListenGlow > 0.01 && uReducedMotion < 0.5) {
      p.y += aBrowWeight * uListenGlow * 0.014;
    }

    // Soft voice luminance pulse along face while AI speaks
    if (uSpeakPulse > 0.01 && uReducedMotion < 0.5) {
      float wave = sin(p.y * 7.8 - uTime * 7.2) * 0.5 + 0.5;
      col = mix(col, vec3(0.95, 0.99, 0.66), uSpeakPulse * 0.16 * wave * aDepth);
    }

    // Quiet lavender shimmer while thinking
    if (uThinkWave > 0.01 && uReducedMotion < 0.5) {
      float shimmer = sin(p.x * 4.5 + uTime * 3.0) * 0.5 + 0.5;
      col = mix(col, vec3(0.84, 0.72, 0.98), uThinkWave * 0.26 * shimmer);
    }

    // Attentive mint-lime listening resonance when candidate speaks into mic
    if (uListenGlow > 0.01 && uReducedMotion < 0.5) {
      float rim = 1.0 - aDepth;
      col = mix(col, vec3(0.37, 0.84, 0.66), uListenGlow * 0.30 * (0.35 + rim * 0.65));
    }

    // Pixel dissolve (Feature A exit) AND pixel reformation (Feature B entrance)
    float scatter = max(uDissolve, uReform);
    if (scatter > 0.001 && uReducedMotion < 0.5) {
      float stagger = clamp((scatter - aSeed * 0.28) / 0.72, 0.0, 1.0);
      float s = stagger * stagger * (3.0 - 2.0 * stagger);
      float dir = uReform > uDissolve ? 1.0 : -1.0;
      p.x += (aSeed - 0.5) * 2.25 * s * dir;
      p.y += (fract(aSeed * 5.3) - 0.42) * 1.45 * s + sin(uTime * 1.9 + aSeed * 14.0) * 0.08 * s;
      p.z += (fract(aSeed * 11.7) - 0.5) * 1.55 * s;
      col = mix(col, vec3(0.88, 0.96, 0.25), s * 0.38);
      alpha *= (1.0 - smoothstep(0.55, 1.0, s) * 0.78);
    }

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    vec4 clipPos = projectionMatrix * mvPos;
    vec2 ndc = clipPos.xy / max(0.001, clipPos.w);

    // Interactive click shockwave ripple across pixel grid
    if (uClickWave > 0.005 && uReducedMotion < 0.5) {
      float radius = (1.0 - uClickWave) * 1.75;
      float dClick = distance(ndc, uClickPos);
      float ring = exp(-pow((dClick - radius) / 0.13, 2.0)) * uClickWave;
      p.z += ring * 0.22;
      mvPos = modelViewMatrix * vec4(p, 1.0);
      clipPos = projectionMatrix * mvPos;
      col = mix(col, vec3(0.88, 0.96, 0.22), ring * 0.78);
    }

    // Subtle tactile cursor ripple on landing
    if (uHoverActive > 0.01 && uReducedMotion < 0.5) {
      float dist = distance(ndc, uMouse);
      float glow = smoothstep(0.26, 0.0, dist) * uHoverActive;
      p.z += glow * 0.045;
      p.xy += normalize(ndc - uMouse + vec2(0.0001)) * glow * 0.012;
      mvPos = modelViewMatrix * vec4(p, 1.0);
      clipPos = projectionMatrix * mvPos;
      col = mix(col, vec3(0.92, 0.99, 0.45), glow * 0.28);
    }

    gl_Position = clipPos;
    float depthScale = clamp(4.6 / max(1.0, -mvPos.z), 0.88, 2.45);
    gl_PointSize = uPointSize * depthScale;
    vColor = col;
    vAlpha = alpha;
  }
`;

const FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    // Crisp square micro-pixel lattice reading sharply up close
    vec2 uv = abs(gl_PointCoord - 0.5) * 2.0;
    float box = max(uv.x, uv.y);
    if (box > 0.90) discard;
    float core = 1.0 - smoothstep(0.66, 0.90, box);
    gl_FragColor = vec4(vColor, core * 0.96 * vAlpha);
  }
`;

function buildAmbientDust() {
  const count = 96;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 11;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 7.0;
    pos[i * 3 + 2] = -1.6 - Math.random() * 4.5;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return geo;
}

function buildPortraitPointsFromImage(img, isLowPower) {
  const cols = isLowPower ? 128 : 220;
  const rows = isLowPower ? 128 : 220;

  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, cols, rows);
  const { data } = ctx.getImageData(0, 0, cols, rows);

  const positions = [];
  const colors = [];
  const seeds = [];
  const mouthWeights = [];
  const upperLips = [];
  const eyeWeights = [];
  const browWeights = [];
  const depths = [];

  const cDeep = new THREE.Color('#4B366B');
  const cLavender = new THREE.Color('#CBA6E8');
  const cWhite = new THREE.Color('#FFFFFF');
  const cLime = new THREE.Color('#E1F534');
  const tmp = new THREE.Color();

  const smoothstep = (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  for (let iy = 0; iy < rows; iy++) {
    const v = 1 - iy / (rows - 1);
    const y = (v - 0.5) * 2.55;

    for (let ix = 0; ix < cols; ix++) {
      const u = ix / (cols - 1);
      const x = (u - 0.5) * 2.55;

      const idx = (iy * cols + ix) * 4;
      const lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;

      const inShoulderBox = v < 0.36 && Math.abs(x) < 1.18;
      const minThreshold = inShoulderBox ? 0.032 : 0.055;
      if (lum < minThreshold) continue;

      const headCurve = Math.max(0, 1 - Math.pow(x / 0.68, 2));
      const shoulderWrap = Math.max(0, 1 - Math.pow(x / 1.15, 2));
      const isFace = smoothstep(0.32, 0.45, v);
      const wrapZ = headCurve * 0.49 * isFace + shoulderWrap * 0.34 * (1 - isFace);
      const reliefZ = Math.pow(lum, 0.88) * 0.36;
      const z = wrapZ + reliefZ - 0.18;

      const belowLip = 1 - smoothstep(0.398, 0.422, v);
      const jawWeight =
        belowLip * Math.exp(-Math.pow(x / 0.19, 2) - Math.pow((v - 0.378) / 0.048, 2));
      const uLip = Math.exp(-Math.pow(x / 0.14, 2) - Math.pow((v - 0.424) / 0.016, 2));
      const eyeL = Math.exp(-Math.pow((x + 0.165) / 0.075, 2) - Math.pow((v - 0.558) / 0.025, 2));
      const eyeR = Math.exp(-Math.pow((x - 0.165) / 0.075, 2) - Math.pow((v - 0.558) / 0.025, 2));
      const browL = Math.exp(-Math.pow((x + 0.17) / 0.1, 2) - Math.pow((v - 0.625) / 0.028, 2));
      const browR = Math.exp(-Math.pow((x - 0.17) / 0.1, 2) - Math.pow((v - 0.625) / 0.028, 2));

      const lit = smoothstep(0.05, 0.92, lum);
      const shoulderLime = 1 - smoothstep(0.18, 0.34, v);
      const neckFade = 1 - smoothstep(0.28, 0.42, v);

      tmp.copy(cDeep).lerp(cLavender, Math.min(1, 0.36 + Math.pow(lit, 0.7) * 0.76));
      tmp.lerp(cWhite, Math.pow(lit, 1.75) * 0.9 * (1 - shoulderLime * 0.82));

      if (neckFade > 0.02) {
        const boostedShoulder = Math.pow(lum, 0.46);
        const limeTarget = cLime.clone().multiplyScalar(0.58 + boostedShoulder * 0.75);
        tmp.lerp(limeTarget, shoulderLime * 0.92 + (neckFade - shoulderLime) * 0.38);
      }

      const bottomEdge = smoothstep(0.03, 0.16, v);
      tmp.multiplyScalar(0.45 + 0.55 * bottomEdge);

      positions.push(x, y, z);
      colors.push(tmp.r, tmp.g, tmp.b);
      seeds.push(Math.sin(ix * 12.9898 + iy * 78.233) * 0.5 + 0.5);
      mouthWeights.push(jawWeight);
      upperLips.push(uLip);
      eyeWeights.push(Math.min(1, eyeL + eyeR));
      browWeights.push(Math.min(1, browL + browR));
      depths.push(lit);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
  geo.setAttribute('aMouthWeight', new THREE.Float32BufferAttribute(mouthWeights, 1));
  geo.setAttribute('aUpperLip', new THREE.Float32BufferAttribute(upperLips, 1));
  geo.setAttribute('aEyeWeight', new THREE.Float32BufferAttribute(eyeWeights, 1));
  geo.setAttribute('aBrowWeight', new THREE.Float32BufferAttribute(browWeights, 1));
  geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(depths, 1));
  return geo;
}

export default function ParticleBust({
  className = '',
  persona = 'female',
  mode = 'landing',
  state = 'ready',
  mouthOpenRef = null,
  micLevelRef = null,
  scrollStateRef = null,
  onCharacterClick = null,
}) {
  const containerRef = useRef(null);
  const propsRef = useRef({ mode, state });
  propsRef.current = { mode, state };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isLowPower =
      typeof window !== 'undefined' &&
      (window.innerWidth < 768 ||
        (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4));

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: true,
        preserveDrawingBuffer: mode !== 'landing',
        powerPreference: 'high-performance',
      });
    } catch {
      el.style.background =
        'center / contain no-repeat url(/models/interviewer-bust-' + persona + '.jpg)';
      return () => {
        el.style.background = '';
      };
    }

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, isLowPower || mode === 'landing' ? 1 : 1.35),
    );
    renderer.setSize(el.clientWidth || 1, el.clientHeight || 1);
    renderer.setClearColor(0x000000, 0);
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      32,
      (el.clientWidth || 1) / Math.max(1, el.clientHeight || 1),
      0.1,
      50,
    );
    camera.position.set(0, 0.04, 4.35);

    const dustGeo = buildAmbientDust();
    const dustMat = new THREE.PointsMaterial({
      color: 0xcba6e8,
      size: 0.022,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);

    const uniforms = {
      uTime: { value: 0 },
      uPointSize: { value: isLowPower ? 2.05 : 2.95 },
      uMouthOpen: { value: 0 },
      uBlink: { value: 0 },
      uSpeakPulse: { value: 0 },
      uListenGlow: { value: 0 },
      uThinkWave: { value: 0 },
      uScrollWave: { value: 0 },
      uDissolve: { value: 0 },
      uReform: { value: 0 },
      uHoverActive: { value: mode === 'interview' ? 0 : 1 },
      uMouse: { value: new THREE.Vector2(99, 99) },
      uClickPos: { value: new THREE.Vector2(0, 0) },
      uClickWave: { value: 0 },
      uReducedMotion: { value: prefersReduced ? 1 : 0 },
    };

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
    });

    let portraitPoints = null;
    let portraitGeo = null;
    let disposed = false;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (disposed) return;
      portraitGeo = buildPortraitPointsFromImage(img, isLowPower);
      portraitPoints = new THREE.Points(portraitGeo, material);
      scene.add(portraitPoints);
    };
    img.src =
      persona === 'male'
        ? '/models/interviewer-bust-male.jpg'
        : '/models/interviewer-bust-female.jpg';

    const mouseTarget = new THREE.Vector2(99, 99);
    const gazeTarget = { x: 0, y: 0 };
    const onPointerMove = (e) => {
      if (propsRef.current.mode === 'interview') return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      mouseTarget.set(x, y);
      gazeTarget.x = Math.max(-1, Math.min(1, x));
      gazeTarget.y = Math.max(-1, Math.min(1, y));
    };
    const onPointerLeave = () => {
      mouseTarget.set(99, 99);
      gazeTarget.x = 0;
      gazeTarget.y = 0;
    };
    const onClick = (e) => {
      if (propsRef.current.mode === 'interview') return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      uniforms.uClickPos.value.set(x, y);
      uniforms.uClickWave.value = 1.0;
      if (onCharacterClick) onCharacterClick();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    el.addEventListener('pointerleave', onPointerLeave);
    el.addEventListener('click', onClick);

    const resizeObserver = new ResizeObserver(() => {
      const w = el.clientWidth || 1;
      const h = Math.max(1, el.clientHeight || 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(el);

    let rafId = null;
    let last = performance.now();
    let smoothMouth = 0;
    let smoothSpeak = 0;
    let smoothListen = 0;
    let smoothThink = 0;
    let smoothZoom = 0;
    let smoothShiftX = 0;
    let smoothScrollWave = 0;
    let smoothScrollPitch = 0;
    let smoothDissolve = 0;
    let smoothReform = 0;
    let smoothYaw = 0;
    let smoothPitch = 0;
    let smoothRoll = 0;
    let nextBlinkAt = 2.4;

    let visible = true;
    const observer =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver((entries) => {
            visible = entries[0].isIntersecting;
            resume();
          })
        : null;
    observer?.observe(el);
    const frameDelay = prefersReduced ? 125 : isLowPower ? 33 : mode === 'landing' ? 15 : 32;
    const animate = (now) => {
      rafId = null;
      if (disposed || document.hidden || !visible) return;
      if (now - last < frameDelay) {
        rafId = requestAnimationFrame(animate);
        return;
      }

      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      uniforms.uTime.value += dt;
      const t = uniforms.uTime.value;

      if (uniforms.uClickWave.value > 0) {
        uniforms.uClickWave.value = Math.max(0, uniforms.uClickWave.value - dt * 1.15);
      }

      if (!prefersReduced) {
        if (t > nextBlinkAt + 0.16) {
          nextBlinkAt = t + 2.8 + Math.random() * 2.5;
          uniforms.uBlink.value = 0;
        } else if (t >= nextBlinkAt) {
          uniforms.uBlink.value = Math.sin(((t - nextBlinkAt) / 0.16) * Math.PI);
        }
      }

      const cur = propsRef.current;
      const sState = scrollStateRef?.current || {
        zoomProgress: 0,
        shiftX: 0,
        dissolve: 0,
        reform: 0,
        wave: 0,
        tiltY: 0,
      };

      const targetMouth = mouthOpenRef ? mouthOpenRef.current || 0 : 0;
      smoothMouth += (targetMouth - smoothMouth) * Math.min(1, dt * 18);
      uniforms.uMouthOpen.value = smoothMouth;

      const targetListen =
        cur.state === 'listening' && micLevelRef
          ? Math.min(1, (micLevelRef.current || 0) * 1.35)
          : cur.state === 'listening'
            ? 0.16
            : 0;
      smoothSpeak += ((cur.state === 'speaking' ? 1 : 0) - smoothSpeak) * Math.min(1, dt * 6);
      smoothListen += (targetListen - smoothListen) * Math.min(1, dt * 10);
      smoothThink += ((cur.state === 'thinking' ? 1 : 0) - smoothThink) * Math.min(1, dt * 5);
      uniforms.uSpeakPulse.value = smoothSpeak;
      uniforms.uListenGlow.value = smoothListen;
      uniforms.uThinkWave.value = smoothThink;

      const damp = 1 - Math.pow(1 - 0.13, dt * 60);
      smoothZoom += (sState.zoomProgress - smoothZoom) * damp;
      smoothShiftX += (sState.shiftX - smoothShiftX) * damp;
      smoothScrollWave += ((sState.wave || 0) - smoothScrollWave) * damp;
      smoothScrollPitch += ((sState.tiltY || 0) - smoothScrollPitch) * damp;
      smoothDissolve += ((sState.dissolve || 0) - smoothDissolve) * damp;
      smoothReform += ((sState.reform || 0) - smoothReform) * damp;
      uniforms.uScrollWave.value = smoothScrollWave;
      uniforms.uDissolve.value = smoothDissolve;
      uniforms.uReform.value = smoothReform;
      uniforms.uHoverActive.value =
        cur.mode === 'interview' ? 0 : 1 - Math.max(smoothDissolve, smoothReform) * 0.6;

      uniforms.uMouse.value.lerp(mouseTarget, Math.min(1, dt * 7));

      const listenZ = cur.mode === 'interview' && cur.state === 'listening' ? 0.18 : 0;
      const camZ = 4.35 - smoothZoom * 1.85 - listenZ;
      const camY = 0.04 + smoothZoom * 0.22;
      camera.position.set(0, camY, camZ);
      uniforms.uPointSize.value =
        (isLowPower ? 2.05 : 2.95) + smoothZoom * (isLowPower ? 0.9 : 1.65);

      if (portraitPoints) {
        portraitPoints.position.x = smoothShiftX * (1.22 - smoothZoom * 0.15);
        portraitPoints.position.y = -0.02 + smoothZoom * 0.05;

        if (!prefersReduced) {
          if (cur.mode === 'interview') {
            if (cur.state === 'speaking') {
              const targetYaw = Math.sin(t * 0.9) * 0.085 + Math.sin(t * 2.0) * 0.032;
              const targetPitch = Math.sin(t * 2.6) * 0.034 + smoothMouth * 0.042;
              const targetRoll = Math.sin(t * 1.15) * 0.028;
              smoothYaw += (targetYaw - smoothYaw) * Math.min(1, dt * 3.8);
              smoothPitch += (targetPitch - smoothPitch) * Math.min(1, dt * 4.8);
              smoothRoll += (targetRoll - smoothRoll) * Math.min(1, dt * 3.2);
            } else if (cur.state === 'thinking') {
              const targetYaw = 0.12 + Math.sin(t * 0.72) * 0.032;
              const targetPitch = -0.045;
              const targetRoll = -0.05;
              smoothYaw += (targetYaw - smoothYaw) * Math.min(1, dt * 3.0);
              smoothPitch += (targetPitch - smoothPitch) * Math.min(1, dt * 3.0);
              smoothRoll += (targetRoll - smoothRoll) * Math.min(1, dt * 3.0);
            } else {
              const nodAmp = 0.016 + smoothListen * 0.038;
              const targetYaw = Math.sin(t * 0.42) * 0.048;
              const targetPitch = Math.sin(t * 1.85) * nodAmp;
              const targetRoll = 0.02 * Math.sin(t * 0.52);
              smoothYaw += (targetYaw - smoothYaw) * Math.min(1, dt * 3.2);
              smoothPitch += (targetPitch - smoothPitch) * Math.min(1, dt * 4.2);
              smoothRoll += (targetRoll - smoothRoll) * Math.min(1, dt * 2.6);
            }
          } else {
            const idleYaw = Math.sin(t * 0.28) * 0.15;
            const sideAngle = smoothShiftX * -0.18;
            const targetYaw = idleYaw + sideAngle + gazeTarget.x * 0.14;
            const targetPitch = -gazeTarget.y * 0.08 + smoothScrollPitch;
            smoothYaw += (targetYaw - smoothYaw) * Math.min(1, dt * 3.6);
            smoothPitch += (targetPitch - smoothPitch) * Math.min(1, dt * 3.6);
            smoothRoll += (smoothShiftX * 0.03 - smoothRoll) * Math.min(1, dt * 3.0);
          }
          portraitPoints.rotation.y = smoothYaw;
          portraitPoints.rotation.x = smoothPitch;
          portraitPoints.rotation.z = smoothRoll;
        }
      }

      if (!prefersReduced) {
        dust.rotation.y += dt * 0.015;
        dust.position.y = Math.sin(t * 0.4) * 0.08;
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    function resume() {
      if (!disposed && visible && !document.hidden && !rafId)
        rafId = requestAnimationFrame(animate);
    }
    document.addEventListener('visibilitychange', resume);
    resume();

    return () => {
      document.removeEventListener('visibilitychange', resume);
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      observer?.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerleave', onPointerLeave);
      el.removeEventListener('click', onClick);
      if (portraitGeo) portraitGeo.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, [persona, mode, mouthOpenRef, scrollStateRef, onCharacterClick]);

  return (
    <div
      className={`relative overflow-hidden ${mode === 'landing' ? 'cursor-pointer' : ''} ${className}`}
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 46% 44% at 50% 42%, rgba(203,166,232,0.18) 0%, rgba(92,68,128,0.07) 44%, transparent 72%), radial-gradient(ellipse 52% 34% at 50% 78%, rgba(225,245,52,0.11) 0%, transparent 62%)',
        }}
      />
      <div ref={containerRef} className="relative h-full w-full" />
    </div>
  );
}
