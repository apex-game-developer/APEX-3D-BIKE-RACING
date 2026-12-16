import * as THREE from 'three';
import type { PoliceVehicleType } from '../types/game';

export interface BuiltPoliceVehicle {
  group: THREE.Group;
  archetype: PoliceVehicleType;
  widthM: number;
  lengthM: number;
  wheels: THREE.Object3D[];
  redLightMats: THREE.MeshStandardMaterial[];
  blueLightMats: THREE.MeshStandardMaterial[];
  whiteStrobeMat: THREE.MeshStandardMaterial;
  redHaloMat: THREE.MeshBasicMaterial;
  blueHaloMat: THREE.MeshBasicMaterial;
  groundGlowMat: THREE.MeshBasicMaterial;
}

/**
 * Procedural 3D Police Pursuit Vehicle Factory
 *
 * Crafts 3 distinct, non-traffic-reused multi-part police pursuit vehicles:
 *  - 'police-suv': Heavy Tactical Pursuit SUV with steel push-bumper & full lightbar
 *  - 'police-sports': Low-slung Highway Patrol Sports Coupe with GT wing & stripe livery
 *  - 'police-interceptor': Elite Stealth Hyper-Interceptor with angular aero wedge & V-blade lightbar
 */
export class PoliceVehicleFactory {
  private geometries = new Set<THREE.BufferGeometry>();
  private materials = new Set<THREE.Material>();
  private textures = new Set<THREE.Texture>();
  private geoCache = new Map<string, THREE.BufferGeometry>();
  private matCache = new Map<string, THREE.Material>();
  private texCache = new Map<string, THREE.CanvasTexture>();

  private shadowTexture: THREE.CanvasTexture;
  private haloTexture: THREE.CanvasTexture;
  private groundGlowTexture: THREE.CanvasTexture;

  constructor() {
    this.shadowTexture = this.createContactShadowTexture();
    this.haloTexture = this.createRadialGlowTexture();
    this.groundGlowTexture = this.createGroundGlowTexture();
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.add(geo);
    return geo;
  }

  private cachedGeo<T extends THREE.BufferGeometry>(key: string, createFn: () => T): T {
    const existing = this.geoCache.get(key) as T | undefined;
    if (existing) return existing;
    const created = this.trackGeo(createFn());
    this.geoCache.set(key, created);
    return created;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.add(mat);
    return mat;
  }

  private cachedMat<T extends THREE.Material>(key: string, createFn: () => T): T {
    const existing = this.matCache.get(key) as T | undefined;
    if (existing) return existing;
    const created = this.trackMat(createFn());
    this.matCache.set(key, created);
    return created;
  }

  private trackTex<T extends THREE.Texture>(tex: T): T {
    this.textures.add(tex);
    return tex;
  }

