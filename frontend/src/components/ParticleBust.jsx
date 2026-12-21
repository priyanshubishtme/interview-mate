import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * 3D Depth-Grid Human Portrait Particle Bust
 * Samples /models/interviewer-bust.jpg on a regular pixel lattice so up close
 * the points form a crisp grid of tiny glowing squares, extruded into smooth 3D
 * anatomical depth (head curvature + facial luminance relief + shoulders).
 *
 * Reads optional mutable `scrollStateRef` directly in WebGL rAF for zero React re-renders.
 */

const VERTEX_SHADER = `
  attribute float aSeed;
  attribute float aRegion; // 0 = base, 1 = jaw/lower lip, 2 = upper lip, 3 = eyelids
  attribute float aDepth;

  uniform float uTime;
  uniform float uPointSize;
  uniform float uMouthOpen;
  uniform float uBlink;
  uniform float uSpeakPulse;
  uniform float uThinkWave;
  uniform float uDissolve;
  uniform float uHoverActive;
  uniform vec2 uMouse;
  uniform float uReducedMotion;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    vec3 col = color;
    float alpha = 1.0;

    // Gentle, natural breathing on chest & shoulders
    if (uReducedMotion < 0.5) {
      float breath = sin(uTime * 1.3) * 0.011;
      float shoulderMask = smoothstep(-0.28, -0.82, p.y);
      p.y += breath * shoulderMask;
      p.z += breath * 0.55 * shoulderMask;
    }

    // Subtle speaking mouth & jaw articulation
    if (aRegion > 0.5 && aRegion < 1.5) {
      p.y -= uMouthOpen * 0.052;
      p.z += uMouthOpen * 0.014;
    } else if (aRegion > 1.5 && aRegion < 2.5) {
      p.y += uMouthOpen * 0.015;
    }

    // Subtle eye-blink dimming
    if (aRegion > 2.5 && uBlink > 0.01) {
      col *= (1.0 - uBlink * 0.52);
    }

    // Soft voice luminance pulse along face contour while AI speaks
    if (uSpeakPulse > 0.01 && uReducedMotion < 0.5) {
      float wave = sin(p.y * 8.0 - uTime * 7.0) * 0.5 + 0.5;
      col = mix(col, vec3(0.95, 0.99, 0.68), uSpeakPulse * 0.14 * wave * aDepth);
    }

    // Quiet contemplative lavender wave while thinking
    if (uThinkWave > 0.01 && uReducedMotion < 0.5) {
      float shimmer = sin(p.x * 5.0 + uTime * 3.2) * 0.5 + 0.5;
      col = mix(col, vec3(0.84, 0.72, 0.98), uThinkWave * 0.24 * shimmer);
    }

    // Controlled Transition 3 particle dissolve
    if (uDissolve > 0.001 && uReducedMotion < 0.5) {
      float d = smoothstep(0.0, 1.0, uDissolve);
      p.x += (aSeed - 0.5) * 1.9 * d;
      p.y -= (aSeed * 0.85 + 0.15) * d - sin(uTime * 1.6 + aSeed * 12.0) * 0.08 * d;
      p.z += (fract(aSeed * 9.7) - 0.5) * 1.2 * d;
      alpha *= (1.0 - smoothstep(0.45, 1.0, d) * 0.78);
    }

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    vec4 clipPos = projectionMatrix * mvPos;

    // Tiny velvet hover shimmer only (zero harsh scatter displacement!)
    if (uHoverActive > 0.01 && uReducedMotion < 0.5) {
      vec2 ndc = clipPos.xy / max(0.001, clipPos.w);
      float dist = distance(ndc, uMouse);
      float glow = smoothstep(0.26, 0.0, dist) * uHoverActive;
      p.z += glow * 0.028;
      mvPos = modelViewMatrix * vec4(p, 1.0);
      clipPos = projectionMatrix * mvPos;
      col = mix(col, vec3(0.92, 0.99, 0.45), glow * 0.28);
    }

    gl_Position = clipPos;
    float depthScale = clamp(4.6 / max(1.0, -mvPos.z), 0.85, 2.35);
    gl_PointSize = uPointSize * depthScale;
    vColor = col;
    vAlpha = alpha;
  }
`;

const FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    // Crisp micro-square grid pixels with clean anti-aliased edge
    vec2 uv = abs(gl_PointCoord - 0.5) * 2.0;
    float box = max(uv.x, uv.y);
    if (box > 1.0) discard;
    float core = 1.0 - smoothstep(0.55, 1.0, box);
    gl_FragColor = vec4(vColor, core * 0.95 * vAlpha);
  }
