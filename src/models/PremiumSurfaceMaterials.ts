import * as THREE from 'three';

export interface ProceduralSurfaceTexturePair {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

let cachedForgedCarbonPair: ProceduralSurfaceTexturePair | null = null;
const cachedBrushedTitaniumMap = new Map<string, ProceduralSurfaceTexturePair>();
let cachedFlakeRoughnessTex: THREE.CanvasTexture | null = null;
let cachedSlottedRotorTex: THREE.CanvasTexture | null = null;
let cachedUnderglowPoolTex: THREE.CanvasTexture | null = null;

function markSharedTex<T extends THREE.Texture>(tex: T): T {
  tex.userData.__cachedSharedTex = true;
  return tex;
}

/**
 * Generates an authentic forged carbon-fiber surface set (albedo + linear roughness + bump)
 * with chopped multi-angle carbon shards and subtle graphite specular sheen.
 */
export function createForgedCarbonSurfaceTextures(): ProceduralSurfaceTexturePair {
  if (cachedForgedCarbonPair) {
    return cachedForgedCarbonPair;
  }

  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  roughCanvas.width = size;
  roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');

  if (cCtx && rCtx) {
    cCtx.fillStyle = '#0d1016';
    cCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#686868';
    rCtx.fillRect(0, 0, size, size);

    // Deterministic seeded PRNG so forged carbon weave stays sharp & reproducible
    let seed = 13379;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 420; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 10 + rand() * 20;
      const h = 4 + rand() * 9;
      const angle = rand() * Math.PI;
      const tone = Math.floor(18 + rand() * 34);
      const roughVal = Math.floor(54 + rand() * 64);

      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          if (
            x + ox < -32 ||
            x + ox > size + 32 ||
            y + oy < -32 ||
            y + oy > size + 32
          ) {
            continue;
          }
          cCtx.save();
          cCtx.translate(x + ox, y + oy);
          cCtx.rotate(angle);
          cCtx.fillStyle = `rgb(${tone}, ${tone + 3}, ${tone + 8})`;
          cCtx.fillRect(-w * 0.5, -h * 0.5, w, h);
          cCtx.restore();

          rCtx.save();
          rCtx.translate(x + ox, y + oy);
          rCtx.rotate(angle);
          rCtx.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
          rCtx.fillRect(-w * 0.5, -h * 0.5, w, h);
          rCtx.restore();
        }
      }
    }
  }

  const map = markSharedTex(new THREE.CanvasTexture(colorCanvas));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = 4;
  map.needsUpdate = true;

  const roughnessMap = markSharedTex(new THREE.CanvasTexture(roughCanvas));
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  roughnessMap.anisotropy = 4;
  roughnessMap.needsUpdate = true;

  const bumpMap = markSharedTex(new THREE.CanvasTexture(roughCanvas));
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  bumpMap.anisotropy = 4;
  bumpMap.needsUpdate = true;

  cachedForgedCarbonPair = { map, roughnessMap, bumpMap };
  return cachedForgedCarbonPair;
}

/**
 * Generates directional brushed aerospace titanium micro-grain textures
 * (ideal for TITAN AERO X-800 silver carapace & machined alloy accents).
 */
export function createBrushedTitaniumTextures(
  baseTintHex = '#DCE4EE',
): ProceduralSurfaceTexturePair {
  const cached = cachedBrushedTitaniumMap.get(baseTintHex);
  if (cached) {
    return cached;
  }

  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  roughCanvas.width = size;
  roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');

  if (cCtx && rCtx) {
    cCtx.fillStyle = baseTintHex;
    cCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#4c4c4c';
    rCtx.fillRect(0, 0, size, size);

    let seed = 42427;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 520; i += 1) {
      const y = rand() * size;
      const x = rand() * size;
      const len = 36 + rand() * 96;
      const light = rand() > 0.5;
      cCtx.fillStyle = light
        ? 'rgba(255, 255, 255, 0.09)'
        : 'rgba(20, 28, 42, 0.08)';
      cCtx.fillRect(x, y, len, 1 + rand() * 1.2);
      if (x + len > size) {
        cCtx.fillRect(x - size, y, len, 1.2);
      }

      const rv = light ? '#383838' : '#646464';
      rCtx.fillStyle = rv;
      rCtx.fillRect(x, y, len, 1.2);
    }
  }

  const map = markSharedTex(new THREE.CanvasTexture(colorCanvas));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = 4;
  map.needsUpdate = true;

  const roughnessMap = markSharedTex(new THREE.CanvasTexture(roughCanvas));
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);
  roughnessMap.anisotropy = 4;
  roughnessMap.needsUpdate = true;

  const bumpMap = markSharedTex(new THREE.CanvasTexture(roughCanvas));
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = 4;
  bumpMap.needsUpdate = true;

  const pair = { map, roughnessMap, bumpMap };
  cachedBrushedTitaniumMap.set(baseTintHex, pair);
  return pair;
}

/**
 * Subtle automotive metallic flake micro-bump map for high-gloss clearcoat paint
 * (prevents flat/plastic look under showroom & racing lights).
 */
export function createMetallicFlakeRoughnessMap(): THREE.CanvasTexture {
  if (cachedFlakeRoughnessTex) {
    return cachedFlakeRoughnessTex;
  }

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#363636';
    ctx.fillRect(0, 0, size, size);
    let seed = 88113;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 650; i += 1) {
      const v = Math.floor(42 + rand() * 36);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
    }
  }
  const tex = markSharedTex(new THREE.CanvasTexture(canvas));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cachedFlakeRoughnessTex = tex;
  return tex;
}

/**
 * Generates a radial cross-drilled & slotted metallic carbon-ceramic brake rotor texture.
 */
export function createSlottedBrakeRotorTexture(): THREE.CanvasTexture {
  if (cachedSlottedRotorTex) {
    return cachedSlottedRotorTex;
  }

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size * 0.5;
    const cy = size * 0.5;
    ctx.fillStyle = '#9aa6b8';
    ctx.fillRect(0, 0, size, size);

    // Subtle radial lathe brushing rings
    for (let r = 64; r < 124; r += 3) {
      ctx.strokeStyle = r % 6 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(25,30,40,0.18)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Slotted cooling vanes & drilled vents
    for (let i = 0; i < 18; i += 1) {
      const a = (i / 18) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.strokeStyle = 'rgba(18, 22, 30, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(74, -4);
      ctx.lineTo(114, 14);
      ctx.stroke();

      ctx.fillStyle = 'rgba(12, 16, 24, 0.8)';
      for (const dr of [78, 92, 106]) {
        ctx.beginPath();
        ctx.arc(dr, 0, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  const tex = markSharedTex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cachedSlottedRotorTex = tex;
  return tex;
}

/**
 * Soft radial elliptical ground-pool aura texture for refined underbody lighting
 * without sharp rectangular edges on glossy showroom or night highway floors.
 */
export function createUnderglowPoolTexture(): THREE.CanvasTexture {
  if (cachedUnderglowPoolTex) {
    return cachedUnderglowPoolTex;
  }

  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(1, 1.9);
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 62);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    grad.addColorStop(0.32, 'rgba(255, 255, 255, 0.54)');
    grad.addColorStop(0.68, 'rgba(255, 255, 255, 0.16)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = markSharedTex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedUnderglowPoolTex = tex;
  return tex;
}

