import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type {
  EnvironmentId,
  ResolvedGraphicsTier,
  TimeOfDay,
  WeatherMode,
} from '../types/game';

const _bakeMat4 = new THREE.Matrix4();
const _bakePos = new THREE.Vector3();
const _bakeQuat = new THREE.Quaternion();
const _bakeEuler = new THREE.Euler();
const _bakeScale = new THREE.Vector3(1, 1, 1);

function bakeGeoTransform(
  template: THREE.BufferGeometry,
  px = 0,
  py = 0,
  pz = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): THREE.BufferGeometry {
  const g = template.clone();
  _bakePos.set(px, py, pz);
  _bakeEuler.set(rx, ry, rz);
  _bakeQuat.setFromEuler(_bakeEuler);
  _bakeScale.set(sx, sy, sz);
  _bakeMat4.compose(_bakePos, _bakeQuat, _bakeScale);
  g.applyMatrix4(_bakeMat4);
  return g;
}

function mergeBucketGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (geos.length === 1) return geos[0];
  let hasIndexed = false;
  let hasNonIndexed = false;
  for (let i = 0; i < geos.length; i += 1) {
    if (geos[i].index) hasIndexed = true;
    else hasNonIndexed = true;
  }
  const list =
    hasIndexed && hasNonIndexed
      ? geos.map((g) => (g.index ? g.toNonIndexed() : g))
      : geos;
  const merged = mergeGeometries(list, false);
  for (let i = 0; i < geos.length; i += 1) {
    geos[i].dispose();
  }
  if (list !== geos) {
    for (let i = 0; i < list.length; i += 1) {
      if (geos.indexOf(list[i]) === -1) list[i].dispose();
    }
  }
  return merged;
}

interface AtmospherePalette {
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  keyColor: number;
  keyIntensity: number;
  keyPosition: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  lampEmissive: number;
  windowEmissiveIntensity: number;
  waterColor: number;
}

const TIME_PALETTES: Record<TimeOfDay, AtmospherePalette> = {
  morning: {
    skyTop: 0x2563eb,
    skyHorizon: 0xfde68a,
    fogColor: 0xb8d4eb,
    fogDensity: 0.0023,
    keyColor: 0xffe8c2,
    keyIntensity: 2.55,
    keyPosition: [88, 42, -92],
    hemiSky: 0xdbeafe,
    hemiGround: 0x3f4756,
    hemiIntensity: 1.24,
    lampEmissive: 0.65,
    windowEmissiveIntensity: 0.25,
    waterColor: 0x165e83,
  },
  afternoon: {
    skyTop: 0x1d4ed8,
    skyHorizon: 0x93c5fd,
    fogColor: 0x7cb1e8,
    fogDensity: 0.002,
    keyColor: 0xfff6e6,
    keyIntensity: 2.85,
    keyPosition: [75, 82, -95],
    hemiSky: 0xbad9ff,
    hemiGround: 0x3b4454,
    hemiIntensity: 1.32,
    lampEmissive: 0.35,
    windowEmissiveIntensity: 0.16,
    waterColor: 0x124e78,
  },
  sunset: {
    skyTop: 0x121938,
    skyHorizon: 0xe67e51,
    fogColor: 0x4b2f3f,
    fogDensity: 0.0029,
    keyColor: 0xffab76,
    keyIntensity: 2.3,
    keyPosition: [-75, 34, -100],
    hemiSky: 0x7c86b8,
    hemiGround: 0x241822,
    hemiIntensity: 1.0,
    lampEmissive: 2.5,
    windowEmissiveIntensity: 0.95,
    waterColor: 0x131d36,
  },
  night: {
    skyTop: 0x04070f,
    skyHorizon: 0x0f1a30,
    fogColor: 0x09101f,
    fogDensity: 0.0033,
    keyColor: 0x9ec5ff,
    keyIntensity: 1.48,
    keyPosition: [42, 62, -80],
    hemiSky: 0x334d7a,
    hemiGround: 0x0c0e14,
    hemiIntensity: 0.8,
    lampEmissive: 3.85,
    windowEmissiveIntensity: 1.55,
    waterColor: 0x060c18,
  },
};

const SEGMENT_LENGTH = 90;
const SEGMENT_COUNT = 8;
const TOTAL_SPAN = SEGMENT_LENGTH * SEGMENT_COUNT;
const RAIN_COUNT = 680;

export class CityEnvironment {
  public readonly highwayGroup = new THREE.Group();
  public readonly showroomGroup = new THREE.Group();

  private roadTextureDry: THREE.CanvasTexture;
  private roadTextureDesert: THREE.CanvasTexture;
  private roadTextureFuturistic: THREE.CanvasTexture;
  private gantrySignTexture: THREE.CanvasTexture;
  private facadeTextureA: THREE.CanvasTexture;
  private facadeTextureB: THREE.CanvasTexture;
  private facadeTextureNeon: THREE.CanvasTexture;
  private turntableTexture: THREE.CanvasTexture;
  private skyDomeMaterial: THREE.ShaderMaterial;

  // Materials modified dynamically by environment/weather
  private roadMat!: THREE.MeshStandardMaterial;
  private barrierMat!: THREE.MeshStandardMaterial;
  private railMat!: THREE.MeshStandardMaterial;
  private redMarkerMat!: THREE.MeshStandardMaterial;
  private lampMaterials: THREE.MeshStandardMaterial[] = [];
  private windowMaterials: THREE.MeshStandardMaterial[] = [];
  private neonWindowMat!: THREE.MeshStandardMaterial;
  private neonAccentMat!: THREE.MeshStandardMaterial;
  private waterMaterial: THREE.MeshStandardMaterial;
  private landGroundMaterial: THREE.MeshStandardMaterial;

  private waterPlane: THREE.Mesh;
  private landGroundPlane: THREE.Mesh;
  private suspensionBridgeGroup!: THREE.Group;

  // Scrolling groups per segment
  private roadSegments: THREE.Group[] = [];
  private standardGantries: THREE.Group[] = [];
  private futuristicPortals: THREE.Group[] = [];

  // Environment-specific scrolling scenery cluster pools (8 segments each)
  private urbanClusters: THREE.Group[] = [];
  private neonClusters: THREE.Group[] = [];
  private mountainClusters: THREE.Group[] = [];
  private desertClusters: THREE.Group[] = [];
  private coastalClusters: THREE.Group[] = [];
  private futuristicClusters: THREE.Group[] = [];
  private activeClusters: THREE.Group[] = [];
  private secondaryDetailMeshes: THREE.Object3D[] = [];
  private detailLevel: ResolvedGraphicsTier = 'high';

  // 3D Rain streak particle system (zero-GC pre-allocated Float32Array)
  private rainLines!: THREE.LineSegments;
  private rainPositions!: Float32Array;
  private rainVelocities!: Float32Array;
  private rainActive = false;

  // Showroom turntable elements
  public readonly turntableGroup = new THREE.Group();
  private showroomAccentRingMat: THREE.MeshStandardMaterial;
  private showroomSecondaryRingMat: THREE.MeshStandardMaterial;
  private showroomPillarStripMat: THREE.MeshStandardMaterial;

  private activeEnvironment: EnvironmentId = 'metropolitan';
  private activeTimeOfDay: TimeOfDay = 'sunset';
  private activeWeather: WeatherMode = 'clear';
  private scrollOffset = 0;

  constructor(maxAnisotropy: number) {
    this.highwayGroup.name = 'ApexExpresswayWorld';
    this.showroomGroup.name = 'SuperbikePaddockPavilion';

    this.roadTextureDry = this.createAsphaltTexture(maxAnisotropy, 'standard');
    this.roadTextureDesert = this.createAsphaltTexture(maxAnisotropy, 'desert');
    this.roadTextureFuturistic = this.createAsphaltTexture(maxAnisotropy, 'futuristic');
    this.gantrySignTexture = this.createGantrySignTexture(maxAnisotropy);
    this.facadeTextureA = this.createBuildingFacadeTexture(0x88b4e6, 0xffcc88, maxAnisotropy);
    this.facadeTextureB = this.createBuildingFacadeTexture(0x6c9bd2, 0xe8a87c, maxAnisotropy);
    this.facadeTextureNeon = this.createBuildingFacadeTexture(0x06b6d4, 0xf43f5e, maxAnisotropy);
    this.turntableTexture = this.createTurntableFloorTexture(maxAnisotropy);

    this.skyDomeMaterial = this.createSkyDomeMaterial();
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(680, 32, 20),
      this.skyDomeMaterial,
    );
    skyDome.name = 'AtmosphericSkyDome';
    this.highwayGroup.add(skyDome);