`;

function buildAmbientDust() {
  const count = 90;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 10;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 6.5;
    pos[i * 3 + 2] = -1.8 - Math.random() * 4.2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return geo;
}

function buildPortraitPointsFromImage(img, isLowPower) {
  const cols = isLowPower ? 128 : 208;
  const rows = isLowPower ? 128 : 208;

  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, cols, rows);
  const { data } = ctx.getImageData(0, 0, cols, rows);

  const positions = [];
  const colors = [];
  const seeds = [];
  const regions = [];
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
    const v = 1 - iy / (rows - 1); // 1 top -> 0 bottom
    const y = (v - 0.5) * 2.55;

    for (let ix = 0; ix < cols; ix++) {
      const u = ix / (cols - 1);
      const x = (u - 0.5) * 2.55;

      const idx = (iy * cols + ix) * 4;
      const lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;

      // Also detect human bust region (shoulders are darker charcoal in photo)
      const inShoulderBox = v < 0.36 && Math.abs(x) < 1.18;
      const minThreshold = inShoulderBox ? 0.032 : 0.055;
      if (lum < minThreshold) continue;

      // True 3D sculptural relief: smooth cylindrical head/shoulder wrap + facial luminance relief
      const headCurve = Math.max(0, 1 - Math.pow(x / 0.68, 2));
      const shoulderWrap = Math.max(0, 1 - Math.pow(x / 1.15, 2));
      const isFace = smoothstep(0.32, 0.45, v);
      const wrapZ = headCurve * 0.46 * isFace + shoulderWrap * 0.32 * (1 - isFace);

      // Subtle nose/cheek/lip protrusion from studio lighting luminance
      const reliefZ = Math.pow(lum, 0.9) * 0.32;
      const z = wrapZ + reliefZ - 0.18;

      // Region tagging for natural subtle animation (aligned to interviewer-bust.jpg)
      let region = 0;
      if (Math.abs(x) < 0.20 && v >= 0.35 && v <= 0.44) {
        region = v < 0.405 ? 1 : 2; // 1 = lower lip/chin jaw, 2 = upper lip
      } else if (v >= 0.53 && v <= 0.59 && (Math.abs(x - 0.16) < 0.095 || Math.abs(x + 0.16) < 0.095)) {
        region = 3; // eyes
      }

      // Color gradient: lavender -> crisp white on face, fading smoothly to lime across shoulders
      const lit = smoothstep(0.05, 0.92, lum);
      const shoulderLime = 1 - smoothstep(0.18, 0.34, v);
      const neckFade = 1 - smoothstep(0.28, 0.42, v);

      tmp.copy(cDeep).lerp(cLavender, Math.min(1, 0.35 + Math.pow(lit, 0.7) * 0.75));
      tmp.lerp(cWhite, Math.pow(lit, 1.8) * 0.88 * (1 - shoulderLime * 0.82));

      // Boost dark crew-neck shoulder silhouette luminance into glowing lime (#E1F534)
      if (neckFade > 0.02) {
        const boostedShoulder = Math.pow(lum, 0.46);
        const limeTarget = cLime.clone().multiplyScalar(0.58 + boostedShoulder * 0.75);
        tmp.lerp(limeTarget, shoulderLime * 0.90 + (neckFade - shoulderLime) * 0.38);
      }

      // Soft bottom vignette edge
      const bottomEdge = smoothstep(0.03, 0.16, v);
      tmp.multiplyScalar(0.45 + 0.55 * bottomEdge);

      positions.push(x, y, z);
      colors.push(tmp.r, tmp.g, tmp.b);
      seeds.push(Math.sin(ix * 12.9898 + iy * 78.233) * 0.5 + 0.5);
      regions.push(region);
      depths.push(lit);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
  geo.setAttribute('aRegion', new THREE.Float32BufferAttribute(regions, 1));
  geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(depths, 1));
  return geo;
}

export default function ParticleBust({
  className = '',
  mode = 'landing', // 'landing' | 'interview'
  state = 'ready', // 'ready' | 'listening' | 'thinking' | 'speaking'
  mouthOpenRef = null,
  scrollStateRef = null, // { zoomProgress, shiftX, dissolve } updated at 60fps without React re-renders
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
      (window.innerWidth < 768 || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4));

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return undefined;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isLowPower ? 1.5 : 2));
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
      opacity: 0.25,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);

    const uniforms = {
      uTime: { value: 0 },
      uPointSize: { value: isLowPower ? 3.2 : 2.9 },
      uMouthOpen: { value: 0 },
      uBlink: { value: 0 },
      uSpeakPulse: { value: 0 },
      uThinkWave: { value: 0 },
      uDissolve: { value: 0 },
      uHoverActive: { value: mode === 'interview' ? 0 : 1 },
      uMouse: { value: new THREE.Vector2(99, 99) },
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
    img.src = '/models/interviewer-bust.jpg';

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

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    el.addEventListener('pointerleave', onPointerLeave);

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
    let smoothThink = 0;
    let smoothZoom = 0;
    let smoothShiftX = 0;
    let smoothDissolve = 0;
    let smoothYaw = 0;
    let smoothPitch = 0;
    let nextBlinkAt = 2.8;

    const animate = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      uniforms.uTime.value += dt;
      const t = uniforms.uTime.value;

      // Natural blinking cycle
      if (!prefersReduced) {
        if (t > nextBlinkAt + 0.18) {
          nextBlinkAt = t + 3.2 + Math.random() * 2.8;
          uniforms.uBlink.value = 0;
        } else if (t >= nextBlinkAt) {
          const p = (t - nextBlinkAt) / 0.18;
          uniforms.uBlink.value = Math.sin(p * Math.PI);
        }
      }

      const cur = propsRef.current;
      const sState = scrollStateRef?.current || { zoomProgress: 0, shiftX: 0, dissolve: 0 };

      const targetMouth = mouthOpenRef ? mouthOpenRef.current || 0 : 0;
      smoothMouth += (targetMouth - smoothMouth) * Math.min(1, dt * 16);
      uniforms.uMouthOpen.value = smoothMouth;

      smoothSpeak += ((cur.state === 'speaking' ? 1 : 0) - smoothSpeak) * Math.min(1, dt * 6);
      smoothThink += ((cur.state === 'thinking' ? 1 : 0) - smoothThink) * Math.min(1, dt * 5);
      uniforms.uSpeakPulse.value = smoothSpeak;
      uniforms.uThinkWave.value = smoothThink;

      const damp = 1 - Math.pow(1 - 0.14, dt * 60);
      smoothZoom += (sState.zoomProgress - smoothZoom) * damp;
      smoothShiftX += (sState.shiftX - smoothShiftX) * damp;
      smoothDissolve += (sState.dissolve - smoothDissolve) * damp;
      uniforms.uDissolve.value = smoothDissolve;
      uniforms.uHoverActive.value = cur.mode === 'interview' ? 0 : 1 - smoothDissolve * 0.6;

      uniforms.uMouse.value.lerp(mouseTarget, Math.min(1, dt * 7));

      // Smooth camera zoom into face
      const camZ = 4.35 - smoothZoom * 1.95;
      const camY = 0.04 + smoothZoom * 0.24;
      camera.position.set(0, camY, camZ);
      uniforms.uPointSize.value = (isLowPower ? 3.2 : 2.9) + smoothZoom * 1.45;

      if (portraitPoints) {
        portraitPoints.position.x = smoothShiftX * (1.12 - smoothZoom * 0.22);
        portraitPoints.position.y = -0.02 + smoothZoom * 0.05;

        if (!prefersReduced) {
          if (cur.mode === 'interview') {
            const calmYaw = Math.sin(t * 0.32) * 0.045;
            const speakNod = cur.state === 'speaking' ? Math.sin(t * 2.4) * 0.018 : 0;
            smoothYaw += (calmYaw - smoothYaw) * Math.min(1, dt * 3);
            smoothPitch += (speakNod - smoothPitch) * Math.min(1, dt * 4);
          } else {
            const idleYaw = Math.sin(t * 0.28) * 0.14;
            const sideAngle = smoothShiftX * -0.18;
            const targetYaw = idleYaw + sideAngle + gazeTarget.x * 0.12;
            const targetPitch = -gazeTarget.y * 0.07;
            smoothYaw += (targetYaw - smoothYaw) * Math.min(1, dt * 3.5);
            smoothPitch += (targetPitch - smoothPitch) * Math.min(1, dt * 3.5);
          }
          portraitPoints.rotation.y = smoothYaw;
          portraitPoints.rotation.x = smoothPitch;
        }
      }

      if (!prefersReduced) {
        dust.rotation.y += dt * 0.012;
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerleave', onPointerLeave);
      if (portraitGeo) portraitGeo.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, [mode, mouthOpenRef, scrollStateRef]);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* Deep quiet studio halo behind portrait */}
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