  private createContactShadowTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 128, 256);
    ctx.save();
    ctx.translate(64, 128);
    ctx.scale(1, 2);
    const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, 56);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.75)');
    grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.32)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return this.trackTex(tex);
  }

  private createRadialGlowTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.72)');
    grad.addColorStop(0.62, 'rgba(255, 255, 255, 0.18)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return this.trackTex(tex);
  }

  private createGroundGlowTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
    grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.22)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return this.trackTex(tex);
  }

  private createSideLiveryTexture(
    archetype: PoliceVehicleType,
    unitNumber: string,
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext('2d')!;

    if (archetype === 'police-interceptor') {
      ctx.fillStyle = '#0D121D';
      ctx.fillRect(0, 0, 512, 192);
      // White interceptor center door panel
      ctx.fillStyle = '#F1F5F9';
      ctx.beginPath();
      ctx.moveTo(118, 0);
      ctx.lineTo(404, 0);
      ctx.lineTo(372, 192);
      ctx.lineTo(94, 192);
      ctx.closePath();
      ctx.fill();
      // Electric blue + crimson angled pursuit stripes
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(0, 128, 512, 22);
      ctx.fillStyle = '#E11D48';
      ctx.fillRect(0, 152, 512, 10);
    } else if (archetype === 'police-sports') {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, 512, 192);
      // Bold diagonal patrol stripe
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, 108, 192);
      ctx.fillRect(408, 0, 104, 192);
      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(0, 124, 512, 24);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(0, 150, 512, 8);
    } else {
      // Classic Black & White Patrol SUV livery
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, 512, 192);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(102, 0, 308, 192);
      ctx.fillStyle = '#1E40AF';
      ctx.fillRect(0, 128, 512, 24);
      ctx.fillStyle = '#EAB308';
      ctx.fillRect(0, 154, 512, 7);
    }

    // Gold/Blue Department Shield Emblem
    ctx.save();
    ctx.translate(152, 66);
    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(22, -16);
    ctx.lineTo(18, 14);
    ctx.lineTo(0, 30);
    ctx.lineTo(-18, 14);
    ctx.lineTo(-22, -16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Bold POLICE / INTERCEPTOR lettering
    ctx.fillStyle = '#0B1120';
    ctx.font = 'bold 46px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const label =
      archetype === 'police-interceptor' ? 'INTERCEPT' : 'POLICE';
    ctx.fillText(label, 188, 60);

    ctx.fillStyle = '#1D4ED8';
    ctx.font = 'bold 20px monospace';
    const subLabel =
      archetype === 'police-interceptor'
        ? `APEX PURSUIT · ${unitNumber}`
        : `HIGHWAY PATROL · ${unitNumber}`;
    ctx.fillText(subLabel, 190, 98);

    // High-vis rear quarter dial "911"
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('911', 456, 70);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return this.trackTex(tex);
  }

  private createRearBattenburgTexture(
    archetype: PoliceVehicleType,
    unitNumber: string,
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#0E1422';
    ctx.fillRect(0, 0, 256, 128);

    // Diagonal high-visibility safety chevrons along lower strip
    const stripeW = 24;
    for (let x = -64; x < 320; x += stripeW * 2) {
      ctx.fillStyle = archetype === 'police-interceptor' ? '#2563EB' : '#FACC15';
      ctx.beginPath();
      ctx.moveTo(x, 128);
      ctx.lineTo(x + stripeW, 128);
      ctx.lineTo(x + stripeW + 26, 76);
      ctx.lineTo(x + 26, 76);
      ctx.closePath();
      ctx.fill();
    }

    // Crisp POLICE text on trunk/tailgate
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      archetype === 'police-interceptor' ? 'INTERCEPTOR' : 'POLICE',
      128,
      36,
    );

    ctx.fillStyle = '#93C5FD';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`UNIT ${unitNumber}`, 128, 62);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return this.trackTex(tex);
  }

  private createHoodBadgeTexture(
    archetype: PoliceVehicleType,
    unitNumber: string,
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle =
      archetype === 'police-interceptor' ? '#0C111C' : '#0F172A';
    ctx.fillRect(0, 0, 256, 256);

    // Center racing/patrol twin stripes
    ctx.fillStyle = archetype === 'police-interceptor' ? '#2563EB' : '#F8FAFC';
    ctx.fillRect(96, 0, 24, 256);
    ctx.fillRect(136, 0, 24, 256);

    // Roof/Hood unit ID & POLICE text
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POLICE', 128, 92);

    ctx.fillStyle = '#F59E0B';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(unitNumber, 128, 170);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return this.trackTex(tex);
  }

  /**
   * Extrudes a sculpted 2D side-profile along X so the vehicle faces -Z
   * with authentic sloped hoods, raked windshields, and fastback/SUV rooflines.
   */
  private createSculptedProfileHull(
    cacheKey: string,
    points: [number, number][],
    width: number,
    bevel = 0.08,
  ): THREE.BufferGeometry {
    return this.cachedGeo(`hull_${cacheKey}`, () => {
      const shape = new THREE.Shape();
      shape.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i += 1) {
        shape.lineTo(points[i][0], points[i][1]);
      }
      shape.closePath();

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: width - bevel * 2,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel * 0.72,
        bevelSegments: 3,
        curveSegments: 8,
      });
      geo.translate(0, 0, -(width - bevel * 2) * 0.5);
      geo.rotateY(-Math.PI / 2);
      geo.computeVertexNormals();
      return geo;
    });
  }

  private buildWheelAssembly(
    radius: number,
    width: number,
    archetype: PoliceVehicleType,
  ): THREE.Group {
    const wheelGroup = new THREE.Group();

    const tireMat = this.cachedMat(
      'wheel_tire',
      () =>
        new THREE.MeshStandardMaterial({
          color: 0x101318,
          roughness: 0.88,
          metalness: 0.06,
        }),
    );
    const rimMat = this.cachedMat(
      `wheel_rim_${archetype === 'police-suv' ? 'suv' : 'std'}`,
      () =>
        new THREE.MeshStandardMaterial({
          color: archetype === 'police-suv' ? 0x2a313d : 0xcbd5e1,
          roughness: archetype === 'police-suv' ? 0.42 : 0.24,
          metalness: 0.85,
        }),
    );
    const hubMat = this.cachedMat(
      `wheel_hub_${archetype === 'police-interceptor' ? 'int' : 'std'}`,
      () =>
        new THREE.MeshStandardMaterial({
          color: archetype === 'police-interceptor' ? 0xe11d48 : 0xd4d4d8,
          roughness: 0.26,
          metalness: 0.88,
        }),
    );

    const wKey = `${radius.toFixed(2)}_${width.toFixed(2)}`;
    const tireGeo = this.cachedGeo(`wheel_tire_g_${wKey}`, () => {
      const g = new THREE.CylinderGeometry(radius, radius, width, 18);
      g.rotateZ(Math.PI / 2);
      return g;
    });
    wheelGroup.add(new THREE.Mesh(tireGeo, tireMat));

    const rimGeo = this.cachedGeo(`wheel_rim_g_${wKey}`, () => {
      const g = new THREE.CylinderGeometry(
        radius * 0.68,
        radius * 0.68,
        width + 0.014,
        14,
      );
      g.rotateZ(Math.PI / 2);
      return g;
    });
    wheelGroup.add(new THREE.Mesh(rimGeo, rimMat));

    const spokeGeo = this.cachedGeo(
      `wheel_spoke_g_${wKey}`,
      () => new THREE.BoxGeometry(width + 0.022, radius * 1.18, radius * 0.14),
    );
    for (let s = 0; s < 3; s += 1) {
      const spoke = new THREE.Mesh(spokeGeo, hubMat);
      spoke.rotation.x = (s * Math.PI) / 3;
      wheelGroup.add(spoke);
    }

    const capGeo = this.cachedGeo(`wheel_cap_g_${wKey}`, () => {
      const g = new THREE.CylinderGeometry(
        radius * 0.2,
        radius * 0.2,
        width + 0.026,
        12,
      );
      g.rotateZ(Math.PI / 2);
      return g;
    });
    wheelGroup.add(new THREE.Mesh(capGeo, hubMat));

    return wheelGroup;
  }

  public buildVehicle(
    archetype: PoliceVehicleType,
    unitIndex: number,
  ): BuiltPoliceVehicle {
    const unitNumber = String((unitIndex % 9) + 1).padStart(2, '0');
    const root = new THREE.Group();
    root.name = `Police_${archetype}_${unitNumber}`;

    const isSuv = archetype === 'police-suv';
    const isInterceptor = archetype === 'police-interceptor';

    const width = isSuv ? 2.12 : isInterceptor ? 2.08 : 1.98;
    const length = isSuv ? 5.1 : isInterceptor ? 4.86 : 4.66;

    // Shared PBR materials with clear roughness/metalness contrast
    const primaryPaintMat = this.cachedMat(
      `primaryPaint_${isInterceptor ? 'int' : 'std'}`,
      () =>
        new THREE.MeshPhysicalMaterial({
          color: isInterceptor ? 0x0d121d : 0x111724,
          roughness: isInterceptor ? 0.34 : 0.22,
          metalness: isInterceptor ? 0.55 : 0.42,
          clearcoat: isInterceptor ? 0.6 : 0.95,
          clearcoatRoughness: 0.12,
        }),
    );

    const whiteDoorMat = this.cachedMat(
      'whiteDoor',
      () =>
        new THREE.MeshPhysicalMaterial({
          color: 0xf4f7fb,
          roughness: 0.22,
          metalness: 0.18,
          clearcoat: 0.92,
          clearcoatRoughness: 0.1,
        }),
    );

    const glassMat = this.cachedMat(
      'glass',
      () =>
        new THREE.MeshPhysicalMaterial({
          color: 0x09111d,
          roughness: 0.08,
          metalness: 0.85,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
        }),
    );

    const trimMat = this.cachedMat(
      'trim',
      () =>
        new THREE.MeshStandardMaterial({
          color: 0x1a1f2b,
          roughness: 0.68,
          metalness: 0.36,
        }),
    );

    const steelMat = this.cachedMat(
      'steel',
      () =>
        new THREE.MeshStandardMaterial({
          color: 0x3b4454,
          roughness: 0.3,
          metalness: 0.88,
        }),
    );

    const headlightMat = this.cachedMat(
      'headlight',
      () =>
        new THREE.MeshStandardMaterial({
          color: 0xf0f9ff,
          emissive: 0xdbeafe,
          emissiveIntensity: 3.4,
          roughness: 0.12,
        }),
    );

    const taillightMat = this.cachedMat(
      'taillight',
      () =>
        new THREE.MeshStandardMaterial({
          color: 0xff2238,
          emissive: 0xe11d48,
          emissiveIntensity: 2.8,
          roughness: 0.18,
        }),
    );

    // Independent per-vehicle emergency strobe materials so every unit flashes authentically
    const redLightMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff1e38,
        emissive: 0xff112b,
        emissiveIntensity: 5.5,
        roughness: 0.12,
      }),
    );
    const blueLightMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1d7bff,
        emissive: 0x1d6bff,
        emissiveIntensity: 5.5,
        roughness: 0.12,
      }),
    );
    const whiteStrobeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xf8fafc,
        emissiveIntensity: 3.5,
        roughness: 0.1,
      }),
    );

    const sideTex = this.createSideLiveryTexture(archetype, unitNumber);
    const sideLiveryMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: sideTex,
        roughness: 0.28,
        metalness: 0.22,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );

    const rearTex = this.createRearBattenburgTexture(archetype, unitNumber);
    const rearLiveryMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: rearTex,
        roughness: 0.34,
        metalness: 0.2,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );

    const hoodTex = this.createHoodBadgeTexture(archetype, unitNumber);
    const hoodDecalMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: hoodTex,
        roughness: 0.3,
        metalness: 0.22,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );

    // Contact shadow plane (grounded at y = 0.03)
    const shadowGeo = this.trackGeo(
      new THREE.PlaneGeometry(width * 1.28, length * 1.16),
    );
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.shadowTexture,
        transparent: true,
        depthWrite: false,
        opacity: 0.78,
      }),
    );
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.y = 0.035;
    root.add(shadowMesh);

    // Subtle red/blue emergency ground sheen reflection under/around the cruiser
    const groundGlowGeo = this.trackGeo(
      new THREE.PlaneGeometry(width * 2.5, length * 1.45),
    );
    groundGlowGeo.rotateX(-Math.PI / 2);
    const groundGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.groundGlowTexture,
        color: 0x2563eb,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const groundGlow = new THREE.Mesh(groundGlowGeo, groundGlowMat);
    groundGlow.position.y = 0.05;
    root.add(groundGlow);

    // -----------------------------------------------------------------------
    // ARCHETYPE-SPECIFIC SCULPTED 3D BODY HULLS (ExtrudeGeometry silhouettes)
    // Shape X: negative = front (-Z after rotation), positive = rear (+Z)
    // -----------------------------------------------------------------------
    let lightbarY = 1.88;
    let lightbarZ = -0.1;
    let wheelRadius = 0.42;
    let wheelWidth = 0.29;
    let wheelZPositions: [number, number] = [-1.52, 1.5];

    if (isSuv) {
      // 1. POLICE PURSUIT SUV — High-clearance tactical interceptor utility
      const suvProfile: [number, number][] = [
        [-2.52, 0.44],
        [-2.48, 0.96],
        [-2.26, 1.12],
        [-1.18, 1.18],
        [-0.74, 1.78],
        [1.92, 1.78],
        [2.32, 1.24],
        [2.48, 1.02],
        [2.52, 0.48],
      ];
      const hullGeo = this.createSculptedProfileHull(
        'suv',
        suvProfile,
        width * 0.96,
        0.09,
      );
      const hull = new THREE.Mesh(hullGeo, primaryPaintMat);
      hull.castShadow = true;
      hull.receiveShadow = true;
      root.add(hull);

      // Contrast white center cabin / doors band
      const cabinBandGeo = this.trackGeo(
        new THREE.BoxGeometry(width * 0.985, 0.64, 2.28),
      );
      const cabinBand = new THREE.Mesh(cabinBandGeo, whiteDoorMat);
      cabinBand.position.set(0, 0.84, 0.04);
      root.add(cabinBand);

      // Tinted wraparound windshield + side greenhouse
      const glassGeo = this.trackGeo(
        new THREE.BoxGeometry(width * 0.88, 0.54, 2.75),
      );
      const glass = new THREE.Mesh(glassGeo, glassMat);
      glass.position.set(0, 1.46, 0.52);
      root.add(glass);

      const windshieldGeo = this.trackGeo(
        new THREE.BoxGeometry(width * 0.84, 0.62, 0.08),
      );
      const windshield = new THREE.Mesh(windshieldGeo, glassMat);
      windshield.position.set(0, 1.46, -0.96);
      windshield.rotation.x = -0.58;
      root.add(windshield);

      // Heavy steel tubular tactical front push-bumper (ram bar)
      const ramGroup = new THREE.Group();
      const uprightGeo = this.trackGeo(
        new THREE.BoxGeometry(0.11, 0.68, 0.24),
      );
      [-0.46, 0.46].forEach((rx) => {
        const up = new THREE.Mesh(uprightGeo, steelMat);
        up.position.set(rx, 0.72, -length * 0.5 - 0.1);
        ramGroup.add(up);
      });
      const crossBarGeo = this.trackGeo(
        new THREE.CylinderGeometry(0.042, 0.042, 1.56, 10),
      );
      crossBarGeo.rotateZ(Math.PI / 2);
      [0.54, 0.86].forEach((cy) => {
        const bar = new THREE.Mesh(crossBarGeo, steelMat);
        bar.position.set(0, cy, -length * 0.5 - 0.16);
        ramGroup.add(bar);
      });
      root.add(ramGroup);

      // Roof rails + subtle roof police decal
      const railGeo = this.trackGeo(new THREE.BoxGeometry(0.06, 0.07, 2.35));
      [-0.78, 0.78].forEach((rx) => {
        const rail = new THREE.Mesh(railGeo, trimMat);
        rail.position.set(rx, 1.84, 0.55);
        root.add(rail);
      });

      const roofDecalGeo = this.trackGeo(new THREE.PlaneGeometry(1.32, 1.55));
      roofDecalGeo.rotateX(-Math.PI / 2);
      const roofDecal = new THREE.Mesh(roofDecalGeo, hoodDecalMat);
      roofDecal.position.set(0, 1.855, 0.82);
      root.add(roofDecal);

      // Side POLICE livery decals on left & right doors
      const sidePanelGeo = this.trackGeo(new THREE.PlaneGeometry(2.85, 0.74));
      const leftPanel = new THREE.Mesh(sidePanelGeo, sideLiveryMat);
      leftPanel.position.set(-width * 0.498, 0.84, 0.08);
      leftPanel.rotation.y = -Math.PI / 2;
      root.add(leftPanel);

      const rightPanel = new THREE.Mesh(sidePanelGeo, sideLiveryMat);
      rightPanel.position.set(width * 0.498, 0.84, 0.08);
      rightPanel.rotation.y = Math.PI / 2;
      root.add(rightPanel);

      // Rear tailgate high-vis chevrons
      const rearPanelGeo = this.trackGeo(new THREE.PlaneGeometry(1.74, 0.68));
      const rearPanel = new THREE.Mesh(rearPanelGeo, rearLiveryMat);
      rearPanel.position.set(0, 0.86, length * 0.5 + 0.02);
      root.add(rearPanel);

      // Headlights & Taillights
      const headGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 0.16, 0.08));
      [-0.74, 0.74].forEach((hx) => {
        const hl = new THREE.Mesh(headGeo, headlightMat);
        hl.position.set(hx, 0.94, -length * 0.5 - 0.01);
        root.add(hl);
      });
      const tailGeo = this.trackGeo(new THREE.BoxGeometry(0.36, 0.28, 0.08));
      [-0.82, 0.82].forEach((tx) => {
        const tl = new THREE.Mesh(tailGeo, taillightMat);
        tl.position.set(tx, 1.02, length * 0.5 + 0.01);
        root.add(tl);
      });

      lightbarY = 1.9;
      lightbarZ = -0.18;
      wheelRadius = 0.44;
      wheelWidth = 0.3;
      wheelZPositions = [-1.54, 1.56];
    } else if (isInterceptor) {
      // 3. POLICE INTERCEPTOR — Aggressive angular wedge hyper-pursuit supercar
      const interceptorProfile: [number, number][] = [
        [-2.42, 0.24],
        [-2.36, 0.54],
        [-1.84, 0.74],
        [-1.08, 0.84],
        [-0.36, 1.18],
        [0.72, 1.16],
        [1.82, 0.88],
        [2.38, 0.78],
        [2.42, 0.3],
      ];
      const hullGeo = this.createSculptedProfileHull(
        'interceptor',
        interceptorProfile,
        width * 0.96,
        0.07,
      );
      const hull = new THREE.Mesh(hullGeo, primaryPaintMat);
      hull.castShadow = true;
      hull.receiveShadow = true;
      root.add(hull);

      // Front aero splitter & dive canards
      const splitterGeo = this.trackGeo(
        new THREE.BoxGeometry(width * 1.04, 0.07, 0.52),
      );
      const splitter = new THREE.Mesh(splitterGeo, trimMat);
      splitter.position.set(0, 0.24, -length * 0.5 + 0.14);
      root.add(splitter);

      // Teardrop smoked fighter-jet canopy
      const canopyGeo = this.trackGeo(
        new THREE.BoxGeometry(width * 0.76, 0.36, 1.88),
      );
      const canopy = new THREE.Mesh(canopyGeo, glassMat);
      canopy.position.set(0, 1.04, 0.14);
      root.add(canopy);

      // Twin-plane active carbon rear wing
      const wingBladeGeo = this.trackGeo(
        new THREE.BoxGeometry(width * 1.02, 0.06, 0.34),
      );
      const wingBlade = new THREE.Mesh(wingBladeGeo, trimMat);
      wingBlade.position.set(0, 1.16, length * 0.5 - 0.24);
      wingBlade.rotation.x = 0.14;
      root.add(wingBlade);

      const pylonGeo = this.trackGeo(new THREE.BoxGeometry(0.06, 0.34, 0.22));
      [-0.64, 0.64].forEach((px) => {
        const pylon = new THREE.Mesh(pylonGeo, steelMat);
        pylon.position.set(px, 0.98, length * 0.5 - 0.26);
        root.add(pylon);
      });

      // Side INTERCEPTOR livery decals
      const sidePanelGeo = this.trackGeo(new THREE.PlaneGeometry(2.6, 0.52));
      const leftPanel = new THREE.Mesh(sidePanelGeo, sideLiveryMat);
      leftPanel.position.set(-width * 0.492, 0.58, 0.02);
      leftPanel.rotation.y = -Math.PI / 2;
      root.add(leftPanel);

      const rightPanel = new THREE.Mesh(sidePanelGeo, sideLiveryMat);
      rightPanel.position.set(width * 0.492, 0.58, 0.02);
      rightPanel.rotation.y = Math.PI / 2;
      root.add(rightPanel);

      // Hood police stripe decal
      const hoodDecalGeo = this.trackGeo(new THREE.PlaneGeometry(1.18, 1.2));
      hoodDecalGeo.rotateX(-Math.PI / 2);
      const hoodDecal = new THREE.Mesh(hoodDecalGeo, hoodDecalMat);
      hoodDecal.position.set(0, 0.79, -1.48);
      hoodDecal.rotation.x = -Math.PI / 2 + 0.14;
      root.add(hoodDecal);

      // Rear INTERCEPTOR fascia + full-width crimson LED lightblade
      const rearPanelGeo = this.trackGeo(new THREE.PlaneGeometry(1.68, 0.42));
      const rearPanel = new THREE.Mesh(rearPanelGeo, rearLiveryMat);
      rearPanel.position.set(0, 0.54, length * 0.5 + 0.015);
      root.add(rearPanel);

      const lightBladeGeo = this.trackGeo(
        new THREE.BoxGeometry(width * 0.88, 0.075, 0.08),
      );
      const lightBlade = new THREE.Mesh(lightBladeGeo, taillightMat);
      lightBlade.position.set(0, 0.78, length * 0.5 + 0.01);
      root.add(lightBlade);

      // Aggressive V-slit LED headlights
      const headGeo = this.trackGeo(new THREE.BoxGeometry(0.46, 0.09, 0.12));
      [-0.72, 0.72].forEach((hx) => {
        const hl = new THREE.Mesh(headGeo, headlightMat);
        hl.position.set(hx, 0.54, -length * 0.5 + 0.04);
        root.add(hl);
      });

      lightbarY = 1.26;
      lightbarZ = 0.04;
      wheelRadius = 0.37;
      wheelWidth = 0.32;
      wheelZPositions = [-1.46, 1.44];
    } else {
      // 2. POLICE SPORTS CAR — Wide fastback highway patrol coupe
      const sportsProfile: [number, number][] = [
        [-2.32, 0.28],
        [-2.28, 0.66],
        [-1.72, 0.84],
        [-0.95, 0.92],
        [-0.32, 1.28],
        [0.86, 1.26],
        [1.76, 0.96],
        [2.28, 0.86],
        [2.32, 0.34],
      ];
      const hullGeo = this.createSculptedProfileHull(
        'sports',
        sportsProfile,
        width * 0.95,
        0.08,
      );
      const hull = new THREE.Mesh(hullGeo, primaryPaintMat);
      hull.castShadow = true;
      hull.receiveShadow = true;
      root.add(hull);

      // White patrol center doors
      const doorBandGeo = this.trackGeo(
        new THREE.BoxGeometry(width * 0.97, 0.5, 2.02),
      );
      const doorBand = new THREE.Mesh(doorBandGeo, whiteDoorMat);
      doorBand.position.set(0, 0.64, 0.02);
      root.add(doorBand);

      // Fastback tinted greenhouse
      const glassGeo = this.trackGeo(
        new THREE.BoxGeometry(width * 0.8, 0.38, 1.98),
      );
      const glass = new THREE.Mesh(glassGeo, glassMat);
      glass.position.set(0, 1.12, 0.22);
      root.add(glass);

      // Sport GT rear spoiler
      const spoilerGeo = this.trackGeo(
        new THREE.BoxGeometry(width * 0.94, 0.06, 0.28),
      );
      const spoiler = new THREE.Mesh(spoilerGeo, trimMat);
      spoiler.position.set(0, 1.14, length * 0.5 - 0.22);
      root.add(spoiler);
      const strutGeo = this.trackGeo(new THREE.BoxGeometry(0.06, 0.26, 0.16));
      [-0.58, 0.58].forEach((sx) => {
        const strut = new THREE.Mesh(strutGeo, trimMat);
        strut.position.set(sx, 0.98, length * 0.5 - 0.22);
        root.add(strut);
      });

      // Side HIGHWAY PATROL decals
      const sidePanelGeo = this.trackGeo(new THREE.PlaneGeometry(2.5, 0.56));
      const leftPanel = new THREE.Mesh(sidePanelGeo, sideLiveryMat);
      leftPanel.position.set(-width * 0.49, 0.64, 0.04);
      leftPanel.rotation.y = -Math.PI / 2;
      root.add(leftPanel);

      const rightPanel = new THREE.Mesh(sidePanelGeo, sideLiveryMat);
      rightPanel.position.set(width * 0.49, 0.64, 0.04);
      rightPanel.rotation.y = Math.PI / 2;
      root.add(rightPanel);

      // Hood & Rear decals
      const hoodDecalGeo = this.trackGeo(new THREE.PlaneGeometry(1.16, 1.18));
      hoodDecalGeo.rotateX(-Math.PI / 2);
      const hoodDecal = new THREE.Mesh(hoodDecalGeo, hoodDecalMat);
      hoodDecal.position.set(0, 0.89, -1.36);
      hoodDecal.rotation.x = -Math.PI / 2 + 0.12;
      root.add(hoodDecal);

      const rearPanelGeo = this.trackGeo(new THREE.PlaneGeometry(1.62, 0.46));
      const rearPanel = new THREE.Mesh(rearPanelGeo, rearLiveryMat);
      rearPanel.position.set(0, 0.58, length * 0.5 + 0.015);
      root.add(rearPanel);

      // Dual Headlights & Taillights
      const headGeo = this.trackGeo(new THREE.BoxGeometry(0.4, 0.12, 0.1));
      [-0.68, 0.68].forEach((hx) => {
        const hl = new THREE.Mesh(headGeo, headlightMat);
        hl.position.set(hx, 0.64, -length * 0.5 + 0.02);
        root.add(hl);
      });
      const tailGeo = this.trackGeo(new THREE.BoxGeometry(0.46, 0.13, 0.08));
      [-0.66, 0.66].forEach((tx) => {
        const tl = new THREE.Mesh(tailGeo, taillightMat);
        tl.position.set(tx, 0.78, length * 0.5 + 0.01);
        root.add(tl);
      });

      lightbarY = 1.35;
      lightbarZ = 0.08;
      wheelRadius = 0.37;
      wheelWidth = 0.29;
      wheelZPositions = [-1.42, 1.42];
    }

    // -----------------------------------------------------------------------
    // ROOF AERODYNAMIC RED/BLUE EMERGENCY LIGHTBAR + GRILLE & REAR STROBES
    // -----------------------------------------------------------------------
    const barWidth = isSuv ? 1.34 : 1.12;
    const barHeight = isInterceptor ? 0.09 : 0.12;

    const barBaseGeo = this.trackGeo(
      new THREE.BoxGeometry(barWidth, barHeight * 0.55, 0.24),
    );
    const barBase = new THREE.Mesh(barBaseGeo, trimMat);
    barBase.position.set(0, lightbarY - 0.02, lightbarZ);
    root.add(barBase);

    const lensGeo = this.trackGeo(
      new THREE.BoxGeometry(barWidth * 0.41, barHeight, 0.22),
    );
    const redPod = new THREE.Mesh(lensGeo, redLightMat);
    redPod.position.set(-barWidth * 0.27, lightbarY + 0.03, lightbarZ);
    root.add(redPod);

    const bluePod = new THREE.Mesh(lensGeo, blueLightMat);
    bluePod.position.set(barWidth * 0.27, lightbarY + 0.03, lightbarZ);
    root.add(bluePod);

    const centerPodGeo = this.trackGeo(
      new THREE.BoxGeometry(barWidth * 0.14, barHeight * 0.9, 0.22),
    );
    const centerPod = new THREE.Mesh(centerPodGeo, whiteStrobeMat);
    centerPod.position.set(0, lightbarY + 0.03, lightbarZ);
    root.add(centerPod);

    // Front grille & rear deck auxiliary red/blue LED strobes
    const auxGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 0.06, 0.06));
    const frontRed = new THREE.Mesh(auxGeo, redLightMat);
    frontRed.position.set(-0.28, isSuv ? 0.88 : 0.54, -length * 0.5 - 0.02);
    root.add(frontRed);

    const frontBlue = new THREE.Mesh(auxGeo, blueLightMat);
    frontBlue.position.set(0.28, isSuv ? 0.88 : 0.54, -length * 0.5 - 0.02);
    root.add(frontBlue);

    const rearRed = new THREE.Mesh(auxGeo, redLightMat);
    rearRed.position.set(-0.34, isSuv ? 1.56 : 0.96, length * 0.5 - 0.14);
    root.add(rearRed);

    const rearBlue = new THREE.Mesh(auxGeo, blueLightMat);
    rearBlue.position.set(0.34, isSuv ? 1.56 : 0.96, length * 0.5 - 0.14);
    root.add(rearBlue);

    // Volumetric additive lightbar glow halos (visible from all camera angles)
    const haloGeo = this.trackGeo(new THREE.PlaneGeometry(0.95, 0.95));
    const redHaloMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.haloTexture,
        color: 0xff223c,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const blueHaloMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.haloTexture,
        color: 0x2288ff,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

    const redHaloFront = new THREE.Mesh(haloGeo, redHaloMat);
    redHaloFront.position.set(-barWidth * 0.27, lightbarY + 0.06, lightbarZ);
    root.add(redHaloFront);

    const redHaloSide = new THREE.Mesh(haloGeo, redHaloMat);
    redHaloSide.position.set(-barWidth * 0.27, lightbarY + 0.06, lightbarZ);
    redHaloSide.rotation.y = Math.PI / 2;
    root.add(redHaloSide);

    const blueHaloFront = new THREE.Mesh(haloGeo, blueHaloMat);
    blueHaloFront.position.set(barWidth * 0.27, lightbarY + 0.06, lightbarZ);
    root.add(blueHaloFront);

    const blueHaloSide = new THREE.Mesh(haloGeo, blueHaloMat);
    blueHaloSide.position.set(barWidth * 0.27, lightbarY + 0.06, lightbarZ);
    blueHaloSide.rotation.y = Math.PI / 2;
    root.add(blueHaloSide);

    // -----------------------------------------------------------------------
    // 4 SPINNING WHEEL ASSEMBLIES (grounded flush at y = wheelRadius)
    // -----------------------------------------------------------------------
    const wheels: THREE.Object3D[] = [];
    const halfTrackX = width * 0.47;
    for (const wz of wheelZPositions) {
      for (const sx of [-halfTrackX, halfTrackX]) {
        const w = this.buildWheelAssembly(wheelRadius, wheelWidth, archetype);
        w.position.set(sx, wheelRadius, wz);
        root.add(w);
        wheels.push(w);
      }
    }

    return {
      group: root,
      archetype,
      widthM: width,
      lengthM: length,
      wheels,
      redLightMats: [redLightMat],
      blueLightMats: [blueLightMat],
      whiteStrobeMat,
      redHaloMat,
      blueHaloMat,
      groundGlowMat,
    };
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
    this.geometries.clear();
    this.materials.clear();
    this.textures.clear();
    this.geoCache.clear();
    this.matCache.clear();
    this.texCache.clear();
  }
}