    // Coastal bay water surface (shown in metropolitan, coastal, neon-night, rainy-urban, futuristic)
    this.waterMaterial = new THREE.MeshStandardMaterial({
      color: 0x0c1426,
      roughness: 0.16,
      metalness: 0.72,
    });
    this.waterPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1600, 1600),
      this.waterMaterial,
    );
    this.waterPlane.rotation.x = -Math.PI / 2;
    this.waterPlane.position.set(0, -6.5, -240);
    this.highwayGroup.add(this.waterPlane);

    // Natural terrain floor (shown in mountain & desert environments)
    this.landGroundMaterial = new THREE.MeshStandardMaterial({
      color: 0x2f3e2e,
      roughness: 0.92,
      metalness: 0.04,
    });
    this.landGroundPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1600, 1600),
      this.landGroundMaterial,
    );
    this.landGroundPlane.rotation.x = -Math.PI / 2;
    this.landGroundPlane.position.set(0, -1.6, -240);
    this.landGroundPlane.visible = false;
    this.highwayGroup.add(this.landGroundPlane);

    this.buildHighwaySegments();
    this.buildUrbanSkylineClusters();
    this.buildNeonCityClusters();
    this.buildMountainClusters();
    this.buildDesertClusters();
    this.buildCoastalClusters();
    this.buildFuturisticClusters();
    this.buildHorizonSuspensionBridge();
    this.buildRainSystem();

    this.showroomAccentRingMat = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      emissive: 0xe11d48,
      emissiveIntensity: 2.1,
      roughness: 0.2,
      metalness: 0.55,
    });
    this.showroomSecondaryRingMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.5,
      roughness: 0.22,
      metalness: 0.55,
    });
    this.showroomPillarStripMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.45,
      roughness: 0.2,
      metalness: 0.4,
    });
    this.buildShowroomPavilion();
    this.showroomGroup.visible = false;

    this.setEnvironmentVisibility('metropolitan');
  }

  private createSkyDomeMaterial(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x0b1224) },
        uHorizonColor: { value: new THREE.Color(0x2a1f36) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          float t = smoothstep(-0.08, 0.58, h);
          vec3 col = mix(uHorizonColor, uTopColor, t);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }

  private createAsphaltTexture(
    maxAnisotropy: number,
    variant: 'standard' | 'desert' | 'futuristic',
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d')!;

    if (variant === 'desert') {
      ctx.fillStyle = '#2a2420';
    } else if (variant === 'futuristic') {
      ctx.fillStyle = '#111622';
    } else {
      ctx.fillStyle = '#181c24';
    }
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle aggregate micro-grain
    for (let i = 0; i < 6000; i += 1) {
      const x = Math.random() * canvas.width;
      const y = Math.random() * canvas.height;
      const shade = variant === 'desert'
        ? 38 + Math.floor(Math.random() * 20)
        : 20 + Math.floor(Math.random() * 18);
      if (variant === 'desert') {
        ctx.fillStyle = `rgb(${shade + 10},${shade + 2},${shade - 6})`;
      } else {
        ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 6})`;
      }
      ctx.fillRect(x, y, 2, 2);
    }

    // Subtle darkened tire-track channels in each of the 4 lanes
    const laneCenters = [88, 198, 314, 424];
    laneCenters.forEach((cx) => {
      const grad = ctx.createLinearGradient(cx - 32, 0, cx + 32, 0);
      grad.addColorStop(0, 'rgba(8,10,14,0)');
      grad.addColorStop(0.5, 'rgba(8,10,14,0.34)');
      grad.addColorStop(1, 'rgba(8,10,14,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - 34, 0, 68, canvas.height);
    });

    if (variant === 'desert') {
      // Sun-bleached sandy dust along road edges
      const leftSand = ctx.createLinearGradient(0, 0, 52, 0);
      leftSand.addColorStop(0, 'rgba(194, 134, 82, 0.55)');
      leftSand.addColorStop(1, 'rgba(194, 134, 82, 0)');
      ctx.fillStyle = leftSand;
      ctx.fillRect(0, 0, 52, canvas.height);

      const rightSand = ctx.createLinearGradient(canvas.width - 52, 0, canvas.width, 0);
      rightSand.addColorStop(0, 'rgba(194, 134, 82, 0)');
      rightSand.addColorStop(1, 'rgba(194, 134, 82, 0.55)');
      ctx.fillStyle = rightSand;
      ctx.fillRect(canvas.width - 52, 0, 52, canvas.height);
    }

    if (variant === 'futuristic') {
      // Glowing cybernetic lane edges & subtle tech grid markers
      ctx.fillStyle = 'rgba(6, 182, 212, 0.92)';
      ctx.fillRect(24, 0, 8, canvas.height);
      ctx.fillRect(canvas.width - 32, 0, 8, canvas.height);

      ctx.fillStyle = 'rgba(225, 29, 72, 0.9)';
      ctx.fillRect(canvas.width / 2 - 6, 0, 4, canvas.height);
      ctx.fillRect(canvas.width / 2 + 2, 0, 4, canvas.height);

      ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
      const dashPositions = [142, canvas.width - 146];
      for (let y = 24; y < canvas.height; y += 96) {
        dashPositions.forEach((dx) => {
          ctx.fillRect(dx, y, 5, 52);
        });
      }
      // Faint transverse racing timing lines
      ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
      for (let y = 0; y < canvas.height; y += 256) {
        ctx.fillRect(34, y, canvas.width - 68, 3);
      }
    } else {
      // Crisp outer shoulder lines
      ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
      ctx.fillRect(26, 0, 7, canvas.height);
      ctx.fillRect(canvas.width - 33, 0, 7, canvas.height);

      // Double amber center median line
      ctx.fillStyle = 'rgba(245, 158, 11, 0.88)';
      ctx.fillRect(canvas.width / 2 - 7, 0, 5, canvas.height);
      ctx.fillRect(canvas.width / 2 + 2, 0, 5, canvas.height);

      // Dashed lane dividers
      ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
      const dashPositions = [142, canvas.width - 146];
      for (let y = 24; y < canvas.height; y += 128) {
        dashPositions.forEach((dx) => {
          ctx.fillRect(dx, y, 5, 58);
        });
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 3);
    texture.anisotropy = maxAnisotropy;
    return texture;
  }

  private createGantrySignTexture(maxAnisotropy: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#10343a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#d8e6f2';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(24, 22, 58, 52);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A1', 53, 49);

    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('APEX EXPRESSWAY', 102, 40);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 17px sans-serif';
    ctx.fillText('SUPERBIKE CORRIDOR  ·  OPEN SPEED', 102, 68);

    ctx.fillStyle = '#e2e8f0';
    [438, 474].forEach((ax) => {
      ctx.beginPath();
      ctx.moveTo(ax, 66);
      ctx.lineTo(ax - 10, 48);
      ctx.lineTo(ax - 4, 48);
      ctx.lineTo(ax - 4, 28);
      ctx.lineTo(ax + 4, 28);
      ctx.lineTo(ax + 4, 48);
      ctx.lineTo(ax + 10, 48);
      ctx.closePath();
      ctx.fill();
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  }

  private createBuildingFacadeTexture(
    coolHex: number,
    warmHex: number,
    maxAnisotropy: number,
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#0d121d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cool = `#${coolHex.toString(16).padStart(6, '0')}`;
    const warm = `#${warmHex.toString(16).padStart(6, '0')}`;

    const cols = 8;
    const rows = 24;
    const cellW = canvas.width / cols;
    const cellH = canvas.height / rows;

    for (let r = 0; r < rows; r += 1) {
      const floorLitBias = Math.random() > 0.28 ? 0.52 : 0.14;
      for (let c = 0; c < cols; c += 1) {
        const lit = Math.random() < floorLitBias;
        if (lit) {
          ctx.fillStyle = Math.random() > 0.42 ? warm : cool;
          ctx.globalAlpha = 0.45 + Math.random() * 0.5;
        } else {
          ctx.fillStyle = '#182132';
          ctx.globalAlpha = 0.85;
        }
        ctx.fillRect(c * cellW + 4, r * cellH + 4, cellW - 8, cellH - 8);
      }
    }
    ctx.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAnisotropy;
    return tex;
  }

  private createTurntableFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d')!;

    const cx = 512;
    const cy = 512;

    const radGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 512);
    radGrad.addColorStop(0, '#222733');
    radGrad.addColorStop(0.65, '#161a24');
    radGrad.addColorStop(1, '#0d1017');
    ctx.fillStyle = radGrad;
    ctx.fillRect(0, 0, 1024, 1024);

    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    [160, 290, 415, 478].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    for (let deg = 0; deg < 360; deg += 5) {
      const rad = (deg * Math.PI) / 180;
      const isMajor = deg % 30 === 0;
      const inner = isMajor ? 430 : 452;
      const outer = 472;
      ctx.strokeStyle = isMajor
        ? 'rgba(255,255,255,0.28)'
        : 'rgba(255,255,255,0.1)';
      ctx.lineWidth = isMajor ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(rad) * inner, cy + Math.sin(rad) * inner);
      ctx.lineTo(cx + Math.cos(rad) * outer, cy + Math.sin(rad) * outer);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 210, cy);
    ctx.lineTo(cx + 210, cy);
    ctx.moveTo(cx, cy - 210);
    ctx.lineTo(cx, cy + 210);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  }

  private buildHighwaySegments(): void {
    this.roadMat = new THREE.MeshStandardMaterial({
      map: this.roadTextureDry,
      roughness: 0.42,
      metalness: 0.14,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const gantrySignMat = new THREE.MeshStandardMaterial({
      map: this.gantrySignTexture,
      emissiveMap: this.gantrySignTexture,
      emissive: new THREE.Color(0xcce6ef),
      emissiveIntensity: 0.42,
      roughness: 0.36,
      metalness: 0.18,
    });

    this.barrierMat = new THREE.MeshStandardMaterial({
      color: 0x2c3340,
      roughness: 0.86,
      metalness: 0.08,
    });

    this.railMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.36,
      metalness: 0.78,
    });

    const deckUnderMat = new THREE.MeshStandardMaterial({
      color: 0x141821,
      roughness: 0.88,
      metalness: 0.12,
    });

    const lampGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfff0d4,
      emissive: 0xffc878,
      emissiveIntensity: 2.6,
      roughness: 0.2,
      metalness: 0.1,
    });
    this.lampMaterials.push(lampGlowMat);

    this.redMarkerMat = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      emissive: 0xe11d48,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });

    this.neonAccentMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 2.6,
      roughness: 0.18,
    });

    // Subdivided full-width road deck flush to inner barriers (22.2m), cleanly separated above underside deckSlab
    const roadGeo = new THREE.PlaneGeometry(22.2, SEGMENT_LENGTH, 1, 6);
    roadGeo.rotateX(-Math.PI / 2);

    // Underside structural slab top face sits at Y = -0.24 (0.26m below road surface -> zero Z-fighting!)
    const deckSlabGeo = new THREE.BoxGeometry(24.6, 1.16, SEGMENT_LENGTH);
    const barrierGeoTpl = new THREE.BoxGeometry(0.65, 1.05, SEGMENT_LENGTH);
    const railGeoTpl = new THREE.BoxGeometry(0.16, 0.2, SEGMENT_LENGTH);
    const pierGeoTpl = new THREE.BoxGeometry(14, 6.2, 1.6);
    const poleGeoTpl = new THREE.CylinderGeometry(0.11, 0.16, 8.2, 8);
    const armGeoTpl = new THREE.BoxGeometry(2.6, 0.12, 0.14);
    const fixtureGeoTpl = new THREE.BoxGeometry(0.9, 0.1, 0.35);

    const pillarGeoTpl = new THREE.BoxGeometry(0.55, 8.8, 0.7);
    const crossBeamGeoTpl = new THREE.BoxGeometry(24.0, 0.9, 0.85);
    const signPanelGeo = new THREE.BoxGeometry(10.5, 1.65, 0.14);
    const trimStripGeo = new THREE.BoxGeometry(10.5, 0.08, 0.16);
    const gantryFrameGeo = mergeBucketGeos([
      bakeGeoTransform(pillarGeoTpl, -11.7, 4.4, 0),
      bakeGeoTransform(pillarGeoTpl, 11.7, 4.4, 0),
      bakeGeoTransform(crossBeamGeoTpl, 0, 8.55, 0),
    ]);

    const archDarkMat = new THREE.MeshStandardMaterial({
      color: 0x101522,
      roughness: 0.25,
      metalness: 0.85,
    });
    const pylonGeoTpl = new THREE.BoxGeometry(0.9, 10.5, 1.4);
    const topBridgeGeoTpl = new THREE.BoxGeometry(23.2, 1.1, 1.5);
    const stripGeoTpl = new THREE.BoxGeometry(0.18, 9.6, 0.25);
    const portalDarkGeo = mergeBucketGeos([
      bakeGeoTransform(pylonGeoTpl, -11.8, 5.2, 0, 0, 0, -0.12),
      bakeGeoTransform(pylonGeoTpl, 11.8, 5.2, 0, 0, 0, 0.12),
      bakeGeoTransform(topBridgeGeoTpl, 0, 10.2, 0),
    ]);
    const portalCyanGeo = mergeBucketGeos([
      bakeGeoTransform(stripGeoTpl, -11.8 + 0.42, 5.0, 0.65, 0, 0, -0.12),
      bakeGeoTransform(stripGeoTpl, 11.8 - 0.42, 5.0, 0.65, 0, 0, 0.12),
    ]);
    const portalTopGlowGeo = new THREE.BoxGeometry(21.6, 0.2, 0.28);

    // Pre-merged per-segment barrier, pier, rail, pole/arm, and lamp fixture geometries shared across all 8 segments
    const mergedBarriersGeo = mergeBucketGeos([
      bakeGeoTransform(barrierGeoTpl, -11.1, 0.52, 0),
      bakeGeoTransform(barrierGeoTpl, 11.1, 0.52, 0),
      bakeGeoTransform(pierGeoTpl, 0, -4.4, -SEGMENT_LENGTH * 0.25),
      bakeGeoTransform(pierGeoTpl, 0, -4.4, SEGMENT_LENGTH * 0.25),
    ]);
    const railBucket: THREE.BufferGeometry[] = [
      bakeGeoTransform(railGeoTpl, -11.1 + 0.34, 0.86, 0),
      bakeGeoTransform(railGeoTpl, 11.1 - 0.34, 0.86, 0),
    ];
    const fixtureBucket: THREE.BufferGeometry[] = [];
    for (let zOff = -SEGMENT_LENGTH / 2 + 15; zOff < SEGMENT_LENGTH / 2; zOff += 30) {
      [-11.3, 11.3].forEach((sideX) => {
        railBucket.push(bakeGeoTransform(poleGeoTpl, sideX, 4.1, zOff));
        const inward = sideX > 0 ? -1 : 1;
        railBucket.push(bakeGeoTransform(armGeoTpl, sideX + inward * 1.25, 8.15, zOff));
        fixtureBucket.push(bakeGeoTransform(fixtureGeoTpl, sideX + inward * 2.2, 8.06, zOff));
      });
    }
    const mergedRailsAndPolesGeo = mergeBucketGeos(railBucket);
    const mergedFixturesGeo = mergeBucketGeos(fixtureBucket);

    // Dispose single-use primitive templates
    barrierGeoTpl.dispose();
    railGeoTpl.dispose();
    pierGeoTpl.dispose();
    poleGeoTpl.dispose();
    armGeoTpl.dispose();
    fixtureGeoTpl.dispose();
    pillarGeoTpl.dispose();
    crossBeamGeoTpl.dispose();
    pylonGeoTpl.dispose();
    topBridgeGeoTpl.dispose();
    stripGeoTpl.dispose();

    const gantrySignMaterials = [
      this.railMat,
      this.railMat,
      this.railMat,
      this.railMat,
      gantrySignMat,
      this.railMat,
    ];

    for (let i = 0; i < SEGMENT_COUNT; i += 1) {
      const seg = new THREE.Group();
      seg.position.z = (1 - i) * SEGMENT_LENGTH;

      const road = new THREE.Mesh(roadGeo, this.roadMat);
      road.position.y = 0.02;
      road.receiveShadow = true;
      seg.add(road);

      const deckSlab = new THREE.Mesh(deckSlabGeo, deckUnderMat);
      deckSlab.position.y = -0.82;
      seg.add(deckSlab);

      const barriersAndPiers = new THREE.Mesh(mergedBarriersGeo, this.barrierMat);
      barriersAndPiers.receiveShadow = true;
      seg.add(barriersAndPiers);

      const railsAndPoles = new THREE.Mesh(mergedRailsAndPolesGeo, this.railMat);
      seg.add(railsAndPoles);

      const fixtures = new THREE.Mesh(mergedFixturesGeo, lampGlowMat);
      seg.add(fixtures);

      // Standard expressway gantry on alternating segments
      if (i % 2 === 0) {
        const gantry = new THREE.Group();
        gantry.add(new THREE.Mesh(gantryFrameGeo, this.railMat));

        const signPanel = new THREE.Mesh(signPanelGeo, gantrySignMaterials);
        signPanel.position.set(0, 8.64, 0.52);
        gantry.add(signPanel);

        const trimStrip = new THREE.Mesh(trimStripGeo, this.redMarkerMat);
        trimStrip.position.set(0, 7.76, 0.52);
        gantry.add(trimStrip);

        seg.add(gantry);
        this.standardGantries.push(gantry);

        // Futuristic illuminated arch portal (visible in 'futuristic' & 'neon-night')
        const portal = new THREE.Group();
        portal.visible = false;
        portal.add(new THREE.Mesh(portalDarkGeo, archDarkMat));
        portal.add(new THREE.Mesh(portalCyanGeo, this.neonAccentMat));

        const topGlow = new THREE.Mesh(portalTopGlowGeo, this.redMarkerMat);
        topGlow.position.set(0, 9.55, 0.72);
        portal.add(topGlow);

        seg.add(portal);
        this.futuristicPortals.push(portal);
      }

      this.roadSegments.push(seg);
      this.highwayGroup.add(seg);
    }
  }

  private buildUrbanSkylineClusters(): void {
    const facadeMatA = new THREE.MeshStandardMaterial({
      map: this.facadeTextureA,
      emissiveMap: this.facadeTextureA,
      emissive: new THREE.Color(0xcce2ff),
      emissiveIntensity: 0.95,
      roughness: 0.28,
      metalness: 0.62,
    });
    const facadeMatB = new THREE.MeshStandardMaterial({
      map: this.facadeTextureB,
      emissiveMap: this.facadeTextureB,
      emissive: new THREE.Color(0xffd2a8),
      emissiveIntensity: 0.95,
      roughness: 0.34,
      metalness: 0.55,
    });
    this.windowMaterials.push(facadeMatA, facadeMatB);

    const roofTrimMat = new THREE.MeshStandardMaterial({
      color: 0x161c28,
      roughness: 0.65,
      metalness: 0.4,
    });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 2.2,
    });

    const layouts = [
      { w: 18, h: 68, d: 18, x: -34, z: -12 },
      { w: 22, h: 96, d: 22, x: -58, z: -48 },
      { w: 16, h: 52, d: 16, x: -30, z: -74 },
      { w: 20, h: 82, d: 20, x: 35, z: -18 },
      { w: 26, h: 112, d: 24, x: 64, z: -56 },
      { w: 17, h: 58, d: 18, x: 32, z: -78 },
    ];

    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const spireTpl = new THREE.CylinderGeometry(0.18, 0.4, 11, 6);
    const beaconTpl = new THREE.SphereGeometry(0.55, 8, 8);

    for (let s = 0; s < SEGMENT_COUNT; s += 1) {
      const cluster = new THREE.Group();
      cluster.position.z = -s * SEGMENT_LENGTH;

      const roofGeos: THREE.BufferGeometry[] = [];
      const facadeAGeos: THREE.BufferGeometry[] = [];
      const facadeBGeos: THREE.BufferGeometry[] = [];
      const beaconGeos: THREE.BufferGeometry[] = [];

      layouts.forEach((b, idx) => {
        const seedScale = 0.84 + ((s * 7 + idx * 3) % 5) * 0.09;
        const height = b.h * seedScale;
        const baseY = -6.5;

        const podiumH = Math.min(14, height * 0.22);
        roofGeos.push(
          bakeGeoTransform(
            unitBox,
            b.x,
            baseY + podiumH / 2,
            b.z,
            0,
            0,
            0,
            b.w * 1.12,
            podiumH,
            b.d * 1.12,
          ),
        );

        const shaftH = height - podiumH;
        const shaftGeo = bakeGeoTransform(
          unitBox,
          b.x,
          baseY + podiumH + shaftH / 2,
          b.z,
          0,
          0,
          0,
          b.w,
          shaftH,
          b.d,
        );
        if ((idx + s) % 2 === 0) facadeAGeos.push(shaftGeo);
        else facadeBGeos.push(shaftGeo);

        roofGeos.push(
          bakeGeoTransform(
            unitBox,
            b.x,
            baseY + height + 2.25,
            b.z,
            0,
            0,
            0,
            b.w * 0.72,
            4.5,
            b.d * 0.72,
          ),
        );

        if (height > 76) {
          roofGeos.push(
            bakeGeoTransform(spireTpl, b.x, baseY + height + 9.5, b.z),
          );
          beaconGeos.push(
            bakeGeoTransform(beaconTpl, b.x, baseY + height + 15.2, b.z),
          );
        }
      });

      cluster.add(new THREE.Mesh(mergeBucketGeos(roofGeos), roofTrimMat));
      if (facadeAGeos.length > 0) {
        cluster.add(new THREE.Mesh(mergeBucketGeos(facadeAGeos), facadeMatA));
      }
      if (facadeBGeos.length > 0) {
        cluster.add(new THREE.Mesh(mergeBucketGeos(facadeBGeos), facadeMatB));
      }
      if (beaconGeos.length > 0) {
        const beacons = new THREE.Mesh(mergeBucketGeos(beaconGeos), beaconMat);
        cluster.add(beacons);
        this.secondaryDetailMeshes.push(beacons);
      }

      this.urbanClusters.push(cluster);
      this.highwayGroup.add(cluster);
    }

    unitBox.dispose();
    spireTpl.dispose();
    beaconTpl.dispose();
  }

  private buildNeonCityClusters(): void {
    this.neonWindowMat = new THREE.MeshStandardMaterial({
      map: this.facadeTextureNeon,
      emissiveMap: this.facadeTextureNeon,
      emissive: new THREE.Color(0x67e8f9),
      emissiveIntensity: 1.65,
      roughness: 0.2,
      metalness: 0.72,
    });
    const magentaNeon = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xf43f5e,
      emissiveIntensity: 3.0,
      roughness: 0.15,
    });
    const cyanNeon = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 3.0,
      roughness: 0.15,
    });
    const darkObsidian = new THREE.MeshStandardMaterial({
      color: 0x0b101b,
      roughness: 0.35,
      metalness: 0.7,
    });

    const layouts = [
      { w: 19, h: 86, d: 19, x: -31, z: -15 },
      { w: 24, h: 122, d: 22, x: -56, z: -50 },
      { w: 18, h: 74, d: 18, x: -29, z: -76 },
      { w: 20, h: 98, d: 20, x: 32, z: -20 },
      { w: 26, h: 128, d: 24, x: 60, z: -58 },
      { w: 17, h: 68, d: 18, x: 30, z: -80 },
    ];

    const unitBox = new THREE.BoxGeometry(1, 1, 1);

    for (let s = 0; s < SEGMENT_COUNT; s += 1) {
      const cluster = new THREE.Group();
      cluster.position.z = -s * SEGMENT_LENGTH;
      cluster.visible = false;

      const bodyGeos: THREE.BufferGeometry[] = [];
      const cyanGeos: THREE.BufferGeometry[] = [];
      const magentaGeos: THREE.BufferGeometry[] = [];
      const capGeos: THREE.BufferGeometry[] = [];

      layouts.forEach((b, idx) => {
        const height = b.h * (0.85 + ((s * 5 + idx * 3) % 4) * 0.08);
        const baseY = -6.5;

        bodyGeos.push(
          bakeGeoTransform(
            unitBox,
            b.x,
            baseY + height / 2,
            b.z,
            0,
            0,
            0,
            b.w,
            height,
            b.d,
          ),
        );

        const targetNeon = (idx + s) % 2 === 0 ? cyanGeos : magentaGeos;
        const innerX = b.x < 0 ? b.w * 0.5 + 0.15 : -b.w * 0.5 - 0.15;
        targetNeon.push(
          bakeGeoTransform(
            unitBox,
            b.x + innerX,
            baseY + height * 0.52,
            b.z + b.d * 0.35,
            0,
            0,
            0,
            0.35,
            height * 0.84,
            0.55,
          ),
        );
        targetNeon.push(
          bakeGeoTransform(
            unitBox,
            b.x,
            baseY + height - 2.5,
            b.z,
            0,
            0,
            0,
            b.w + 0.6,
            1.4,
            b.d + 0.6,
          ),
        );

        capGeos.push(
          bakeGeoTransform(
            unitBox,
            b.x,
            baseY + height + 2.5,
            b.z,
            0,
            0,
            0,
            b.w * 0.68,
            5,
            b.d * 0.68,
          ),
        );
      });

      cluster.add(new THREE.Mesh(mergeBucketGeos(bodyGeos), this.neonWindowMat));
      if (cyanGeos.length > 0) {
        cluster.add(new THREE.Mesh(mergeBucketGeos(cyanGeos), cyanNeon));
      }
      if (magentaGeos.length > 0) {
        cluster.add(new THREE.Mesh(mergeBucketGeos(magentaGeos), magentaNeon));
      }
      cluster.add(new THREE.Mesh(mergeBucketGeos(capGeos), darkObsidian));

      this.neonClusters.push(cluster);
      this.highwayGroup.add(cluster);
    }

    unitBox.dispose();
  }

  private buildMountainClusters(): void {
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.92,
      metalness: 0.05,
    });
    const darkRockMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.9,
      metalness: 0.08,
    });
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.68,
      metalness: 0.05,
    });
    const pineMat = new THREE.MeshStandardMaterial({
      color: 0x164e36,
      roughness: 0.88,
      metalness: 0.04,
    });
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x452c1e,
      roughness: 0.92,
    });

    const peakGeo = new THREE.ConeGeometry(34, 78, 7);
    const snowGeo = new THREE.ConeGeometry(13.5, 29, 7);
    const pineGeo = new THREE.ConeGeometry(3.4, 11.5, 6);
    const trunkGeo = new THREE.CylinderGeometry(0.42, 0.62, 3.2, 6);

    for (let s = 0; s < SEGMENT_COUNT; s += 1) {
      const cluster = new THREE.Group();
      cluster.position.z = -s * SEGMENT_LENGTH;
      cluster.visible = false;

      const rockGeos: THREE.BufferGeometry[] = [];
      const darkRockGeos: THREE.BufferGeometry[] = [];
      const snowGeos: THREE.BufferGeometry[] = [];
      const trunkGeos: THREE.BufferGeometry[] = [];
      const pineGeos: THREE.BufferGeometry[] = [];

      const peaks = [
        { x: -64, z: -22, scale: 1.15 + (s % 3) * 0.14 },
        { x: -95, z: -64, scale: 1.42 },
        { x: 66, z: -30, scale: 1.2 + ((s + 1) % 3) * 0.12 },
        { x: 96, z: -74, scale: 1.48 },
      ];
      peaks.forEach((pk, idx) => {
        const ry = (s + idx) * 0.9;
        const mtnGeo = bakeGeoTransform(
          peakGeo,
          pk.x,
          -2.5 + 39 * pk.scale,
          pk.z,
          0,
          ry,
          0,
          pk.scale,
          pk.scale,
          pk.scale,
        );
        if (idx % 2 === 0) rockGeos.push(mtnGeo);
        else darkRockGeos.push(mtnGeo);

        snowGeos.push(
          bakeGeoTransform(
            snowGeo,
            pk.x,
            -2.5 + 64.2 * pk.scale,
            pk.z,
            0,
            ry,
            0,
            pk.scale,
            pk.scale,
            pk.scale,
          ),
        );
      });

      for (let t = 0; t < 12; t += 1) {
        const side = t % 2 === 0 ? -1 : 1;
        const dist = 16.5 + ((t * 7 + s * 5) % 18);
        const tz = -t * 7.4 - 3;
        const treeScale = 0.78 + ((t + s) % 4) * 0.18;

        trunkGeos.push(
          bakeGeoTransform(
            trunkGeo,
            side * dist,
            -1.6 + 1.6 * treeScale,
            tz,
            0,
            0,
            0,
            treeScale,
            treeScale,
            treeScale,
          ),
        );
        pineGeos.push(
          bakeGeoTransform(
            pineGeo,
            side * dist,
            -1.6 + 8.4 * treeScale,
            tz,
            0,
            0,
            0,
            treeScale,
            treeScale,
            treeScale,
          ),
        );
      }

      cluster.add(new THREE.Mesh(mergeBucketGeos(rockGeos), rockMat));
      cluster.add(new THREE.Mesh(mergeBucketGeos(darkRockGeos), darkRockMat));
      cluster.add(new THREE.Mesh(mergeBucketGeos(snowGeos), snowMat));
      cluster.add(new THREE.Mesh(mergeBucketGeos(trunkGeos), trunkMat));
      cluster.add(new THREE.Mesh(mergeBucketGeos(pineGeos), pineMat));

      this.mountainClusters.push(cluster);
      this.highwayGroup.add(cluster);
    }

    peakGeo.dispose();
    snowGeo.dispose();
    pineGeo.dispose();
    trunkGeo.dispose();
  }

  private buildDesertClusters(): void {
    const mesaMatA = new THREE.MeshStandardMaterial({
      color: 0xa44a2a,
      roughness: 0.92,
      metalness: 0.04,
    });
    const mesaMatB = new THREE.MeshStandardMaterial({
      color: 0xc2693a,
      roughness: 0.9,
      metalness: 0.04,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x7c341d,
      roughness: 0.94,
    });
    const cactusMat = new THREE.MeshStandardMaterial({
      color: 0x3b6334,
      roughness: 0.85,
    });

    const mesaBaseGeo = new THREE.CylinderGeometry(20, 34, 34, 8);
    const mesaTopGeo = new THREE.CylinderGeometry(14, 19, 14, 8);
    const boulderGeo = new THREE.DodecahedronGeometry(3.5, 0);
    const cactusGeo = new THREE.CylinderGeometry(0.45, 0.55, 4.8, 7);

    for (let s = 0; s < SEGMENT_COUNT; s += 1) {
      const cluster = new THREE.Group();
      cluster.position.z = -s * SEGMENT_LENGTH;
      cluster.visible = false;

      const mesaAGeos: THREE.BufferGeometry[] = [];
      const mesaBGeos: THREE.BufferGeometry[] = [];
      const capGeos: THREE.BufferGeometry[] = [];
      const cactusGeos: THREE.BufferGeometry[] = [];

      const mesas = [
        { x: -62, z: -20, sc: 1.05 + (s % 3) * 0.15 },
        { x: -94, z: -66, sc: 1.45 },
        { x: 64, z: -34, sc: 1.15 + ((s + 2) % 3) * 0.12 },
        { x: 92, z: -76, sc: 1.38 },
      ];
      mesas.forEach((ms, idx) => {
        const sy = ms.sc * 0.95;
        const ry = (s + idx) * 0.7;
        const base = bakeGeoTransform(
          mesaBaseGeo,
          ms.x,
          -1.8 + 17 * sy,
          ms.z,
          0,
          ry,
          0,
          ms.sc,
          sy,
          ms.sc,
        );
        if (idx % 2 === 0) mesaAGeos.push(base);
        else mesaBGeos.push(base);

        capGeos.push(
          bakeGeoTransform(
            mesaTopGeo,
            ms.x,
            -1.8 + 40.5 * sy,
            ms.z,
            0,
            ry,
            0,
            ms.sc,
            sy,
            ms.sc,
          ),
        );
      });

      for (let b = 0; b < 8; b += 1) {
        const side = b % 2 === 0 ? -1 : 1;
        const bx = side * (16 + ((b * 9 + s * 3) % 20));
        const bz = -b * 11 - 4;
        if (b % 3 === 0) {
          cactusGeos.push(bakeGeoTransform(cactusGeo, bx, 0.8, bz));
        } else {
          mesaBGeos.push(
            bakeGeoTransform(boulderGeo, bx, -0.4, bz, 0.2, b * 0.8, 0.1, 1.2, 0.65, 1.0),
          );
        }
      }

      cluster.add(new THREE.Mesh(mergeBucketGeos(mesaAGeos), mesaMatA));
      cluster.add(new THREE.Mesh(mergeBucketGeos(mesaBGeos), mesaMatB));
      cluster.add(new THREE.Mesh(mergeBucketGeos(capGeos), capMat));
      if (cactusGeos.length > 0) {
        cluster.add(new THREE.Mesh(mergeBucketGeos(cactusGeos), cactusMat));
      }

      this.desertClusters.push(cluster);
      this.highwayGroup.add(cluster);
    }

    mesaBaseGeo.dispose();
    mesaTopGeo.dispose();
    boulderGeo.dispose();
    cactusGeo.dispose();
  }

  private buildCoastalClusters(): void {
    const cliffMat = new THREE.MeshStandardMaterial({
      color: 0x57534e,
      roughness: 0.9,
      metalness: 0.05,
    });
    const grassTopMat = new THREE.MeshStandardMaterial({
      color: 0x2d5a3b,
      roughness: 0.88,
    });
    const palmTrunkMat = new THREE.MeshStandardMaterial({
      color: 0x6b4f3a,
      roughness: 0.9,
    });
    const palmLeafMat = new THREE.MeshStandardMaterial({
      color: 0x1e6b45,
      roughness: 0.75,
    });
    const lighthouseMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.4,
    });

    const cliffGeo = new THREE.CylinderGeometry(18, 28, 36, 7);
    const grassTpl = new THREE.CylinderGeometry(17.5, 18.5, 3, 7);
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 9.2, 6);
    const canopyGeo = new THREE.ConeGeometry(3.2, 2.4, 7);
    const towerTpl = new THREE.CylinderGeometry(1.1, 1.8, 16, 10);

    for (let s = 0; s < SEGMENT_COUNT; s += 1) {
      const cluster = new THREE.Group();
      cluster.position.z = -s * SEGMENT_LENGTH;
      cluster.visible = false;

      const cliffGeos: THREE.BufferGeometry[] = [];
      const palmTrunkGeos: THREE.BufferGeometry[] = [];
      const palmLeafGeos: THREE.BufferGeometry[] = [];

      const sy = 1.0 + (s % 3) * 0.25;
      cliffGeos.push(
        bakeGeoTransform(cliffGeo, -46, -6.5 + 18 * sy, -35, 0, 0, 0, 1.25, sy, 1.7),
      );
      if (s % 2 === 0) {
        cliffGeos.push(
          bakeGeoTransform(cliffGeo, 95, 2, -45, 0, 0, 0, 1.3, 0.55, 1.4),
        );
      }

      const grassMesh = new THREE.Mesh(grassTpl, grassTopMat);
      grassMesh.position.set(-46, -6.5 + 36 * sy + 0.5, -35);
      grassMesh.scale.set(1.25, 1, 1.7);
      cluster.add(grassMesh);

      for (let p = 0; p < 5; p += 1) {
        const px = -16.2 - (p % 2) * 3.5;
        const pz = -p * 18 - 6;
        palmTrunkGeos.push(
          bakeGeoTransform(trunkGeo, px, -2.5 + 4.6, pz, 0, 0, -0.14),
        );
        palmLeafGeos.push(
          bakeGeoTransform(canopyGeo, px + 0.7, -2.5 + 9.4, pz),
        );
      }

      cluster.add(new THREE.Mesh(mergeBucketGeos(cliffGeos), cliffMat));
      cluster.add(new THREE.Mesh(mergeBucketGeos(palmTrunkGeos), palmTrunkMat));
      cluster.add(new THREE.Mesh(mergeBucketGeos(palmLeafGeos), palmLeafMat));

      if (s % 4 === 0) {
        const tower = new THREE.Mesh(towerTpl, lighthouseMat);
        tower.position.set(82, 14, -42);
        cluster.add(tower);
        this.secondaryDetailMeshes.push(tower);
      }

      this.coastalClusters.push(cluster);
      this.highwayGroup.add(cluster);
    }

    cliffGeo.dispose();
    trunkGeo.dispose();
    canopyGeo.dispose();
  }

  private buildFuturisticClusters(): void {
    const monoMat = new THREE.MeshStandardMaterial({
      color: 0x0e1320,
      roughness: 0.22,
      metalness: 0.88,
    });
    const cyanGlow = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x06b6d4,
      emissiveIntensity: 3.0,
      roughness: 0.12,
    });
    const crimsonGlow = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0xe11d48,
      emissiveIntensity: 2.8,
      roughness: 0.12,
    });

    const unitBox = new THREE.BoxGeometry(1, 1, 1);

    for (let s = 0; s < SEGMENT_COUNT; s += 1) {
      const cluster = new THREE.Group();
      cluster.position.z = -s * SEGMENT_LENGTH;
      cluster.visible = false;

      const monoGeos: THREE.BufferGeometry[] = [];
      const cyanGeos: THREE.BufferGeometry[] = [];
      const crimsonGeos: THREE.BufferGeometry[] = [];

      [-1, 1].forEach((side, idx) => {
        const h1 = 84 + ((s * 11 + idx * 17) % 45);
        const mx = side * 38;
        const mz = -24 - idx * 22;
        const baseY = -6.5;
        const rz = side * -0.06;

        monoGeos.push(
          bakeGeoTransform(unitBox, mx, baseY + h1 * 0.5, mz, 0, 0, rz, 16, h1, 24),
        );

        const conduitTarget = (s + idx) % 2 === 0 ? cyanGeos : crimsonGeos;
        conduitTarget.push(
          bakeGeoTransform(
            unitBox,
            mx + side * -8.1,
            baseY + h1 * 0.48,
            mz,
            0,
            0,
            rz,
            0.45,
            h1 * 0.9,
            1.2,
          ),
        );

        for (let bandY = 18; bandY < h1 - 10; bandY += 22) {
          cyanGeos.push(
            bakeGeoTransform(
              unitBox,
              mx,
              baseY + bandY,
              mz,
              0,
              0,
              0,
              16.4,
              0.55,
              24.4,
            ),
          );
        }

        crimsonGeos.push(
          bakeGeoTransform(
            unitBox,
            side * 15.2,
            2.6,
            -55,
            0.25,
            0,
            0,
            0.35,
            5.2,
            2.2,
          ),
        );
      });

      cluster.add(new THREE.Mesh(mergeBucketGeos(monoGeos), monoMat));
      if (cyanGeos.length > 0) {
        cluster.add(new THREE.Mesh(mergeBucketGeos(cyanGeos), cyanGlow));
      }
      if (crimsonGeos.length > 0) {
        cluster.add(new THREE.Mesh(mergeBucketGeos(crimsonGeos), crimsonGlow));
      }

      this.futuristicClusters.push(cluster);
      this.highwayGroup.add(cluster);
    }

    unitBox.dispose();
  }

  private buildHorizonSuspensionBridge(): void {
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(0, -6.5, -360);

    const pylonMat = new THREE.MeshStandardMaterial({
      color: 0x3b4559,
      roughness: 0.45,
      metalness: 0.65,
    });
    const cableGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
    });

    [-22, 22].forEach((px) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(2.8, 92, 3.2), pylonMat);
      leg.position.set(px, 46, 0);
      bridgeGroup.add(leg);
    });

    [34, 68, 86].forEach((cy) => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(46, 2.6, 2.4), pylonMat);
      strut.position.set(0, cy, 0);
      bridgeGroup.add(strut);
    });

    const crownStrip = new THREE.Mesh(
      new THREE.BoxGeometry(46, 0.55, 2.7),
      cableGlowMat,
    );
    crownStrip.position.set(0, 88.2, 0);
    bridgeGroup.add(crownStrip);

    this.suspensionBridgeGroup = bridgeGroup;
    this.highwayGroup.add(bridgeGroup);
  }

  private buildRainSystem(): void {
    this.rainPositions = new Float32Array(RAIN_COUNT * 2 * 3);
    this.rainVelocities = new Float32Array(RAIN_COUNT);

    for (let i = 0; i < RAIN_COUNT; i += 1) {
      const x = (Math.random() - 0.5) * 34;
      const y = Math.random() * 18;
      const z = 8 - Math.random() * 68;
      const idx = i * 6;
      this.rainPositions[idx] = x;
      this.rainPositions[idx + 1] = y;
      this.rainPositions[idx + 2] = z;
      this.rainPositions[idx + 3] = x;
      this.rainPositions[idx + 4] = y - 0.85;
      this.rainPositions[idx + 5] = z + 0.35;
      this.rainVelocities[i] = 24 + Math.random() * 12;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.rainPositions, 3),
    );
    const mat = new THREE.LineBasicMaterial({
      color: 0xcbe4ff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });

    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.name = 'WeatherRainStreaks';
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.highwayGroup.add(this.rainLines);
  }

  private buildShowroomPavilion(): void {
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0a0d14,
      roughness: 0.14,
      metalness: 0.62,
    });

    const floor = new THREE.Mesh(new THREE.CircleGeometry(28, 64), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.14;
    floor.receiveShadow = true;
    this.showroomGroup.add(floor);

    const stageTopMat = new THREE.MeshStandardMaterial({
      map: this.turntableTexture,
      roughness: 0.18,
      metalness: 0.68,
    });
    const stageSideMat = new THREE.MeshStandardMaterial({
      color: 0x181e2b,
      roughness: 0.26,
      metalness: 0.88,
    });
    const chromeTrimMat = new THREE.MeshStandardMaterial({
      color: 0xe2eaf5,
      roughness: 0.12,
      metalness: 0.96,
    });

    const turntableBase = new THREE.Mesh(
      new THREE.CylinderGeometry(3.35, 3.55, 0.14, 64),
      [stageSideMat, stageTopMat, stageSideMat],
    );
    turntableBase.position.y = -0.07;
    turntableBase.receiveShadow = true;
    this.turntableGroup.add(turntableBase);

    const innerChromeRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.33, 0.014, 10, 96),
      chromeTrimMat,
    );
    innerChromeRing.rotation.x = Math.PI / 2;
    innerChromeRing.position.y = -0.002;
    this.turntableGroup.add(innerChromeRing);

    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.48, 0.028, 12, 96),
      this.showroomAccentRingMat,
    );
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.y = -0.02;
    this.turntableGroup.add(haloRing);

    const outerFloorHalo = new THREE.Mesh(
      new THREE.TorusGeometry(4.08, 0.015, 10, 96),
      this.showroomSecondaryRingMat,
    );
    outerFloorHalo.rotation.x = Math.PI / 2;
    outerFloorHalo.position.y = -0.132;
    this.showroomGroup.add(outerFloorHalo);

    this.showroomGroup.add(this.turntableGroup);

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x0b0e16,
      roughness: 0.68,
      metalness: 0.3,
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: 0x161c29,
      roughness: 0.32,
      metalness: 0.78,
    });
    const ceilingStripMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xeef6ff,
      emissiveIntensity: 2.1,
      roughness: 0.15,
    });

    const radius = 11.5;
    const finCount = 24;
    const finTpl = new THREE.BoxGeometry(0.24, 6.8, 0.65);
    const lightSlitTpl = new THREE.BoxGeometry(0.055, 5.2, 0.04);
    const finGeos: THREE.BufferGeometry[] = [];
    const lightSlitGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < finCount; i += 1) {
      const angle = (i / finCount) * Math.PI * 2;
      const yaw = Math.atan2(-Math.cos(angle), -Math.sin(angle));
      finGeos.push(
        bakeGeoTransform(
          finTpl,
          Math.cos(angle) * radius,
          3.25,
          Math.sin(angle) * radius,
          0,
          yaw,
          0,
        ),
      );

      if (i % 3 === 0) {
        lightSlitGeos.push(
          bakeGeoTransform(
            lightSlitTpl,
            Math.cos(angle) * (radius - 0.34),
            2.85,
            Math.sin(angle) * (radius - 0.34),
            0,
            yaw,
            0,
          ),
        );
      }
    }
    this.showroomGroup.add(new THREE.Mesh(mergeBucketGeos(finGeos), finMat));
    this.showroomGroup.add(
      new THREE.Mesh(mergeBucketGeos(lightSlitGeos), this.showroomPillarStripMat),
    );
    finTpl.dispose();
    lightSlitTpl.dispose();

    const outerWall = new THREE.Mesh(
      new THREE.CylinderGeometry(radius + 0.6, radius + 0.6, 7.2, 48, 1, true),
      wallMat,
    );
    outerWall.material.side = THREE.BackSide;
    outerWall.position.y = 3.45;
    this.showroomGroup.add(outerWall);

    const gantryFrame = new THREE.Mesh(
      new THREE.TorusGeometry(4.6, 0.09, 10, 64),
      finMat,
    );
    gantryFrame.rotation.x = Math.PI / 2;
    gantryFrame.position.y = 5.4;
    this.showroomGroup.add(gantryFrame);

    const gantryAccentRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.48, 0.018, 8, 64),
      this.showroomSecondaryRingMat,
    );
    gantryAccentRing.rotation.x = Math.PI / 2;
    gantryAccentRing.position.y = 5.34;
    this.showroomGroup.add(gantryAccentRing);

    const lightBarTpl = new THREE.BoxGeometry(0.26, 0.06, 5.4);
    const mergedLightBars = mergeBucketGeos([
      bakeGeoTransform(lightBarTpl, -1.7, 5.34, 0),
      bakeGeoTransform(lightBarTpl, 0, 5.34, 0),
      bakeGeoTransform(lightBarTpl, 1.7, 5.34, 0),
    ]);
    lightBarTpl.dispose();
    this.showroomGroup.add(new THREE.Mesh(mergedLightBars, ceilingStripMat));
  }

  private setEnvironmentVisibility(envId: EnvironmentId): void {
    const showUrban = envId === 'metropolitan' || envId === 'rainy-urban';
    const showNeon = envId === 'neon-night';
    const showMountain = envId === 'mountain';
    const showDesert = envId === 'desert';
    const showCoastal = envId === 'coastal';
    const showFuturistic = envId === 'futuristic';

    this.urbanClusters.forEach((c) => { c.visible = showUrban; });
    this.neonClusters.forEach((c) => { c.visible = showNeon; });
    this.mountainClusters.forEach((c) => { c.visible = showMountain; });
    this.desertClusters.forEach((c) => { c.visible = showDesert; });
    this.coastalClusters.forEach((c) => { c.visible = showCoastal; });
    this.futuristicClusters.forEach((c) => { c.visible = showFuturistic; });

    this.activeClusters = showUrban
      ? this.urbanClusters
      : showNeon
        ? this.neonClusters
        : showMountain
          ? this.mountainClusters
          : showDesert
            ? this.desertClusters
            : showCoastal
              ? this.coastalClusters
              : this.futuristicClusters;
    for (let i = 0; i < SEGMENT_COUNT; i += 1) {
      this.activeClusters[i].position.z = this.roadSegments[i].position.z;
    }

    const useLand = showMountain || showDesert;
    this.waterPlane.visible = !useLand;
    this.landGroundPlane.visible = useLand;
    this.suspensionBridgeGroup.visible =
      envId === 'metropolitan' || envId === 'coastal' || envId === 'rainy-urban';

    const usePortals = showFuturistic || showNeon;
    this.standardGantries.forEach((g) => { g.visible = !usePortals; });
    this.futuristicPortals.forEach((p) => { p.visible = usePortals; });

    let nextRoadMap = this.roadTextureDry;
    if (showDesert) {
      nextRoadMap = this.roadTextureDesert;
      this.landGroundMaterial.color.setHex(0xb87646);
      this.barrierMat.color.setHex(0x6d5748);
    } else if (showFuturistic) {
      nextRoadMap = this.roadTextureFuturistic;
      this.barrierMat.color.setHex(0x141a28);
    } else if (showMountain) {
      nextRoadMap = this.roadTextureDry;
      this.landGroundMaterial.color.setHex(0x284031);
      this.barrierMat.color.setHex(0x3a424e);
    } else {
      nextRoadMap = this.roadTextureDry;
      this.barrierMat.color.setHex(0x2c3340);
    }
    if (this.roadMat.map !== nextRoadMap) {
      this.roadMat.map = nextRoadMap;
      this.roadMat.needsUpdate = true;
    }
  }

  public setDetailLevel(level: ResolvedGraphicsTier): void {
    if (this.detailLevel === level) return;
    this.detailLevel = level;
    const showSecondary = level !== 'low';
    for (let i = 0; i < this.secondaryDetailMeshes.length; i += 1) {
      this.secondaryDetailMeshes[i].visible = showSecondary;
    }
  }

  public applyAtmosphere(
    preset: TimeOfDay,
    scene: THREE.Scene,
    keyLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    envId: EnvironmentId = this.activeEnvironment,
    weather: WeatherMode = this.activeWeather,
  ): void {
    this.activeEnvironment = envId;
    this.activeTimeOfDay = preset;
    this.activeWeather = weather;

    this.setEnvironmentVisibility(envId);

    const base = TIME_PALETTES[preset] ?? TIME_PALETTES.afternoon;
    const isDaylight = preset === 'morning' || preset === 'afternoon';
    let skyTop = base.skyTop;
    let skyHorizon = base.skyHorizon;
    let fogColor = base.fogColor;
    let fogDensity = base.fogDensity;
    let keyColor = base.keyColor;
    let keyIntensity = base.keyIntensity;
    let hemiSky = base.hemiSky;
    let hemiIntensity = base.hemiIntensity;
    let waterColor = base.waterColor;

    // Environment-specific artistic color grading
    if (envId === 'desert') {
      if (isDaylight) {
        skyTop = preset === 'morning' ? 0x2563eb : 0x1d4ed8;
        skyHorizon = preset === 'morning' ? 0xfbd399 : 0xf4c593;
        fogColor = 0xd9a777;
        fogDensity = 0.0022;
      } else if (preset === 'sunset') {
        skyTop = 0x24142c;
        skyHorizon = 0xf97316;
        fogColor = 0x7c3828;
        fogDensity = 0.0028;
      }
    } else if (envId === 'coastal') {
      waterColor = isDaylight
        ? 0x0e7490
        : preset === 'sunset'
          ? 0x164e63
          : 0x082032;
    } else if (envId === 'neon-night') {
      skyTop = isDaylight ? 0x1e293b : 0x08071a;
      skyHorizon = isDaylight ? 0x6366f1 : 0x2b1044;
      fogColor = isDaylight ? 0x334155 : 0x120a24;
    } else if (envId === 'futuristic') {
      skyTop = isDaylight ? 0x0f172a : 0x030816;
      skyHorizon = isDaylight ? 0x38bdf8 : 0x0c243d;
      fogColor = isDaylight ? 0x1e3a5f : 0x061426;
    }

    // Dynamic weather visual transformation (clear / rain / fog / wet)
    const isRaining = weather === 'rain';
    const isWetRoad = weather === 'wet';
    const isFoggy = weather === 'fog';
    this.rainActive = isRaining;
    this.rainLines.visible = isRaining && this.highwayGroup.visible;

    if (isRaining) {
      // Active rain downpour + wet reflective asphalt sheen + storm haze
      this.roadMat.roughness = 0.14;
      this.roadMat.metalness = 0.46;
      fogDensity = Math.max(fogDensity, 0.0038);
      keyIntensity *= 0.72;
      hemiIntensity *= 0.85;
      if (isDaylight) {
        skyTop = 0x334155;
        skyHorizon = 0x64748b;
        fogColor = 0x475569;
      }
    } else if (isWetRoad) {
      // Post-storm reflective wet tarmac without active falling rain
      this.roadMat.roughness = 0.15;
      this.roadMat.metalness = 0.44;
      fogDensity = Math.max(fogDensity, 0.0025);
      keyIntensity *= 0.92;
    } else if (isFoggy) {
      // Heavy atmospheric fog bank reducing distant visibility
      this.roadMat.roughness = 0.3;
      this.roadMat.metalness = 0.24;
      fogDensity = isDaylight ? 0.0078 : 0.0068;
      keyIntensity *= 0.76;
      hemiIntensity *= 0.9;
      if (isDaylight) {
        skyTop = 0x64748b;
        skyHorizon = 0xcbd5e1;
        fogColor = 0x94a3b8;
      } else if (preset === 'sunset') {
        fogColor = 0x5c4756;
      } else {
        fogColor = 0x182336;
      }
    } else {
      this.roadMat.roughness = envId === 'futuristic' ? 0.26 : 0.44;
      this.roadMat.metalness = envId === 'futuristic' ? 0.34 : 0.14;
    }

    this.skyDomeMaterial.uniforms.uTopColor.value.setHex(skyTop);
    this.skyDomeMaterial.uniforms.uHorizonColor.value.setHex(skyHorizon);

    if (scene.background instanceof THREE.Color) {
      scene.background.setHex(fogColor);
    } else {
      scene.background = new THREE.Color(fogColor);
    }
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.setHex(fogColor);
      scene.fog.density = fogDensity;
    } else {
      scene.fog = new THREE.FogExp2(fogColor, fogDensity);
    }

    keyLight.color.setHex(keyColor);
    keyLight.intensity = keyIntensity;
    keyLight.position.set(...base.keyPosition);

    hemiLight.color.setHex(hemiSky);
    hemiLight.groundColor.setHex(base.hemiGround);
    hemiLight.intensity = hemiIntensity;

    const lampBoost = isFoggy ? 1.38 : isRaining ? 1.28 : isWetRoad ? 1.15 : 1.0;
    this.lampMaterials.forEach((m) => {
      m.emissiveIntensity = base.lampEmissive * lampBoost;
    });
    this.windowMaterials.forEach((m) => {
      m.emissiveIntensity = base.windowEmissiveIntensity;
    });
    this.waterMaterial.color.setHex(waterColor);
  }

  public setRainParticleScale(scale: number): void {
    const clamped = THREE.MathUtils.clamp(scale, 0.25, 1.0);
    const activeStreaks = Math.round(RAIN_COUNT * clamped);
    this.rainLines.geometry.setDrawRange(0, activeStreaks * 2);
  }

  public setShowroomAccentColor(primaryHex: string, secondaryHex?: string): void {
    const sec = secondaryHex ?? primaryHex;
    this.showroomAccentRingMat.color.set(primaryHex);
    this.showroomAccentRingMat.emissive.set(primaryHex);
    this.showroomSecondaryRingMat.color.set(sec);
    this.showroomSecondaryRingMat.emissive.set(sec);
    this.showroomPillarStripMat.color.set(sec);
    this.showroomPillarStripMat.emissive.set(sec);
  }

  public setStageMode(mode: 'highway' | 'showroom'): void {
    this.highwayGroup.visible = mode === 'highway';
    this.showroomGroup.visible = mode === 'showroom';
    this.rainLines.visible = mode === 'highway' && this.rainActive;
  }

  public updateHighwayScroll(deltaMeters: number): void {
    this.scrollOffset += deltaMeters;
    const wrapThreshold = SEGMENT_LENGTH * 1.75;
    for (let i = 0; i < SEGMENT_COUNT; i += 1) {
      const seg = this.roadSegments[i];
      seg.position.z += deltaMeters;
      if (seg.position.z > wrapThreshold) {
        seg.position.z -= TOTAL_SPAN;
      }

      if (this.activeClusters[i]) {
        this.activeClusters[i].position.z = seg.position.z;
      }
    }
  }

  public updateWeather(dt: number, speedMs: number, playerLateralX: number): void {
    if (!this.rainActive || !this.rainLines.visible) return;
    const safeDt = Math.min(dt, 0.05);
    const pos = this.rainPositions;
    const streakZ = 0.35 + Math.min(2.2, speedMs * 0.025);

    for (let i = 0; i < RAIN_COUNT; i += 1) {
      const idx = i * 6;
      const vy = this.rainVelocities[i];
      let x = pos[idx];
      let y = pos[idx + 1] - vy * safeDt;
      let z = pos[idx + 2] + speedMs * 0.65 * safeDt;

      if (y < 0.05 || z > 12) {
        x = playerLateralX + (Math.random() - 0.5) * 32;
        y = 14 + Math.random() * 6;
        z = 4 - Math.random() * 64;
      }

      pos[idx] = x;
      pos[idx + 1] = y;
      pos[idx + 2] = z;
      pos[idx + 3] = x - 0.08;
      pos[idx + 4] = y - 0.85;
      pos[idx + 5] = z + streakZ;
    }

    (
      this.rainLines.geometry.attributes.position as THREE.BufferAttribute
    ).needsUpdate = true;
  }

  public updateShowroomTurntable(dt: number): void {
    this.turntableGroup.rotation.y += dt * 0.16;
  }

  public dispose(): void {
    this.roadTextureDry.dispose();
    this.roadTextureDesert.dispose();
    this.roadTextureFuturistic.dispose();
    this.gantrySignTexture.dispose();
    this.facadeTextureA.dispose();
    this.facadeTextureB.dispose();
    this.facadeTextureNeon.dispose();
    this.turntableTexture.dispose();

    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();

    const disposeGroup = (group: THREE.Group) => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.LineSegments).isLineSegments) {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
            disposedGeos.add(mesh.geometry);
            mesh.geometry.dispose();
          }
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => {
              if (m && !disposedMats.has(m)) {
                disposedMats.add(m);
                m.dispose();
              }
            });
          } else if (mesh.material && !disposedMats.has(mesh.material)) {
            disposedMats.add(mesh.material);
            mesh.material.dispose();
          }
        }
      });
    };

    disposeGroup(this.highwayGroup);
    disposeGroup(this.showroomGroup);
  }
}
