import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';

/**
 * High-fidelity 3D Particle Human Bust powered by the real scanned
 * LeePerrySmith.glb mesh sampled evenly with Three.js MeshSurfaceSampler,
 * paired with smooth sculpted shoulder particles fading into lime (#E1F534).
 *
 * Designed for calm, sculptural, human motion — gentle normal-weighted shimmer,
 * subtle cursor gaze-follow (NO aggressive particle scattering explosion),
 * natural breathing, blinking highlight, and lip-sync jaw articulation.
 */

const VERTEX_SHADER = `
  attribute float aSeed;
  attribute float aRegion; // 0 = head/body, 1 = lower jaw/lip, 2 = upper lip, 3 = eyes/brow
  attribute vec3 aNormal;

  uniform float uTime;
  uniform float uPointSize;
  uniform float uMouthOpen;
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

    // Gentle, calm breathing lift along shoulders/chest
    if (uReducedMotion < 0.5) {
      float breath = sin(uTime * 1.25) * 0.012;
      float chestMask = 1.0 - smoothstep(-1.35, -0.35, p.y);
      p.y += breath * chestMask;
      p.z += breath * 0.45 * chestMask;
    }

    // Subtle speaking jaw/lip articulation mapped to real facial region
    if (aRegion > 0.5 && aRegion < 1.5) {
      p.y -= uMouthOpen * 0.072;
      p.z += uMouthOpen * 0.014;
    } else if (aRegion > 1.5 && aRegion < 2.5) {
      p.y += uMouthOpen * 0.018;
      p.z += uMouthOpen * 0.008;
    }

    // Very subtle vocal shimmer across cheeks/jaw while AI speaks
    if (uSpeakPulse > 0.01 && uReducedMotion < 0.5) {
      float wave = sin(p.y * 5.2 - uTime * 7.5) * 0.008 * uSpeakPulse;
      p += aNormal * wave;
      col = mix(col, vec3(0.95, 0.99, 0.65), uSpeakPulse * 0.12 * smoothstep(-0.3, 0.5, p.y));
    }

    // Quiet contemplative lavender wave while thinking
    if (uThinkWave > 0.01 && uReducedMotion < 0.5) {
      float shimmer = sin(p.y * 4.0 + uTime * 3.0) * 0.5 + 0.5;
      col = mix(col, vec3(0.84, 0.72, 0.98), uThinkWave * 0.22 * shimmer);
    }

    // Smooth Transition 3 dissolve (controlled gentle drift, not chaotic explosion)
    if (uDissolve > 0.001 && uReducedMotion < 0.5) {
      float d = smoothstep(0.0, 1.0, uDissolve);
      float driftX = (aSeed - 0.5) * 2.4 * d;
      float driftY = -(aSeed * 1.15 + 0.2) * d + sin(uTime * 1.5 + aSeed * 10.0) * 0.12 * d;
      float driftZ = (fract(aSeed * 13.7) - 0.5) * 1.4 * d;
      p += vec3(driftX, driftY, driftZ);
      alpha *= (1.0 - smoothstep(0.45, 1.0, d) * 0.72);
    }

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    vec4 clipPos = projectionMatrix * mvPos;

    // Very subtle velvet hover ripple (replaces heavy scatter!)
    if (uHoverActive > 0.01 && uReducedMotion < 0.5) {
      vec2 ndc = clipPos.xy / max(0.001, clipPos.w);
      float dist = distance(ndc, uMouse);
      float ripple = smoothstep(0.28, 0.0, dist) * uHoverActive;
      // Gently brighten & breathe outward by a tiny 0.025 unit — stays human & calm!
      vec3 microShift = aNormal * (ripple * 0.022);
      mvPos = modelViewMatrix * vec4(p + microShift, 1.0);
      clipPos = projectionMatrix * mvPos;
      col = mix(col, vec3(0.92, 0.98, 0.42), ripple * 0.35);
    }

    gl_Position = clipPos;
    float depthScale = clamp(4.8 / max(1.1, -mvPos.z), 0.78, 2.25);
    gl_PointSize = uPointSize * depthScale;
    vColor = col;
    vAlpha = alpha;
  }
`;

const FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    // Softly anti-aliased micro-square pixels
    vec2 uv = abs(gl_PointCoord - 0.5) * 2.0;
    float box = max(uv.x, uv.y);
    if (box > 1.0) discard;
    float core = 1.0 - smoothstep(0.45, 1.0, box);
    gl_FragColor = vec4(vColor, core * 0.88 * vAlpha);
  }
`;

function buildAmbientDustGeometry() {
  const count = 130;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 11;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 7;
    pos[i * 3 + 2] = -2.2 - Math.random() * 5.0;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return g;
}

function appendShoulderPoints(positions, colors, normals, seeds, regions, count) {
  const cLavender = new THREE.Color('#CBA6E8');
  const cLime = new THREE.Color('#E1F534');
  const cWhite = new THREE.Color('#F5F1FF');
  const tmp = new THREE.Color();

  const smoothstep = (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  const rows = Math.round(Math.sqrt(count * 0.55));
  const cols = Math.round(count / Math.max(1, rows));

  for (let i = 0; i < rows; i++) {
    const t = i / Math.max(1, rows - 1); // 0 = neck base, 1 = bottom bust edge
    const y = -0.68 - t * 0.92;
    const flare = smoothstep(0.0, 0.8, t);
    const rx = 0.36 + Math.pow(flare, 0.68) * 1.18;
    const rz = 0.34 + flare * 0.34;

    for (let j = 0; j < cols; j++) {
      const u = j / cols;
      const theta = (u - 0.5) * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const x = sinT * rx;
      const z = cosT * rz - 0.08;
      const yy = y - Math.pow(Math.abs(sinT), 1.55) * flare * 0.14;

      // Subtle clavicle ridge
      const front = Math.max(0, cosT);
      const nX = sinT;
      const nY = 0.25 * (1 - t);
      const nZ = cosT;

      // Color ramp: lavender collar -> bright lime shoulder rim, fading out gracefully at bottom
      const rim = Math.pow(Math.abs(sinT), 1.6) * smoothstep(0.2, 0.85, t);
      const limeAmt = smoothstep(0.18, 0.88, t);
      tmp.copy(cLavender).lerp(cWhite, front * 0.28 * (1 - limeAmt));
      tmp.lerp(cLime, Math.min(1, limeAmt * 0.88 + rim * 0.35));

      const bottomFade = 1 - smoothstep(0.76, 1.0, t) * 0.78;
      const backFade = 0.58 + front * 0.42;
      tmp.multiplyScalar(bottomFade * backFade);

      positions.push(x, yy, z);
      colors.push(tmp.r, tmp.g, tmp.b);
      normals.push(nX, nY, nZ);
      seeds.push(Math.sin((i + 77) * 17.1 + j * 31.7) * 0.5 + 0.5);
      regions.push(0);
    }
  }
}

export default function ParticleBust({
  className = '',
  mode = 'landing', // 'landing' | 'interview'
  state = 'ready', // 'ready' | 'listening' | 'thinking' | 'speaking'
  mouthOpenRef = null,
  zoomProgress = 0,
  shiftX = 0,
  dissolve = 0,
}) {
  const containerRef = useRef(null);
  const propsRef = useRef({ mode, state, zoomProgress, shiftX, dissolve });
  propsRef.current = { mode, state, zoomProgress, shiftX, dissolve };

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
    camera.position.set(0, 0.12, 4.9);

    // Subtle atmospheric ambient dust motes
    const dustGeo = buildAmbientDustGeometry();
    const dustMat = new THREE.PointsMaterial({
      color: 0xcba6e8,
      size: 0.025,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);

    const uniforms = {
      uTime: { value: 0 },
      uPointSize: { value: isLowPower ? 2.45 : 2.15 },
      uMouthOpen: { value: 0 },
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

    let headPoints = null;
    let headGeo = null;
    let disposed = false;

    // Load real scanned human head mesh (LeePerrySmith.glb) and sample cleanly
    const loader = new GLTFLoader();
    loader.load(
      '/models/LeePerrySmith.glb',
      (gltf) => {
        if (disposed) return;
        let mesh = null;
        gltf.scene.traverse((child) => {
          if (!mesh && child.isMesh) mesh = child;
        });
        if (!mesh) return;

        // Normalize head size & center nicely so face looks straight at camera
        mesh.geometry.computeBoundingBox();
        const box = mesh.geometry.boundingBox;
        const center = new THREE.Vector3();
        const size = new THREE.Vector3();
        box.getCenter(center);
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z);
        const normScale = 1.95 / maxDim;

        const clonedGeo = mesh.geometry.clone();
        clonedGeo.translate(-center.x, -center.y, -center.z);
        clonedGeo.scale(normScale, normScale, normScale);
        clonedGeo.translate(0, 0.28, 0);
        clonedGeo.computeVertexNormals();

        const tempMesh = new THREE.Mesh(clonedGeo);
        const sampler = new MeshSurfaceSampler(tempMesh).build();

        const headCount = isLowPower ? 10500 : 25000;
        const shoulderCount = isLowPower ? 1800 : 4200;

        const positions = [];
        const colors = [];
        const normals = [];
        const seeds = [];
        const regions = [];

        const samplePos = new THREE.Vector3();
        const sampleNorm = new THREE.Vector3();
        const cLavender = new THREE.Color('#CBA6E8');
        const cWhite = new THREE.Color('#F8F5FF');
        const cDeep = new THREE.Color('#6F5296');
        const cLime = new THREE.Color('#E1F534');
        const tmpColor = new THREE.Color();

        const smoothstep = (e0, e1, x) => {
          const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
          return t * t * (3 - 2 * t);
        };

        for (let i = 0; i < headCount; i++) {
          sampler.sample(samplePos, sampleNorm);
          const { x, y, z } = samplePos;

          // Rim & frontal sculptural studio lighting directly baked into particle luminance
          const frontLit = Math.max(0, sampleNorm.z * 0.78 + sampleNorm.y * 0.24 + sampleNorm.x * 0.14);
          const rimLit = Math.pow(1 - Math.abs(sampleNorm.z), 2.4) * 0.65;
          const topGlow = smoothstep(0.4, 1.15, y) * 0.28;

          tmpColor.copy(cDeep).lerp(cLavender, Math.min(1, 0.42 + frontLit * 0.55));
          tmpColor.lerp(cWhite, Math.min(1, Math.pow(frontLit, 1.8) * 0.72 + topGlow));

          // Soft lime fade where neck meets shoulders
          const neckLime = smoothstep(-0.22, -0.78, y);
          tmpColor.lerp(cLime, neckLime * 0.58 + rimLit * neckLime * 0.4);

          // Slightly accentuate brow/eye silhouette depth
          let region = 0;
          if (z > 0.26 && Math.abs(x) < 0.24) {
            if (y > -0.24 && y < -0.05) region = 1; // lower lip / chin jaw articulation
            else if (y >= -0.05 && y < 0.04) region = 2; // upper lip
          }
          // Subtle rim brightness
          tmpColor.multiplyScalar(0.72 + Math.min(0.65, rimLit * 0.55 + frontLit * 0.35));

          positions.push(x, y, z);
          colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
          normals.push(sampleNorm.x, sampleNorm.y, sampleNorm.z);
          seeds.push(Math.random());
          regions.push(region);
        }

        // Smooth contoured shoulders below neck
        appendShoulderPoints(positions, colors, normals, seeds, regions, shoulderCount);

        headGeo = new THREE.BufferGeometry();
        headGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        headGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        headGeo.setAttribute('aNormal', new THREE.Float32BufferAttribute(normals, 3));
        headGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
        headGeo.setAttribute('aRegion', new THREE.Float32BufferAttribute(regions, 1));

        clonedGeo.dispose();

        headPoints = new THREE.Points(headGeo, material);
        scene.add(headPoints);
      },
      undefined,
      () => {
        // Model failed gracefully — halo glow stays rendered
      },
    );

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

    const animate = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      uniforms.uTime.value += dt;

      const cur = propsRef.current;
      const targetMouth = mouthOpenRef ? mouthOpenRef.current || 0 : 0;
      smoothMouth += (targetMouth - smoothMouth) * Math.min(1, dt * 15);
      uniforms.uMouthOpen.value = smoothMouth;

      smoothSpeak += ((cur.state === 'speaking' ? 1 : 0) - smoothSpeak) * Math.min(1, dt * 5);
      smoothThink += ((cur.state === 'thinking' ? 1 : 0) - smoothThink) * Math.min(1, dt * 4);
      uniforms.uSpeakPulse.value = smoothSpeak;
      uniforms.uThinkWave.value = smoothThink;

      const easeRate = Math.min(1, dt * 4.5);
      smoothZoom += (cur.zoomProgress - smoothZoom) * easeRate;
      smoothShiftX += (cur.shiftX - smoothShiftX) * easeRate;
      smoothDissolve += (cur.dissolve - smoothDissolve) * Math.min(1, dt * 5.2);
      uniforms.uDissolve.value = smoothDissolve;
      uniforms.uHoverActive.value = cur.mode === 'interview' ? 0 : 1 - smoothDissolve * 0.6;

      uniforms.uMouse.value.lerp(mouseTarget, Math.min(1, dt * 6));

      // Camera & framing
      const camZ = 4.9 - smoothZoom * 2.15;
      const camY = 0.08 + smoothZoom * 0.28;
      camera.position.set(0, camY, camZ);
      uniforms.uPointSize.value = (isLowPower ? 2.45 : 2.15) + smoothZoom * 1.15;

      if (headPoints) {
        headPoints.position.x = smoothShiftX * (1.26 - smoothZoom * 0.22);
        headPoints.position.y = -0.02 + smoothZoom * 0.04;

        if (!prefersReduced) {
          if (cur.mode === 'interview') {
            // Calm, human presence: soft micro-breath sway + gentle nod while speaking
            const calmYaw = Math.sin(uniforms.uTime.value * 0.3) * 0.06;
            const speakNod = cur.state === 'speaking' ? Math.sin(uniforms.uTime.value * 2.6) * 0.02 : 0;
            smoothYaw += (calmYaw - smoothYaw) * Math.min(1, dt * 2.5);
            smoothPitch += (speakNod - smoothPitch) * Math.min(1, dt * 4);
          } else {
            // Subtle sculptural turn + quiet cursor gaze-follow
            const idleYaw = Math.sin(uniforms.uTime.value * 0.22) * 0.22;
            const sideAngle = smoothShiftX * -0.38;
            const targetYaw = idleYaw + sideAngle + gazeTarget.x * 0.14;
            const targetPitch = -gazeTarget.y * 0.08;
            smoothYaw += (targetYaw - smoothYaw) * Math.min(1, dt * 2.6);
            smoothPitch += (targetPitch - smoothPitch) * Math.min(1, dt * 2.6);
          }
          headPoints.rotation.y = smoothYaw;
          headPoints.rotation.x = smoothPitch;
        }
      }

      if (!prefersReduced) {
        dust.rotation.y += dt * 0.015;
        dust.position.y = Math.sin(uniforms.uTime.value * 0.25) * 0.14;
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
      if (headGeo) headGeo.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, [mode, mouthOpenRef]);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* Rich atmospheric studio backdrop: layered lavender aurora + lime horizon glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 52% 46% at 50% 40%, rgba(203,166,232,0.20) 0%, rgba(124,88,168,0.08) 42%, transparent 72%), radial-gradient(ellipse 58% 36% at 50% 78%, rgba(225,245,52,0.12) 0%, transparent 62%), radial-gradient(circle at 50% 50%, rgba(15,13,22,0.0) 40%, rgba(0,0,0,0.85) 100%)',
        }}
      />
      <div ref={containerRef} className="relative h-full w-full" />
    </div>
  );
}
