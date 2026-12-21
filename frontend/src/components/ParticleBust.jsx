import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Generates a high-resolution procedural 3D human bust (head, face features, neck, shoulders)
 * sampled on a regular lattice so points read as a crisp grid of tiny squares up close.
 * Zero external model fetches (instant load, zero CORS/license risk).
 */
function buildBustGeometry(isLowPower) {
  const headRows = isLowPower ? 66 : 96;
  const headCols = isLowPower ? 76 : 114;
  const torsoRows = isLowPower ? 30 : 44;
  const torsoCols = isLowPower ? 64 : 96;

  const positions = [];
  const colors = [];
  const seeds = [];
  const regions = []; // 0 = body/head, 1 = upper lip, 2 = lower lip/jaw, 3 = eye/brow

  const cLavender = new THREE.Color('#CBA6E8');
  const cWhite = new THREE.Color('#F7F3FF');
  const cLime = new THREE.Color('#E1F534');
  const cSoftGlow = new THREE.Color('#9B75C7');
  const tmpColor = new THREE.Color();

  const smoothstep = (edge0, edge1, x) => {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  // --- 1. Sculpted Head ---
  for (let i = 0; i <= headRows; i++) {
    const v = i / headRows; // 0 = bottom of chin/neck join, 1 = crown top
    const phi = v * Math.PI; // 0..pi
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);

    // Taper lower half into a believable jawline/chin
    const yBase = -Math.cos(phi) * 0.98 + 0.56;
    const jawTaper = smoothstep(0.0, 0.45, v);
    const baseRx = (0.52 + 0.14 * jawTaper) * Math.pow(sinP, 0.88);
    const baseRz = (0.58 + 0.16 * jawTaper) * Math.pow(sinP, 0.86);

    for (let j = 0; j < headCols; j++) {
      const u = j / headCols;
      const theta = (u - 0.5) * Math.PI * 2; // 0 faces +Z
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      let x = sinT * baseRx;
      let y = yBase;
      let z = cosT * baseRz;

      // Subtle cranium elongation back-top
      if (cosT < 0 && v > 0.42) {
        z -= Math.abs(cosT) * smoothstep(0.42, 0.85, v) * 0.14;
      }

      // Slightly flatten sides around temples
      const sideMask = Math.pow(Math.abs(sinT), 2.2) * smoothstep(0.35, 0.72, v);
      x *= 1 - sideMask * 0.08;

      // Front facial sculpt (theta near 0)
      const front = Math.max(0, cosT);
      let region = 0;

      if (front > 0.1) {
        // Forehead plane
        const browBand = Math.exp(-Math.pow((v - 0.62) / 0.06, 2)) * Math.exp(-Math.pow(theta / 0.72, 2));
        z += browBand * 0.055;

        // Eye sockets (recessed)
        const leftEye = Math.exp(-Math.pow((theta + 0.34) / 0.16, 2) - Math.pow((v - 0.54) / 0.055, 2));
        const rightEye = Math.exp(-Math.pow((theta - 0.34) / 0.16, 2) - Math.pow((v - 0.54) / 0.055, 2));
        z -= (leftEye + rightEye) * 0.115;
        if (leftEye + rightEye > 0.45) region = 3;

        // Subtle eyeball mound inside socket
        const lBall = Math.exp(-Math.pow((theta + 0.34) / 0.075, 2) - Math.pow((v - 0.54) / 0.03, 2));
        const rBall = Math.exp(-Math.pow((theta - 0.34) / 0.075, 2) - Math.pow((v - 0.54) / 0.03, 2));
        z += (lBall + rBall) * 0.045;

        // Cheekbones
        const lCheek = Math.exp(-Math.pow((theta + 0.52) / 0.24, 2) - Math.pow((v - 0.43) / 0.09, 2));
        const rCheek = Math.exp(-Math.pow((theta - 0.52) / 0.24, 2) - Math.pow((v - 0.43) / 0.09, 2));
        z += (lCheek + rCheek) * 0.075;
        x += (rCheek - lCheek) * 0.035;

        // Nose bridge + tip
        const bridge = Math.exp(-Math.pow(theta / 0.085, 2)) * smoothstep(0.38, 0.46, v) * (1 - smoothstep(0.55, 0.62, v));
        const tip = Math.exp(-Math.pow(theta / 0.09, 2) - Math.pow((v - 0.41) / 0.042, 2));
        const nostrilL = Math.exp(-Math.pow((theta + 0.105) / 0.05, 2) - Math.pow((v - 0.39) / 0.025, 2));
        const nostrilR = Math.exp(-Math.pow((theta - 0.105) / 0.05, 2) - Math.pow((v - 0.39) / 0.025, 2));
        z += bridge * 0.12 + tip * 0.165 + (nostrilL + nostrilR) * 0.04;

        // Upper & lower lips (tagged for speaking lip-sync!)
        const upperLip = Math.exp(-Math.pow(theta / 0.19, 2) - Math.pow((v - 0.31) / 0.024, 2));
        const lowerLip = Math.exp(-Math.pow(theta / 0.175, 2) - Math.pow((v - 0.268) / 0.025, 2));
        const mouthPart = Math.exp(-Math.pow(theta / 0.18, 2) - Math.pow((v - 0.289) / 0.011, 2));
        z += upperLip * 0.072 + lowerLip * 0.068 - mouthPart * 0.045;

        if (upperLip > 0.25) region = 1;
        else if (lowerLip > 0.25 || (Math.abs(theta) < 0.42 && v < 0.285 && v > 0.08)) region = 2;

        // Chin prominence
        const chin = Math.exp(-Math.pow(theta / 0.21, 2) - Math.pow((v - 0.165) / 0.065, 2));
        z += chin * 0.085;
        y -= chin * 0.025;
      }

      // Ears (subtle silhouette on sides)
      const earL = Math.exp(-Math.pow((theta + 1.56) / 0.14, 2) - Math.pow((v - 0.47) / 0.085, 2));
      const earR = Math.exp(-Math.pow((theta - 1.56) / 0.14, 2) - Math.pow((v - 0.47) / 0.085, 2));
      x += (earR - earL) * 0.085;

      // Skip sparse bottom pole cap directly inside neck
      if (v < 0.05) continue;

      // Face-lit lavender -> crisp white shading
      const frontHighlight = smoothstep(-0.2, 0.95, cosT) * smoothstep(0.12, 0.78, v);
      const topHighlight = smoothstep(0.5, 0.98, v) * 0.45;
      tmpColor.copy(cSoftGlow).lerp(cLavender, 0.58 + frontHighlight * 0.22);
      tmpColor.lerp(cWhite, Math.min(1, frontHighlight * 0.72 + topHighlight * 0.35));

      // Slightly dim eye sockets for crisp sculptural readability
      if (region === 3) tmpColor.multiplyScalar(0.52);

      positions.push(x, y, z);
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
      seeds.push(Math.sin(i * 12.9898 + j * 78.233) * 0.5 + 0.5);
      regions.push(region);
    }
  }

  // --- 2. Neck, Collarbone & Shoulders ---
  for (let i = 0; i <= torsoRows; i++) {
    const t = i / torsoRows; // 0 = top neck under jaw, 1 = bottom bust cutoff
    const y = -0.18 - t * 1.38;

    // Smooth anatomical flare from neck cylinder to wide shoulders
    const neckPhase = smoothstep(0.0, 0.38, t);
    const shoulderCurve = smoothstep(0.28, 0.85, t);
    const rx = 0.29 + neckPhase * 0.14 + Math.pow(shoulderCurve, 0.78) * 1.18;
    const rz = 0.30 + neckPhase * 0.12 + shoulderCurve * 0.42;

    // Subtle collarbone slope across front
    const dropFactor = shoulderCurve * 0.18;

    for (let j = 0; j < torsoCols; j++) {
      const u = j / torsoCols;
      const theta = (u - 0.5) * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      let x = sinT * rx;
      let z = cosT * rz;
      let yy = y - Math.pow(Math.abs(sinT), 1.6) * dropFactor * 0.85;

      // Slight clavicle ridge
      if (cosT > 0.2 && t > 0.38 && t < 0.65) {
        const ridge = Math.exp(-Math.pow((t - 0.51) / 0.05, 2)) * Math.sin(Math.abs(sinT) * Math.PI * 0.9);
        z += ridge * 0.055;
      }

      // Fade smoothly from lavender neck -> glowing lime shoulder ridge
      const limeBlend = smoothstep(0.32, 0.92, t);
      const rim = Math.pow(Math.abs(sinT), 1.8) * smoothstep(0.25, 0.75, t);
      tmpColor.copy(cLavender).lerp(cWhite, Math.max(0, cosT) * 0.35 * (1 - limeBlend));
      tmpColor.lerp(cLime, Math.min(1, limeBlend * 0.88 + rim * 0.32));

      // Fade bottom edge softly
      const edgeFade = 1 - smoothstep(0.88, 1.0, t) * 0.58;
      tmpColor.multiplyScalar(edgeFade);

      positions.push(x, yy, z);
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
      seeds.push(Math.sin((i + 120) * 19.31 + j * 43.17) * 0.5 + 0.5);
      regions.push(0);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
  geo.setAttribute('aRegion', new THREE.Float32BufferAttribute(regions, 1));
  return geo;
}

const VERTEX_SHADER = `
  attribute float aSeed;
  attribute float aRegion;
  uniform float uTime;
  uniform float uPointSize;
  uniform float uMouthOpen;
  uniform float uSpeakPulse;
  uniform float uThinkWave;
  uniform float uDissolve;
  uniform float uScatterStrength;
  uniform vec2 uMouse;
  uniform float uReducedMotion;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    vColor = color;
    float alpha = 1.0;

    // Gentle living breath
    if (uReducedMotion < 0.5) {
      float breath = sin(uTime * 1.4) * 0.018;
      if (p.y < 0.0) {
        p.y += breath * (1.0 - smoothstep(-1.4, -0.1, p.y) * 0.5);
      }
    }

    // Mouth & lower jaw articulation while AI interviewer speaks
    if (aRegion > 0.5 && aRegion < 1.5) {
      p.y += uMouthOpen * 0.032;
      p.z += uMouthOpen * 0.018;
    } else if (aRegion > 1.5 && aRegion < 2.5) {
      p.y -= uMouthOpen * 0.095;
      p.z += uMouthOpen * 0.012;
    }

    // Subtle harmonic pulse during speaking
    if (uSpeakPulse > 0.01 && uReducedMotion < 0.5) {
      float ring = sin(p.y * 5.0 - uTime * 8.0) * 0.018 * uSpeakPulse;
      p += normalize(p + vec3(0.0, 0.001, 0.0)) * ring;
      vColor = mix(vColor, vec3(0.95, 0.99, 0.62), uSpeakPulse * 0.14);
    }

    // Calm wave ripple while thinking
    if (uThinkWave > 0.01 && uReducedMotion < 0.5) {
      p.x += sin(p.y * 6.0 + uTime * 3.8) * 0.016 * uThinkWave;
      vColor = mix(vColor, vec3(0.84, 0.72, 0.98), uThinkWave * 0.22);
    }

    // Transition 3: Dissolve into falling / drifting particles
    if (uDissolve > 0.001 && uReducedMotion < 0.5) {
      float d = uDissolve;
      float spread = pow(d, 1.15);
      float driftX = (aSeed - 0.5) * 4.8 * spread;
      float driftY = -(aSeed * 2.2 + 0.4) * spread + sin(uTime * 2.0 + aSeed * 12.0) * 0.2 * spread;
      float driftZ = (fract(aSeed * 7.3) - 0.5) * 3.2 * spread;
      p += vec3(driftX, driftY, driftZ);
      alpha *= (1.0 - smoothstep(0.35, 1.0, d) * 0.65);
    }

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    vec4 clipPos = projectionMatrix * mvPos;

    // Mouse scatter (ONLY on landing/showcase, disabled in interview mode!)
    if (uScatterStrength > 0.001 && uReducedMotion < 0.5) {
      vec2 ndc = clipPos.xy / max(0.001, clipPos.w);
      float dist = distance(ndc, uMouse);
      float force = smoothstep(0.34, 0.0, dist) * uScatterStrength;
      if (force > 0.001) {
        vec2 dir = normalize(ndc - uMouse + vec2(0.0001));
        float jitter = (aSeed - 0.5) * 0.45;
        clipPos.xy += (dir * force * 0.24 + vec2(jitter, -jitter) * force * 0.14) * clipPos.w;
      }
    }

    gl_Position = clipPos;
    float depthScale = clamp(5.2 / max(1.2, -mvPos.z), 0.7, 2.3);
    gl_PointSize = uPointSize * depthScale;
    vAlpha = alpha;
  }
`;

const FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    // Crisp square pixels with slight soft rim so close-ups read as a pixel grid
    vec2 uv = abs(gl_PointCoord - 0.5) * 2.0;
    float box = max(uv.x, uv.y);
    if (box > 1.0) discard;
    float edge = 1.0 - smoothstep(0.68, 1.0, box);
    gl_FragColor = vec4(vColor, edge * 0.94 * vAlpha);
  }
`;

export default function ParticleBust({
  className = '',
  mode = 'landing', // 'landing' | 'interview'
  state = 'ready', // 'ready' | 'listening' | 'thinking' | 'speaking'
  mouthOpenRef = null,
  zoomProgress = 0, // 0 full bust -> 1 face close-up
  shiftX = 0, // -1 left, 0 center, +1 right
  dissolve = 0, // 0 solid -> 1 dissolved
  rotationOverride = null,
}) {
  const containerRef = useRef(null);
  const propsRef = useRef({ mode, state, zoomProgress, shiftX, dissolve, rotationOverride });
  propsRef.current = { mode, state, zoomProgress, shiftX, dissolve, rotationOverride };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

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
      return; // gracefully fall back to halo glow CSS if WebGL unavailable
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isLowPower ? 1.5 : 2));
    renderer.setSize(el.clientWidth || 1, el.clientHeight || 1);
    renderer.setClearColor(0x000000, 0);
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      34,
      (el.clientWidth || 1) / Math.max(1, el.clientHeight || 1),
      0.1,
      50,
    );
    camera.position.set(0, 0.25, 5.2);

    const geometry = buildBustGeometry(isLowPower);
    const uniforms = {
      uTime: { value: 0 },
      uPointSize: { value: isLowPower ? 2.5 : 2.35 },
      uMouthOpen: { value: 0 },
      uSpeakPulse: { value: 0 },
      uThinkWave: { value: 0 },
      uDissolve: { value: 0 },
      uScatterStrength: { value: mode === 'interview' ? 0 : 1 },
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

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    const mouseTarget = new THREE.Vector2(99, 99);
    const onPointerMove = (e) => {
      if (propsRef.current.mode === 'interview') return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      mouseTarget.set(x, y);
    };
    const onPointerLeave = () => mouseTarget.set(99, 99);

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
    let rotY = 0;

    const animate = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      uniforms.uTime.value += dt;

      const cur = propsRef.current;
      const targetMouth = mouthOpenRef ? mouthOpenRef.current || 0 : 0;
      smoothMouth += (targetMouth - smoothMouth) * Math.min(1, dt * 16);
      uniforms.uMouthOpen.value = smoothMouth;

      const speakTarget = cur.state === 'speaking' ? 1 : 0;
      const thinkTarget = cur.state === 'thinking' ? 1 : 0;
      smoothSpeak += (speakTarget - smoothSpeak) * Math.min(1, dt * 5);
      smoothThink += (thinkTarget - smoothThink) * Math.min(1, dt * 4);
      uniforms.uSpeakPulse.value = smoothSpeak;
      uniforms.uThinkWave.value = smoothThink;

      smoothZoom += (cur.zoomProgress - smoothZoom) * Math.min(1, dt * 5.5);
      smoothShiftX += (cur.shiftX - smoothShiftX) * Math.min(1, dt * 5.5);
      smoothDissolve += (cur.dissolve - smoothDissolve) * Math.min(1, dt * 7);
      uniforms.uDissolve.value = smoothDissolve;
      uniforms.uScatterStrength.value = cur.mode === 'interview' ? 0 : 1 - smoothDissolve * 0.5;

      // Smooth cursor tracking
      uniforms.uMouse.value.lerp(mouseTarget, Math.min(1, dt * 8));

      // Camera framing: full bust -> crisp face close-up
      const camZ = 5.2 - smoothZoom * 2.45;
      const camY = 0.2 + smoothZoom * 0.42;
      camera.position.set(0, camY, camZ);
      points.position.x = smoothShiftX * (1.28 - smoothZoom * 0.18);
      points.position.y = -0.05 + smoothZoom * 0.08;
      uniforms.uPointSize.value = (isLowPower ? 2.5 : 2.35) + smoothZoom * 1.15;

      // Rotation: slow gentle turn on landing; subtle calm presence in interview
      if (!prefersReduced) {
        if (cur.rotationOverride !== null) {
          rotY += (cur.rotationOverride - rotY) * Math.min(1, dt * 4);
        } else if (cur.mode === 'interview') {
          const targetYaw = Math.sin(uniforms.uTime.value * 0.35) * 0.08;
          const nod = cur.state === 'speaking' ? Math.sin(uniforms.uTime.value * 3.1) * 0.025 : 0;
          rotY += (targetYaw - rotY) * Math.min(1, dt * 3);
          points.rotation.x += (nod - points.rotation.x) * Math.min(1, dt * 6);
        } else {
          const idleYaw = Math.sin(uniforms.uTime.value * 0.28) * 0.34;
          const sideFace = smoothShiftX * -0.42;
          rotY += (idleYaw + sideFace - rotY) * Math.min(1, dt * 2.8);
          points.rotation.x *= 0.94;
        }
      }
      points.rotation.y = rotY;

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerleave', onPointerLeave);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, [mode, mouthOpenRef]);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* Soft radial lavender/lime halo behind the bust */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(203,166,232,0.22) 0%, rgba(203,166,232,0.06) 34%, transparent 62%), radial-gradient(circle at 50% 72%, rgba(225,245,52,0.14) 0%, transparent 45%)',
        }}
      />
      <div ref={containerRef} className="relative h-full w-full" />
    </div>
  );
}
