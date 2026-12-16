import * as THREE from 'three';
import { getBikeLightingAudioConfig } from '../data/bikeLightingAudioConfig';
import type {
  BikeCustomization,
  BikeLivery,
  MotorcycleSpec,
} from '../types/game';
import {
  buildIndicatorPod,
  buildWheelAssembly,
  createLoftedSurface,
  createMotorcycleMaterials,
  getSoftLightHaloTexture,
  type BuiltMotorcycleParts,
  type FlightBikeAnimHandles,
  type FlightPodHandle,
  type MotorcycleKinematicsMetrics,
  type MotorcycleMaterialSet,
} from './MotorcycleGeometryBuilder';
import {
  createBrushedTitaniumTextures,
  createForgedCarbonSurfaceTextures,
  createMetallicFlakeRoughnessMap,
  createSlottedBrakeRotorTexture,
  createUnderglowPoolTexture,
} from './PremiumSurfaceMaterials';

interface CockpitTheme {
  modelLabel: string;
  accentHex: string;
  secondaryHex: string;
  maxSpeedLabel: string;
  nosSpeedLabel: string;
}

function createFuturisticCockpitTexture(theme: CockpitTheme): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#050811';
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = `${theme.accentHex}26`;
    ctx.lineWidth = 1.5;
    for (let x = 0; x <= 512; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    for (let y = 0; y <= 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }

    ctx.strokeStyle = theme.accentHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 492, 236);

    ctx.beginPath();
    ctx.arc(256, 152, 86, Math.PI * 1.08, Math.PI * 1.92);
    ctx.strokeStyle = theme.secondaryHex;
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(256, 152, 74, Math.PI * 1.15, Math.PI * 1.82);
    ctx.strokeStyle = theme.accentHex;
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = theme.accentHex;
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(theme.modelLabel, 256, 42);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 54px monospace';
    ctx.fillText('8-SPD', 256, 154);

    ctx.fillStyle = theme.accentHex;
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`CRUISE ${theme.maxSpeedLabel} · NOS ${theme.nosSpeedLabel}`, 256, 214);

    ctx.fillStyle = theme.accentHex;
    for (let i = 0; i < 6; i += 1) {
      ctx.fillRect(28, 72 + i * 24, 54 - i * 4, 14);
      ctx.fillRect(430 + i * 4, 72 + i * 24, 54 - i * 4, 14);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPlasmaMaterial(
  hex: string,
  emissiveIntensity = 4.2,
  opacity = 1,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    emissive: new THREE.Color(hex),
    emissiveIntensity,
    roughness: 0.12,
    metalness: 0.2,
    transparent: opacity < 1,
    opacity,
  });
}

function createAdditiveThrusterPlume(
  hex: string,
  radius: number,
  length: number,
): { group: THREE.Group; cone: THREE.Mesh; mat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(hex),
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const coneGeo = new THREE.ConeGeometry(radius, length, 14, 1, true);
  coneGeo.rotateX(Math.PI / 2);
  coneGeo.translate(0, 0, length * 0.5);
  const cone = new THREE.Mesh(coneGeo, mat);

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreGeo = new THREE.ConeGeometry(radius * 0.48, length * 0.65, 10);
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.translate(0, 0, length * 0.32);
  const core = new THREE.Mesh(coreGeo, coreMat);
  cone.add(core);
  group.add(cone);

  return { group, cone, mat };
}

/**
 * Extrudes a 2D polygon defined in bike side-view coordinates [zWorld, yWorld]
 * along the lateral X axis, centered around X=0.
 */
function createSideExtrudedGeometry(
  pointsZY: ReadonlyArray<[number, number]>,
  thickness: number,
  bevelSize = 0.005,
  bevelThickness = 0.005,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pointsZY[0][0], pointsZY[0][1]);
  for (let i = 1; i < pointsZY.length; i += 1) {
    shape.lineTo(pointsZY[i][0], pointsZY[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevelSize > 0,
    bevelSize,
    bevelThickness,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -thickness * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Extrudes a 2D polygon defined in bike top-view coordinates [xWorld, zWorld]
 * along the vertical Y axis, centered around Y=0.
 */
function createTopExtrudedGeometry(
  pointsXZ: ReadonlyArray<[number, number]>,
  thickness: number,
  bevelSize = 0.004,
  bevelThickness = 0.004,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pointsXZ[0][0], pointsXZ[0][1]);
  for (let i = 1; i < pointsXZ.length; i += 1) {
    shape.lineTo(pointsXZ[i][0], pointsXZ[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevelSize > 0,
    bevelSize,
    bevelThickness,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -thickness * 0.5);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Wraps an extruded side-view geometry in a pivot at (x, pivotY, pivotZ) so rotations
 * happen around the panel's attachment seam rather than world origin.
 */
function createPivotedSidePanel(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  opts: {
    x: number;
    pivotY: number;
    pivotZ?: number;
    rotY?: number;
    rotZ?: number;
    scale?: [number, number, number];
    castShadow?: boolean;
  },
): THREE.Group {
  const pivot = new THREE.Group();
  const pz = opts.pivotZ ?? 0;
  pivot.position.set(opts.x, opts.pivotY, pz);
  pivot.rotation.set(0, opts.rotY ?? 0, opts.rotZ ?? 0);
  if (opts.scale) {
    pivot.scale.set(...opts.scale);
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, -opts.pivotY, -pz);
  mesh.castShadow = opts.castShadow ?? false;
  pivot.add(mesh);
  return pivot;
}

/**
 * Builds an illuminated 3D ribbon strip along a 3D CatmullRomCurve3.
 */
function createGlowingTubeRibbon(
  points: THREE.Vector3[],
  radius: number,
  mat: THREE.Material,
  tubularSegments = 20,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, 8, false);
  return new THREE.Mesh(geo, mat);
}

/**
 * Builds a deeply recessed, multi-layered circular/oval VTOL turbine bay with housing,
 * inner stator compressor blades, central hub cone, and glowing plasma perimeter torus.
 */
function buildDuctedTurbineCore(params: {
  radius: number;
  depth: number;
  bladeCount: number;
  housingMat: THREE.Material;
  bladeMat: THREE.Material;
  coreMat: THREE.Material;
  glowMat: THREE.Material;
}): THREE.Group {
  const { radius, depth, bladeCount, housingMat, bladeMat, coreMat, glowMat } = params;
  const turbine = new THREE.Group();

  // Outer machined shroud ring
  const outerBezel = new THREE.Mesh(
    new THREE.TorusGeometry(radius, radius * 0.14, 14, 36),
    housingMat,
  );
  outerBezel.rotation.y = Math.PI / 2;
  outerBezel.castShadow = true;
  turbine.add(outerBezel);

  // Dark recessed intake barrel
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.94, radius * 0.88, depth, 28, 1, true),
    coreMat,
  );
  barrel.rotation.z = Math.PI / 2;
  turbine.add(barrel);

  // Inner backing disc so it is 100% solid & never see-through
  const backDisc = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 0.9, 28),
    coreMat,
  );
  backDisc.rotation.y = Math.PI / 2;
  backDisc.position.x = -depth * 0.35;
  turbine.add(backDisc);

  // Outer glowing plasma ring nested inside shroud
  const neonOuter = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.86, radius * 0.055, 10, 36),
    glowMat,
  );
  neonOuter.rotation.y = Math.PI / 2;
  neonOuter.position.x = depth * 0.2;
  turbine.add(neonOuter);

  // Inner glowing hub ring
  const neonInner = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.34, radius * 0.04, 8, 24),
    glowMat,
  );
  neonInner.rotation.y = Math.PI / 2;
  neonInner.position.x = depth * 0.24;
  turbine.add(neonInner);

  // Central machined spinner cone
  const spinner = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 0.28, depth * 0.78, 16),
    housingMat,
  );
  spinner.rotation.z = -Math.PI / 2;
  spinner.position.x = depth * 0.1;
  turbine.add(spinner);

  // Radial compressor stator blades
  const bladeGeo = new THREE.BoxGeometry(depth * 0.35, radius * 0.5, radius * 0.075);
  for (let i = 0; i < bladeCount; i += 1) {
    const angle = (i / bladeCount) * Math.PI * 2;
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.set(
      depth * 0.02,
      Math.cos(angle) * radius * 0.56,
      Math.sin(angle) * radius * 0.56,
    );
    blade.rotation.x = angle;
    blade.rotation.y = 0.42;
    turbine.add(blade);
  }

  return turbine;
}

function addWheelBrakeDiscsAndGlow(params: {
  wheelSpin: THREE.Group;
  outerRadius: number;
  tireWidth: number;
  isFront: boolean;
  mats: MotorcycleMaterialSet;
  accentHex: string;
  brakeGlowHex: string;
  carrierMat: THREE.Material;
  addIlluminatedWheelRing: boolean;
  wheelGlowMats: THREE.MeshStandardMaterial[];
  brakeRotorGlowMats: THREE.MeshStandardMaterial[];
}): void {
  const {
    wheelSpin,
    outerRadius,
    tireWidth,
    isFront,
    mats,
    accentHex,
    brakeGlowHex,
    carrierMat,
    addIlluminatedWheelRing,
    wheelGlowMats,
    brakeRotorGlowMats,
  } = params;
  const discRadius = isFront ? outerRadius * 0.62 : outerRadius * 0.53;
  const hubOffsetX = tireWidth * 0.5 + 0.015;
  const sides = isFront ? [-1, 1] : [1];
  const rotorOuterGlowMat = createPlasmaMaterial(brakeGlowHex, 0.85);
  const rotorInnerGlowMat = createPlasmaMaterial(brakeGlowHex, 0.68);
  brakeRotorGlowMats.push(rotorOuterGlowMat, rotorInnerGlowMat);

  for (const side of sides) {
    const rotorRing = new THREE.Mesh(
      new THREE.RingGeometry(discRadius * 0.56, discRadius, 40),
      mats.brakeDisc,
    );
    rotorRing.rotation.y = Math.PI / 2;
    rotorRing.position.x = side * hubOffsetX;
    wheelSpin.add(rotorRing);

    // Illuminated outer rotor thermal ring & inner carrier glow ring
    const rotorOuterNeon = new THREE.Mesh(
      new THREE.TorusGeometry(discRadius * 0.965, 0.004, 8, 42),
      rotorOuterGlowMat,
    );
    rotorOuterNeon.rotation.y = Math.PI / 2;
    rotorOuterNeon.position.x = side * (hubOffsetX + side * 0.002);
    wheelSpin.add(rotorOuterNeon);

    const rotorInnerNeon = new THREE.Mesh(
      new THREE.TorusGeometry(discRadius * 0.59, 0.0032, 6, 32),
      rotorInnerGlowMat,
    );
    rotorInnerNeon.rotation.y = Math.PI / 2;
    rotorInnerNeon.position.x = side * (hubOffsetX + side * 0.002);
    wheelSpin.add(rotorInnerNeon);

    const carrier = new THREE.Mesh(
      new THREE.CylinderGeometry(discRadius * 0.56, discRadius * 0.56, 0.012, 20),
      carrierMat,
    );
    carrier.rotation.z = Math.PI / 2;
    carrier.position.x = side * (hubOffsetX - side * 0.004);
    wheelSpin.add(carrier);

    // Floating bobbins around carrier edge
    for (let b = 0; b < 8; b += 1) {
      const ang = (b / 8) * Math.PI * 2;
      const bobbin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0065, 0.0065, 0.014, 8),
        mats.chrome,
      );
      bobbin.rotation.z = Math.PI / 2;
      bobbin.position.set(
        side * hubOffsetX,
        Math.cos(ang) * discRadius * 0.56,
        Math.sin(ang) * discRadius * 0.56,
      );
      wheelSpin.add(bobbin);
    }
  }

  if (addIlluminatedWheelRing) {
    const outerRingMat = createPlasmaMaterial(accentHex, 3.4);
    const innerRingMat = createPlasmaMaterial(accentHex, 2.3);
    wheelGlowMats.push(outerRingMat, innerRingMat);

    const rimRadius = outerRadius * 0.685;
    const innerRimRadius = outerRadius * 0.585;
    for (const side of [-1, 1]) {
      const neonOuter = new THREE.Mesh(
        new THREE.TorusGeometry(rimRadius, 0.0105, 10, 48),
        outerRingMat,
      );
      neonOuter.rotation.y = Math.PI / 2;
      neonOuter.position.x = side * (tireWidth * 0.4);
      wheelSpin.add(neonOuter);

      const neonInner = new THREE.Mesh(
        new THREE.TorusGeometry(innerRimRadius, 0.0045, 8, 40),
        innerRingMat,
      );
      neonInner.rotation.y = Math.PI / 2;
      neonInner.position.x = side * (tireWidth * 0.34);
      wheelSpin.add(neonInner);
    }
  }
}

/**
 * Builds the 3 bespoke, compact-proportioned futuristic flying superbikes matching the visual
 * silhouettes, proportions, colors, and signature aero components for:
 *  - APEX PHANTOM X-600 (Blue & Black stealth delta superbike)
 *  - TITAN AERO X-800 (Silver & Red carapace VTOL superbike)
 *  - KESTREL OMEGA X-1000 (Black, Gold & Violet armored predator superbike)
 */
export function buildFuturisticFlyingMotorcycle(
  spec: MotorcycleSpec,
  livery: BikeLivery,
  mode: 'showroom' | 'racing',
  customization?: BikeCustomization,
): BuiltMotorcycleParts {
  const design = spec.design;
  const mats = createMotorcycleMaterials(livery, design, customization);
  const effectiveSpokeStyle = customization?.rimStyle ?? design.wheels;
  const lightingAudioConfig = getBikeLightingAudioConfig(spec);

  const energyHex =
    customization?.headlightColorHex ||
    spec.flightSpecs?.energySignatureHex ||
    livery.accentHex;

  const isTitan = spec.id === 'titan-aero-x800';
  const isOmega = spec.id === 'kestrel-omega-x1000';

  const frontRadius = 0.308;
  const rearRadius = 0.318;
  const halfWheelbase = design.wheelbaseM * 0.5;
  const frontZ = -halfWheelbase;
  const rearZ = halfWheelbase;
  const steeringHeadZ = frontZ + 0.285;
  const steeringHeadY = 0.855;
  const pivotZ = rearZ - 0.5;
  const pivotY = 0.385;
  const noseTipZ = frontZ - 0.165 * design.noseLengthScale;
  const tailTipZ = rearZ + 0.195 * design.tailLengthScale;

  // Enhance PBR luxury finishes per motorcycle WITHOUT altering silhouettes or colors:
  const flakeRoughnessMap = createMetallicFlakeRoughnessMap();
  const forgedCarbon = createForgedCarbonSurfaceTextures();

  // Upgrade carbon material to true forged chopped carbon weave
  mats.carbon.map = forgedCarbon.map;
  mats.carbon.roughnessMap = forgedCarbon.roughnessMap;
  mats.carbon.bumpMap = forgedCarbon.bumpMap;
  mats.carbon.bumpScale = 0.0038;
  mats.carbon.color.setHex(0xffffff);
  mats.carbon.roughness = 0.36;
  mats.carbon.metalness = 0.32;
  mats.carbon.needsUpdate = true;

  mats.carbonDouble.map = forgedCarbon.map;
  mats.carbonDouble.roughnessMap = forgedCarbon.roughnessMap;
  mats.carbonDouble.bumpMap = forgedCarbon.bumpMap;
  mats.carbonDouble.bumpScale = 0.0038;
  mats.carbonDouble.color.setHex(0xffffff);
  mats.carbonDouble.roughness = 0.36;
  mats.carbonDouble.metalness = 0.32;
  mats.carbonDouble.needsUpdate = true;

  // Upgrade brake disc material with cross-drilled & slotted metallic texture
  mats.brakeDisc.map = createSlottedBrakeRotorTexture();
  mats.brakeDisc.roughness = 0.22;
  mats.brakeDisc.metalness = 0.92;
  mats.brakeDisc.needsUpdate = true;

  // Upgrade crystal optical headlight covers for crisp specular highlights
  mats.headlightGlass.opacity = 0.32;
  mats.headlightGlass.roughness = 0.04;
  mats.headlightGlass.clearcoat = 1.0;
  mats.headlightGlass.clearcoatRoughness = 0.03;

  // Primary bodywork material tuning per bike identity
  if (isTitan) {
    // TITAN AERO X-800: Authentic Brushed Aerospace Titanium Silver (neutral map avoids double-darkening)
    const brushedTi = createBrushedTitaniumTextures('#F6F8FC');
    mats.primaryPaint.map = brushedTi.map;
    mats.primaryPaint.roughnessMap = brushedTi.roughnessMap;
    mats.primaryPaint.bumpMap = brushedTi.bumpMap;
    mats.primaryPaint.bumpScale = 0.0022;
    mats.primaryPaint.metalness = 0.88;
    mats.primaryPaint.roughness = 0.24;
    mats.primaryPaint.anisotropy = 0.78;
    mats.primaryPaint.clearcoat = 0.72;
    mats.primaryPaint.clearcoatRoughness = 0.14;

    mats.primaryDouble.map = brushedTi.map;
    mats.primaryDouble.roughnessMap = brushedTi.roughnessMap;
    mats.primaryDouble.bumpMap = brushedTi.bumpMap;
    mats.primaryDouble.bumpScale = 0.0022;
    mats.primaryDouble.metalness = 0.88;
    mats.primaryDouble.roughness = 0.24;
    mats.primaryDouble.anisotropy = 0.78;
    mats.primaryDouble.clearcoat = 0.72;
    mats.primaryDouble.clearcoatRoughness = 0.14;
  } else {
    // X-600 & KESTREL OMEGA X-1000: Deep Glossy Obsidian-Black Metallic Flake Clearcoat
    mats.primaryPaint.roughnessMap = flakeRoughnessMap;
    mats.primaryPaint.bumpMap = flakeRoughnessMap;
    mats.primaryPaint.bumpScale = 0.0014;
    mats.primaryPaint.metalness = isOmega ? 0.54 : 0.58;
    mats.primaryPaint.roughness = isOmega ? 0.12 : 0.14;
    mats.primaryPaint.clearcoat = 1.0;
    mats.primaryPaint.clearcoatRoughness = 0.06;

    mats.primaryDouble.roughnessMap = flakeRoughnessMap;
    mats.primaryDouble.bumpMap = flakeRoughnessMap;
    mats.primaryDouble.bumpScale = 0.0014;
    mats.primaryDouble.metalness = isOmega ? 0.54 : 0.58;
    mats.primaryDouble.roughness = isOmega ? 0.12 : 0.14;
    mats.primaryDouble.clearcoat = 1.0;
    mats.primaryDouble.clearcoatRoughness = 0.06;
  }
  mats.primaryPaint.needsUpdate = true;
  mats.primaryDouble.needsUpdate = true;

  // Secondary & accent metallic clearcoat / 24K brushed gold
  if (isOmega) {
    const brushedGold = createBrushedTitaniumTextures('#FAF6EC');
    mats.secondaryPaint.map = brushedGold.map;
    mats.secondaryPaint.roughnessMap = brushedGold.roughnessMap;
    mats.secondaryPaint.bumpMap = brushedGold.bumpMap;
    mats.secondaryPaint.bumpScale = 0.0018;
    mats.secondaryPaint.metalness = 0.94;
    mats.secondaryPaint.roughness = 0.17;
    mats.secondaryPaint.anisotropy = 0.72;
    mats.secondaryPaint.clearcoat = 0.92;
    mats.secondaryPaint.clearcoatRoughness = 0.08;
  } else {
    mats.secondaryPaint.roughnessMap = flakeRoughnessMap;
    mats.secondaryPaint.metalness = 0.84;
    mats.secondaryPaint.roughness = 0.18;
    mats.secondaryPaint.clearcoat = 0.96;
    mats.secondaryPaint.clearcoatRoughness = 0.09;
  }
  mats.secondaryPaint.side = THREE.DoubleSide;
  mats.secondaryPaint.needsUpdate = true;

  mats.accentPaint.metalness = 0.84;
  mats.accentPaint.roughness = 0.17;
  mats.accentPaint.side = THREE.DoubleSide;

  const goldHardwareMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E5BC4B'),
    metalness: 0.94,
    roughness: 0.16,
    anisotropy: 0.65,
    clearcoat: 0.88,
    clearcoatRoughness: 0.08,
  });

  const platinumChromeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#EEF4FC'),
    metalness: 0.96,
    roughness: 0.09,
    clearcoat: 0.95,
    clearcoatRoughness: 0.05,
  });

  const secondaryMetallicMat = mats.secondaryPaint;
  const accentMetallicMat = mats.accentPaint;

  const root = new THREE.Group();
  root.name = `FlyingSuperbike_${spec.id}`;

  const leanPivot = new THREE.Group();
  leanPivot.name = 'LeanPivot';
  root.add(leanPivot);

  const shadowGeo = new THREE.PlaneGeometry(1.02, design.wheelbaseM * 1.48);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMesh = new THREE.Mesh(shadowGeo, mats.contactShadow);
  shadowMesh.position.y = 0.012;
  leanPivot.add(shadowMesh);

  const wheeliePivot = new THREE.Group();
  wheeliePivot.name = 'WheelieRearAxlePivot';
  wheeliePivot.position.set(0, rearRadius, rearZ);
  leanPivot.add(wheeliePivot);

  const bikeBody = new THREE.Group();
  bikeBody.name = 'BikeChassisBody';
  bikeBody.position.set(0, -rearRadius, -rearZ);
  wheeliePivot.add(bikeBody);

  const wheelGlowMats: THREE.MeshStandardMaterial[] = [];
  const emissivePanelMats: THREE.MeshStandardMaterial[] = [];
  const nosGlowMats: THREE.MeshStandardMaterial[] = [];
  const drlMats: THREE.MeshStandardMaterial[] = [];
  const brakeRotorGlowMats: THREE.MeshStandardMaterial[] = [];
  const brakeCaliperGlowMats: THREE.MeshStandardMaterial[] = [];
  const brakePulseMeshes: THREE.Mesh[] = [];
  const pods: FlightPodHandle[] = [];
  const thrusterCones: THREE.Mesh[] = [];
  const thrusterMats: THREE.MeshBasicMaterial[] = [];

  const brakeGlowHex = isOmega
    ? '#A855F7'
    : isTitan
      ? '#FF2442'
      : '#0EA5E9';

  const panelMat = createPlasmaMaterial(energyHex, 3.0);
  const drlMat = createPlasmaMaterial(
    isOmega ? '#FDE68A' : isTitan ? '#FF4D6A' : '#60C5FF',
    3.2,
  );
  const nosChannelMat = createPlasmaMaterial(
    isOmega ? '#C084FC' : isTitan ? '#FF2442' : '#00D4FF',
    0.9,
  );
  const brakeCaliperGlowMat = createPlasmaMaterial(brakeGlowHex, 0.95);
  const brakePulseMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(brakeGlowHex),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  emissivePanelMats.push(panelMat);
  drlMats.push(drlMat);
  nosGlowMats.push(nosChannelMat);
  brakeCaliperGlowMats.push(brakeCaliperGlowMat);

  // --- REAR WHEEL (with illuminated neon rim rings & illuminated brake disc on ALL 3 bikes) ---
  const rearWheelSpin = buildWheelAssembly({
    outerRadius: rearRadius,
    tireWidth: design.rearTireWidthM,
    spokeStyle: effectiveSpokeStyle,
    isFront: false,
    mats,
    bikeId: spec.id,
    livery,
    customization,
  });
  rearWheelSpin.position.set(0, rearRadius, rearZ);
  addWheelBrakeDiscsAndGlow({
    wheelSpin: rearWheelSpin,
    outerRadius: rearRadius,
    tireWidth: design.rearTireWidthM,
    isFront: false,
    mats,
    accentHex: energyHex,
    brakeGlowHex,
    carrierMat: isOmega ? goldHardwareMat : isTitan ? accentMetallicMat : mats.darkAlloy,
    addIlluminatedWheelRing: true,
    wheelGlowMats,
    brakeRotorGlowMats,
  });
  leanPivot.add(rearWheelSpin);

  // --- FRONT STEERING & GOLD USD FORK SUSPENSION ---
  const rakeRad = Math.atan2(steeringHeadZ - frontZ, steeringHeadY - frontRadius);
  const forkLength = Math.hypot(steeringHeadZ - frontZ, steeringHeadY - frontRadius);

  const steeringPivot = new THREE.Group();
  steeringPivot.name = 'SteeringHeadPivot';
  steeringPivot.position.set(0, steeringHeadY, steeringHeadZ);
  bikeBody.add(steeringPivot);

  const forkRig = new THREE.Group();
  forkRig.rotation.x = rakeRad;
  steeringPivot.add(forkRig);

  [-0.015, -0.165].forEach((cy) => {
    const clamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.24, 12),
      mats.darkAlloy,
    );
    clamp.rotation.z = Math.PI / 2;
    clamp.position.set(0, cy, 0);
    forkRig.add(clamp);
  });

  const frontForkSlider = new THREE.Group();
  frontForkSlider.name = 'FrontForkTelescopicSlider';
  forkRig.add(frontForkSlider);

  const forkSpanX = design.frontTireWidthM * 0.5 + 0.046;
  [-forkSpanX, forkSpanX].forEach((fx) => {
    const sideSign = Math.sign(fx);
    // Gold anodized inverted USD outer fork tube
    const upperLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.024, forkLength * 0.62, 14),
      mats.forkAnodized,
    );
    upperLeg.position.set(fx, -forkLength * 0.3, 0);
    upperLeg.castShadow = true;
    forkRig.add(upperLeg);

    // Lower chrome stanchion
    const lowerStanchion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, forkLength * 0.54, 12),
      mats.chrome,
    );
    lowerStanchion.position.set(fx, -forkLength * 0.73, 0);
    frontForkSlider.add(lowerStanchion);

    // Machined axle foot lug
    const lug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.044, 12),
      mats.darkAlloy,
    );
    lug.rotation.z = Math.PI / 2;
    lug.position.set(fx, -forkLength, 0);
    frontForkSlider.add(lug);

    // Sculpted Radial 6-Piston Monobloc Caliper + Cooling Fins + Illuminated Brake Pulse Arc
    const caliperBodyMat = isOmega
      ? goldHardwareMat
      : isTitan
        ? accentMetallicMat
        : mats.caliperMetal;
    const caliperGroup = new THREE.Group();
    caliperGroup.position.set(
      sideSign * (forkSpanX - 0.014),
      -forkLength + 0.088,
      0.082,
    );
    caliperGroup.rotation.x = 0.42;
    frontForkSlider.add(caliperGroup);

    const caliper = new THREE.Mesh(
      new THREE.BoxGeometry(0.046, 0.098, 0.074),
      caliperBodyMat,
    );
    caliperGroup.add(caliper);

    // Machined billet cooling ribs along caliper spine
    for (let finIdx = -1; finIdx <= 1; finIdx += 1) {
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.052, 0.011, 0.064),
        isOmega ? platinumChromeMat : mats.darkAlloy,
      );
      fin.position.set(0, finIdx * 0.024, 0.006);
      caliperGroup.add(fin);
    }

    // Twin opposing chrome radial piston caps
    [-0.022, 0.022].forEach((py) => {
      const pistonCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0125, 0.0125, 0.052, 12),
        platinumChromeMat,
      );
      pistonCap.rotation.z = Math.PI / 2;
      pistonCap.position.set(0, py, -0.004);
      caliperGroup.add(pistonCap);
    });

    // Dedicated brake-reactive LED caliper bridge & active braking arc
    const caliperGlowStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.015, 0.058),
      brakeCaliperGlowMat,
    );
    caliperGlowStrip.position.set(0, 0.012, 0.016);
    caliperGroup.add(caliperGlowStrip);

    const frontBrakePulseArc = new THREE.Mesh(
      new THREE.TorusGeometry(frontRadius * 0.62 * 0.8, 0.0085, 8, 20, Math.PI * 0.44),
      brakePulseMat,
    );
    frontBrakePulseArc.rotation.y = Math.PI / 2;
    frontBrakePulseArc.rotation.x = -0.35;
    frontBrakePulseArc.position.set(
      sideSign * (design.frontTireWidthM * 0.5 + 0.018),
      -forkLength,
      0,
    );
    frontBrakePulseArc.visible = false;
    frontForkSlider.add(frontBrakePulseArc);
    brakePulseMeshes.push(frontBrakePulseArc);
  });

  const frontAxle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.017, 0.017, forkSpanX * 2.16, 12),
    mats.chrome,
  );
  frontAxle.rotation.z = Math.PI / 2;
  frontAxle.position.set(0, -forkLength, 0);
  frontForkSlider.add(frontAxle);

  const frontWheelMount = new THREE.Group();
  frontWheelMount.position.set(0, -forkLength, 0);
  frontWheelMount.rotation.x = -rakeRad;
  frontForkSlider.add(frontWheelMount);

  // Sculpted carbon/body-matched front fender hugging the front tire
  const frontFenderMat = isTitan ? mats.primaryDouble : mats.carbon;
  const frontFenderGeo = createLoftedSurface(
    [
      { z: -frontRadius + 0.01, yBottom: 0.14, yTop: 0.185, halfWidth: design.frontTireWidthM * 0.53 },
      { z: -0.09, yBottom: frontRadius + 0.008, yTop: frontRadius + 0.048, halfWidth: design.frontTireWidthM * 0.56 },
      { z: 0.12, yBottom: frontRadius - 0.008, yTop: frontRadius + 0.036, halfWidth: design.frontTireWidthM * 0.54 },
    ],
    18,
    { frontDomeDepth: 0.016, rearDomeDepth: 0.012 },
  );
  const frontFender = new THREE.Mesh(frontFenderGeo, frontFenderMat);
  frontFender.castShadow = true;
  frontWheelMount.add(frontFender);

  const frontWheelSpin = buildWheelAssembly({
    outerRadius: frontRadius,
    tireWidth: design.frontTireWidthM,
    spokeStyle: effectiveSpokeStyle,
    isFront: true,
    mats,
    bikeId: spec.id,
    livery,
    customization,
  });
  addWheelBrakeDiscsAndGlow({
    wheelSpin: frontWheelSpin,
    outerRadius: frontRadius,
    tireWidth: design.frontTireWidthM,
    isFront: true,
    mats,
    accentHex: energyHex,
    brakeGlowHex,
    carrierMat: isOmega ? goldHardwareMat : isTitan ? accentMetallicMat : mats.darkAlloy,
    addIlluminatedWheelRing: true,
    wheelGlowMats,
    brakeRotorGlowMats,
  });
  frontWheelMount.add(frontWheelSpin);

  // --- CLIP-ON HANDLEBARS & HOLOGRAPHIC COCKPIT ---
  const barHalfW = design.handlebarWidthM * 0.5;
  const barLocalY = design.handlebarHeightM - steeringHeadY;
  const barLocalZ = design.handlebarZ - steeringHeadZ;

  const leftGripAnchor = new THREE.Object3D();
  const rightGripAnchor = new THREE.Object3D();
  leftGripAnchor.name = 'LeftGripAnchor';
  rightGripAnchor.name = 'RightGripAnchor';

  [-1, 1].forEach((side) => {
    const inner = new THREE.Vector3(side * 0.092, barLocalY + 0.018, barLocalZ - 0.028);
    const outer = new THREE.Vector3(side * barHalfW, barLocalY - 0.022, barLocalZ + 0.042);
    const clipOn = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([inner, outer]), 6, 0.013, 8, false),
      mats.darkAlloy,
    );
    steeringPivot.add(clipOn);

    const gripStart = inner.clone().lerp(outer, 0.42);
    const grip = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([gripStart, outer]), 6, 0.0175, 8, false),
      mats.tireRubber,
    );
    steeringPivot.add(grip);

    const leverCurve = new THREE.CatmullRomCurve3([
      gripStart.clone().add(new THREE.Vector3(0, 0, -0.02)),
      outer.clone().add(new THREE.Vector3(-side * 0.02, -0.01, -0.042)),
    ]);
    steeringPivot.add(
      new THREE.Mesh(new THREE.TubeGeometry(leverCurve, 6, 0.0055, 6, false), mats.chrome),
    );

    const gripCenter = gripStart.clone().lerp(outer, 0.52);
    if (side < 0) {
      leftGripAnchor.position.copy(gripCenter);
      steeringPivot.add(leftGripAnchor);
    } else {
      rightGripAnchor.position.copy(gripCenter);
      steeringPivot.add(rightGripAnchor);
    }
  });

  const cockpitTex = createFuturisticCockpitTexture({
    modelLabel: spec.model,
    accentHex: energyHex,
    secondaryHex: livery.secondaryHex,
    maxSpeedLabel: `${spec.topSpeedKmh} KM/H`,
    nosSpeedLabel: `${spec.nosTopSpeedKmh ?? spec.topSpeedKmh * 2} KM/H`,
  });
  const dashShell = new THREE.Mesh(
    new THREE.BoxGeometry(0.185, 0.092, 0.016),
    mats.darkAlloy,
  );
  dashShell.position.set(0, 0.082, -0.098);
  dashShell.rotation.x = -0.58;
  steeringPivot.add(dashShell);

  const dashScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.168, 0.078),
    new THREE.MeshBasicMaterial({ map: cockpitTex }),
  );
  dashScreen.position.set(0, 0, 0.01);
  dashShell.add(dashScreen);

  // --- SOLID INTERNAL FRAME, POWERTRAIN BLOCK & SWINGARM ---
  const engineBlock = new THREE.Mesh(
    createLoftedSurface(
      [
        { z: -0.32, yBottom: 0.25, yTop: 0.58, halfWidth: 0.14, topRound: 0.5, bottomRound: 0.4 },
        { z: -0.05, yBottom: 0.22, yTop: 0.64, halfWidth: 0.165, topRound: 0.5, bottomRound: 0.4 },
        { z: 0.2, yBottom: 0.26, yTop: 0.56, halfWidth: 0.145, topRound: 0.5, bottomRound: 0.4 },
      ],
      14,
      { frontDomeDepth: 0.02, rearDomeDepth: 0.02 },
    ),
    mats.darkAlloy,
  );
  engineBlock.castShadow = true;
  bikeBody.add(engineBlock);

  // Rear swingarm & open-arch mono-shock
  const rearSwingarmPivot = new THREE.Group();
  rearSwingarmPivot.name = 'RearSwingarmPivot';
  rearSwingarmPivot.position.set(0, pivotY, pivotZ);
  bikeBody.add(rearSwingarmPivot);

  const swingLen = rearZ - pivotZ;
  const swingarmShape = createSideExtrudedGeometry(
    [
      [-0.03, 0.04],
      [swingLen * 0.48, 0.018],
      [swingLen + 0.03, -0.032],
      [swingLen + 0.03, -0.095],
      [swingLen * 0.45, -0.068],
      [-0.03, -0.055],
    ],
    0.032,
    0.004,
    0.004,
  );
  [-1, 1].forEach((side) => {
    const arm = new THREE.Mesh(swingarmShape, mats.frameMetal);
    arm.position.set(side * (design.rearTireWidthM * 0.5 + 0.03), 0, 0);
    arm.castShadow = true;
    rearSwingarmPivot.add(arm);
  });

  // Visible coilover mono-shock nestled between swingarm & seat subframe
  const shockCoil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.22, 12),
    isOmega ? goldHardwareMat : isTitan ? mats.accentPaint : mats.forkAnodized,
  );
  shockCoil.position.set(0, 0.16, 0.08);
  shockCoil.rotation.x = 0.58;
  rearSwingarmPivot.add(shockCoil);

  // Sculpted Billet Rear Caliper + Cooling Fins + Illuminated Energy Strip & Pulse Arc
  const rearCaliperBodyMat = isOmega
    ? goldHardwareMat
    : isTitan
      ? accentMetallicMat
      : mats.caliperMetal;
  const rearCaliperGroup = new THREE.Group();
  rearCaliperGroup.position.set(
    design.rearTireWidthM * 0.5 + 0.017,
    -0.015,
    swingLen - 0.048,
  );
  rearSwingarmPivot.add(rearCaliperGroup);

  const rearCaliper = new THREE.Mesh(
    new THREE.BoxGeometry(0.042, 0.068, 0.074),
    rearCaliperBodyMat,
  );
  rearCaliperGroup.add(rearCaliper);

  const rearCaliperPiston = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.013, 0.048, 12),
    platinumChromeMat,
  );
  rearCaliperPiston.rotation.z = Math.PI / 2;
  rearCaliperGroup.add(rearCaliperPiston);

  const rearCaliperGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.046, 0.013, 0.056),
    brakeCaliperGlowMat,
  );
  rearCaliperGlow.position.set(0, 0.02, 0.004);
  rearCaliperGroup.add(rearCaliperGlow);

  const rearBrakePulseArc = new THREE.Mesh(
    new THREE.TorusGeometry(rearRadius * 0.53 * 0.78, 0.0075, 8, 18, Math.PI * 0.42),
    brakePulseMat,
  );
  rearBrakePulseArc.rotation.y = Math.PI / 2;
  rearBrakePulseArc.rotation.x = 0.3;
  rearBrakePulseArc.position.set(
    design.rearTireWidthM * 0.5 + 0.018,
    rearRadius - pivotY,
    swingLen,
  );
  rearBrakePulseArc.visible = false;
  rearSwingarmPivot.add(rearBrakePulseArc);
  brakePulseMeshes.push(rearBrakePulseArc);

  // Compact aerodynamic rear tire hugger
  const rearHugger = new THREE.Mesh(
    createLoftedSurface(
      [
        { z: pivotZ + 0.14, yBottom: 0.42, yTop: 0.48, halfWidth: design.rearTireWidthM * 0.5 },
        { z: rearZ - 0.04, yBottom: rearRadius * 2 - 0.01, yTop: rearRadius * 2 + 0.028, halfWidth: design.rearTireWidthM * 0.52 },
        { z: rearZ + 0.12, yBottom: rearRadius * 2 - 0.04, yTop: rearRadius * 2 - 0.005, halfWidth: design.rearTireWidthM * 0.48 },
      ],
      14,
      { frontDomeDepth: 0.01, rearDomeDepth: 0.01 },
    ),
    mats.carbon,
  );
  bikeBody.add(rearHugger);

  // Ergonomic sculpted black racing saddle (exact standard Rider IK height & reach)
  const seatMesh = new THREE.Mesh(
    createLoftedSurface(
      [
        { z: 0.02, yBottom: design.seatHeightM - 0.045, yTop: design.seatHeightM + 0.012, halfWidth: 0.128, topRound: 0.72 },
        { z: 0.2, yBottom: design.seatHeightM - 0.05, yTop: design.seatHeightM + 0.008, halfWidth: 0.145, topRound: 0.75 },
        { z: 0.36, yBottom: design.seatHeightM - 0.025, yTop: design.seatHeightM + 0.045, halfWidth: 0.118, topRound: 0.85 },
      ],
      18,
      { frontDomeDepth: 0.018, rearDomeDepth: 0.02 },
    ),
    mats.seatLeather,
  );
  seatMesh.castShadow = true;
  bikeBody.add(seatMesh);

  const haloTex = getSoftLightHaloTexture();
  void haloTex;
  const headlightGlowMeshes: THREE.Mesh[] = [];
  let taillightGlowMesh: THREE.Mesh;

  // =========================================================================
  // BIKE-SPECIFIC BESPOKE 3D GEOMETRIES (100% DISTINCT COMPACT SILHOUETTES)
  // =========================================================================

  if (!isTitan && !isOmega) {
    // =======================================================================
    // 1. APEX PHANTOM X-600 — Compact Blue & Black Lightning Superbike
    // =======================================================================
    const blueBodyMat = secondaryMetallicMat;
    const blackCoreMat = mats.primaryDouble;

    // Central obsidian-black aerodynamic core (nose beak -> sculpted tank -> short upswept tail)
    const coreHull = new THREE.Mesh(
      createLoftedSurface(
        [
          { z: noseTipZ + 0.02, yBottom: 0.56, yTop: 0.73, halfWidth: 0.068, topRound: 0.45, bottomRound: 0.55 },
          { z: frontZ - 0.04, yBottom: 0.44, yTop: 0.86, halfWidth: 0.185, topRound: 0.55, bottomRound: 0.5, waistPinch: 0.04 },
          { z: steeringHeadZ + 0.08, yBottom: 0.24, yTop: 0.94, halfWidth: 0.205, topRound: 0.75, bottomRound: 0.55 },
          { z: -0.05, yBottom: 0.21, yTop: 0.99, halfWidth: 0.175, topRound: 0.88, bottomRound: 0.5, waistPinch: 0.045 },
          { z: 0.22, yBottom: 0.48, yTop: design.seatHeightM - 0.01, halfWidth: 0.135, topRound: 0.7, bottomRound: 0.6 },
          { z: 0.48, yBottom: design.seatHeightM - 0.04, yTop: design.seatHeightM + 0.11, halfWidth: 0.125, topRound: 0.55, bottomRound: 0.45 },
          { z: tailTipZ - 0.02, yBottom: design.seatHeightM + 0.04, yTop: design.seatHeightM + 0.19, halfWidth: 0.08, topRound: 0.5, bottomRound: 0.45 },
        ],
        24,
        { frontDomeDepth: 0.036, rearDomeDepth: 0.024 },
      ),
      blackCoreMat,
    );
    coreHull.castShadow = true;
    coreHull.receiveShadow = true;
    bikeBody.add(coreHull);

    // Smoked stealth racing windscreen
    const canopyGeo = createLoftedSurface(
      [
        { z: noseTipZ + 0.07, yBottom: 0.76, yTop: 0.82, halfWidth: 0.105, topRound: 0.82 },
        { z: steeringHeadZ - 0.02, yBottom: 0.9, yTop: 1.07, halfWidth: 0.145, topRound: 0.95 },
        { z: steeringHeadZ + 0.14, yBottom: 0.94, yTop: 1.05, halfWidth: 0.115, topRound: 0.9 },
      ],
      16,
      { frontDomeDepth: 0.018, rearDomeDepth: 0.014 },
    );
    bikeBody.add(new THREE.Mesh(canopyGeo, mats.windscreen));

    // Cobalt-Blue Upper Nose Cowls & Tank Shoulder Arrowhead Strakes (matching Top & Hero views)
    const upperNoseBlueGeo = createSideExtrudedGeometry(
      [
        [noseTipZ + 0.01, 0.73],
        [frontZ - 0.02, 0.86],
        [steeringHeadZ + 0.08, 0.95],
        [-0.08, 0.97],
        [-0.03, 0.86],
        [steeringHeadZ + 0.06, 0.79],
        [frontZ + 0.02, 0.69],
      ],
      0.062,
      0.008,
      0.008,
    );
    const sideArmorBlueGeo = createSideExtrudedGeometry(
      [
        [noseTipZ + 0.06, 0.63],
        [frontZ + 0.08, 0.74],
        [-0.12, 0.76],
        [0.06, 0.64],
        [-0.04, 0.34],
        [-0.36, 0.25],
        [-0.56, 0.42],
      ],
      0.046,
      0.007,
      0.007,
    );
    const tailCowlBlueGeo = createSideExtrudedGeometry(
      [
        [0.24, design.seatHeightM + 0.0],
        [0.44, design.seatHeightM + 0.08],
        [tailTipZ + 0.02, design.seatHeightM + 0.22],
        [tailTipZ - 0.06, design.seatHeightM + 0.07],
        [0.36, design.seatHeightM - 0.02],
      ],
      0.052,
      0.006,
      0.006,
    );
    const cheekSplitterGeo = createTopExtrudedGeometry(
      [
        [0.08, noseTipZ + 0.02],
        [0.25, frontZ + 0.02],
        [0.22, frontZ + 0.2],
        [0.1, frontZ + 0.14],
      ],
      0.022,
      0.005,
      0.004,
    );

    [-1, 1].forEach((side) => {
      // Upper tank/nose shoulder cowl angled inward cleanly around lower seam
      bikeBody.add(
        createPivotedSidePanel(upperNoseBlueGeo, blueBodyMat, {
          x: side * 0.165,
          pivotY: 0.72,
          pivotZ: -0.45,
          rotZ: side * 0.24,
          rotY: side * -0.08,
          castShadow: true,
        }),
      );

      // Sculpted angular lower/mid side fairing
      bikeBody.add(
        createPivotedSidePanel(sideArmorBlueGeo, blueBodyMat, {
          x: side * 0.192,
          pivotY: 0.55,
          pivotZ: -0.3,
          rotZ: side * -0.06,
          rotY: side * -0.04,
          castShadow: true,
        }),
      );

      // Upswept blue twin rear tail cowl (short, stopping cleanly over rear wheel)
      bikeBody.add(
        createPivotedSidePanel(tailCowlBlueGeo, blueBodyMat, {
          x: side * 0.115,
          pivotY: 0.82,
          pivotZ: 0.55,
          rotZ: side * -0.18,
          rotY: side * 0.1,
          castShadow: true,
        }),
      );

      // Front cheek aerodynamic splitter fin
      const splitter = new THREE.Mesh(cheekSplitterGeo, blueBodyMat);
      splitter.scale.x = side;
      splitter.position.set(0, 0.66, 0);
      splitter.rotation.x = 0.16;
      splitter.rotation.z = side * -0.14;
      bikeBody.add(splitter);

      // Iconic Electric-Blue Lightning Z-Chevron LED Blade inlaid on side fairing
      const zChevronStrip = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.215, 0.36, -0.35),
          new THREE.Vector3(side * 0.238, 0.55, -0.12),
          new THREE.Vector3(side * 0.226, 0.58, -0.34),
          new THREE.Vector3(side * 0.218, 0.72, -0.08),
          new THREE.Vector3(side * 0.185, 0.76, 0.12),
        ],
        0.0115,
        panelMat,
        24,
      );
      bikeBody.add(zChevronStrip);

      // Upper nose edge electric-blue light trim
      const noseLedEdge = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.08, 0.72, noseTipZ + 0.01),
          new THREE.Vector3(side * 0.2, 0.82, frontZ + 0.04),
          new THREE.Vector3(side * 0.19, 0.91, -0.18),
        ],
        0.0085,
        panelMat,
        16,
      );
      bikeBody.add(noseLedEdge);

      // Recessed Circular Blue-Lit Side Turbine / Clutch Window + Gold Rearset Heel Plate
      const sideCore = buildDuctedTurbineCore({
        radius: 0.082,
        depth: 0.055,
        bladeCount: 8,
        housingMat: blackCoreMat,
        bladeMat: mats.chrome,
        coreMat: mats.darkAlloy,
        glowMat: panelMat,
      });
      sideCore.position.set(side * 0.175, 0.43, 0.05);
      if (side < 0) sideCore.rotation.y = Math.PI;
      bikeBody.add(sideCore);

      const heelPlate = new THREE.Mesh(
        createSideExtrudedGeometry(
          [
            [0.09, 0.39],
            [0.24, 0.45],
            [0.26, 0.4],
            [0.13, 0.35],
          ],
          0.014,
          0.003,
          0.003,
        ),
        goldHardwareMat,
      );
      heelPlate.position.x = side * 0.2;
      bikeBody.add(heelPlate);
    });

    // Sharp V-Chevron Electric-Blue Dual LED Headlights + Crystal Optical Lenses + DRLs
    [-1, 1].forEach((side) => {
      const vEye = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.025, 0.65, noseTipZ - 0.015),
          new THREE.Vector3(side * 0.12, 0.735, noseTipZ + 0.03),
          new THREE.Vector3(side * 0.175, 0.79, noseTipZ + 0.1),
        ],
        0.013,
        mats.headlightLed,
        12,
      );
      bikeBody.add(vEye);

      // Crystal dual projector optics nested inside the brow recess
      const proj = new THREE.Mesh(
        new THREE.SphereGeometry(0.024, 14, 12),
        mats.headlightLed,
      );
      proj.scale.set(1.2, 0.72, 0.55);
      proj.position.set(side * 0.084, 0.695, noseTipZ + 0.022);
      proj.rotation.y = side * -0.4;
      bikeBody.add(proj);

      const lensCover = new THREE.Mesh(
        new THREE.SphereGeometry(0.03, 12, 10),
        mats.headlightGlass,
      );
      lensCover.scale.set(1.3, 0.78, 0.46);
      lensCover.position.set(side * 0.084, 0.695, noseTipZ + 0.016);
      lensCover.rotation.y = side * -0.4;
      lensCover.renderOrder = 4;
      bikeBody.add(lensCover);

      const lowerFang = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.04, 0.6, noseTipZ + 0.01),
          new THREE.Vector3(side * 0.14, 0.67, noseTipZ + 0.09),
        ],
        0.0085,
        drlMat,
        10,
      );
      bikeBody.add(lowerFang);

      // Platinum chrome intake accent lip + NOS-responsive intake channel
      const intakeNosStrip = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.195, 0.48, -0.46),
          new THREE.Vector3(side * 0.215, 0.34, -0.3),
          new THREE.Vector3(side * 0.205, 0.27, -0.06),
        ],
        0.007,
        nosChannelMat,
        14,
      );
      bikeBody.add(intakeNosStrip);

      const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.15), mats.headlightGlow);
      halo.position.set(side * 0.08, 0.71, noseTipZ - 0.042);
      halo.renderOrder = 5;
      bikeBody.add(halo);
      headlightGlowMeshes.push(halo);
    });

    // Rear View: Inverted V-Chevron Taillight + Illuminated Blue Aero Tail Edges
    [-1, 1].forEach((side) => {
      const rearVBar = createGlowingTubeRibbon(
        [
          new THREE.Vector3(0, design.seatHeightM + 0.115, tailTipZ + 0.012),
          new THREE.Vector3(side * 0.095, design.seatHeightM + 0.175, tailTipZ - 0.015),
        ],
        0.0125,
        mats.taillightLed,
        8,
      );
      bikeBody.add(rearVBar);

      const tailEdgeBlue = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.09, design.seatHeightM + 0.18, tailTipZ - 0.01),
          new THREE.Vector3(side * 0.145, design.seatHeightM + 0.11, tailTipZ - 0.16),
        ],
        0.0075,
        panelMat,
        10,
      );
      bikeBody.add(tailEdgeBlue);
    });

    taillightGlowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.18),
      mats.taillightGlow,
    );
    taillightGlowMesh.position.set(0, design.seatHeightM + 0.14, tailTipZ + 0.035);
    taillightGlowMesh.renderOrder = 5;
    bikeBody.add(taillightGlowMesh);

    // Flush Retractable Twin Vector-Ion Aero Thrusters (sleek on road, deploy in flight)
    [-1, 1].forEach((side) => {
      const pod = new THREE.Group();
      const shroud = new THREE.Mesh(
        createSideExtrudedGeometry(
          [
            [-0.18, -0.025],
            [0.14, -0.015],
            [0.2, 0.025],
            [-0.1, 0.03],
          ],
          0.058,
          0.006,
          0.006,
        ),
        blueBodyMat,
      );
      pod.add(shroud);

      const nozzleRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.032, 0.007, 8, 20),
        panelMat,
      );
      nozzleRing.position.set(0, 0.004, 0.19);
      pod.add(nozzleRing);

      const plume = createAdditiveThrusterPlume(energyHex, 0.044, 0.62);
      plume.group.position.set(0, 0.004, 0.19);
      pod.add(plume.group);
      thrusterCones.push(plume.cone);
      thrusterMats.push(plume.mat);

      const retractedPos: [number, number, number] = [side * 0.145, 0.53, 0.25];
      const deployedPos: [number, number, number] = [side * 0.33, 0.56, 0.24];
      const retractedRot: [number, number, number] = [0.06, side * -0.06, 0];
      pod.position.set(...retractedPos);
      pod.rotation.set(...retractedRot);
      bikeBody.add(pod);

      pods.push({
        group: pod,
        retractedPos,
        deployedPos,
        retractedRot,
        deployedRot: [0.08, side * 0.12, side * -0.22],
      });
    });
  } else if (isTitan) {
    // =======================================================================
    // 2. TITAN AERO X-800 — Silver & Red Ducted-Turbine Carapace Superbike
    // =======================================================================
    const silverBodyMat = mats.primaryDouble; // Pearl metallic silver
    const titaniumDarkMat = secondaryMetallicMat; // Dark gunmetal titanium core
    const crimsonMetalMat = accentMetallicMat; // Metallic crimson red

    // Dark gunmetal inner fuselage core
    const innerCore = new THREE.Mesh(
      createLoftedSurface(
        [
          { z: noseTipZ + 0.02, yBottom: 0.54, yTop: 0.72, halfWidth: 0.072, topRound: 0.5, bottomRound: 0.45 },
          { z: frontZ - 0.02, yBottom: 0.4, yTop: 0.85, halfWidth: 0.175, topRound: 0.6, bottomRound: 0.5 },
          { z: steeringHeadZ + 0.08, yBottom: 0.22, yTop: 0.94, halfWidth: 0.185, topRound: 0.75, bottomRound: 0.5 },
          { z: -0.05, yBottom: 0.2, yTop: 0.99, halfWidth: 0.16, topRound: 0.88, bottomRound: 0.5 },
          { z: 0.22, yBottom: 0.48, yTop: design.seatHeightM - 0.01, halfWidth: 0.13, topRound: 0.7, bottomRound: 0.6 },
          { z: 0.5, yBottom: design.seatHeightM - 0.04, yTop: design.seatHeightM + 0.09, halfWidth: 0.125, topRound: 0.65, bottomRound: 0.45 },
          { z: tailTipZ - 0.01, yBottom: design.seatHeightM + 0.02, yTop: design.seatHeightM + 0.15, halfWidth: 0.088, topRound: 0.55, bottomRound: 0.45 },
        ],
        24,
        { frontDomeDepth: 0.032, rearDomeDepth: 0.024 },
      ),
      titaniumDarkMat,
    );
    innerCore.castShadow = true;
    innerCore.receiveShadow = true;
    bikeBody.add(innerCore);

    // Smoked aerodynamic windscreen
    const titanScreen = new THREE.Mesh(
      createLoftedSurface(
        [
          { z: noseTipZ + 0.08, yBottom: 0.76, yTop: 0.83, halfWidth: 0.11, topRound: 0.85 },
          { z: steeringHeadZ - 0.02, yBottom: 0.91, yTop: 1.07, halfWidth: 0.148, topRound: 0.95 },
          { z: steeringHeadZ + 0.13, yBottom: 0.95, yTop: 1.05, halfWidth: 0.118, topRound: 0.9 },
        ],
        16,
        { frontDomeDepth: 0.018, rearDomeDepth: 0.012 },
      ),
      mats.windscreen,
    );
    bikeBody.add(titanScreen);

    // Crimson central nose splitter fang
    const noseSplitter = new THREE.Mesh(
      createSideExtrudedGeometry(
        [
          [noseTipZ - 0.03, 0.59],
          [noseTipZ + 0.09, 0.69],
          [frontZ + 0.06, 0.62],
          [frontZ + 0.02, 0.54],
        ],
        0.048,
        0.005,
        0.005,
      ),
      crimsonMetalMat,
    );
    bikeBody.add(noseSplitter);

    // Swept Horned Silver Front Brow Cowls + Muscular Twin-Lobed Carapace Tank + Arched Tail
    const silverHornNoseGeo = createSideExtrudedGeometry(
      [
        [noseTipZ + 0.01, 0.72],
        [frontZ - 0.04, 0.87],
        [steeringHeadZ + 0.06, 0.97],
        [-0.08, 1.01],
        [0.02, 0.86],
        [steeringHeadZ + 0.05, 0.78],
        [frontZ + 0.02, 0.68],
      ],
      0.072,
      0.009,
      0.009,
    );
    const silverBoomerangSideGeo = createSideExtrudedGeometry(
      [
        [noseTipZ + 0.07, 0.65],
        [frontZ + 0.04, 0.75],
        [-0.24, 0.78],
        [-0.08, 0.71],
        [-0.18, 0.44],
        [-0.02, 0.25],
        [-0.42, 0.23],
        [-0.58, 0.45],
      ],
      0.048,
      0.007,
      0.007,
    );
    const silverLowerBladeGeo = createSideExtrudedGeometry(
      [
        [-0.2, 0.24],
        [0.02, 0.27],
        [0.32, 0.41],
        [0.24, 0.34],
        [-0.02, 0.21],
      ],
      0.034,
      0.005,
      0.005,
    );
    const silverExoskeletonTailGeo = createSideExtrudedGeometry(
      [
        [0.22, design.seatHeightM + 0.01],
        [0.44, design.seatHeightM + 0.11],
        [tailTipZ + 0.02, design.seatHeightM + 0.21],
        [tailTipZ - 0.08, design.seatHeightM + 0.05],
        [0.42, design.seatHeightM - 0.05],
        [0.26, design.seatHeightM - 0.04],
      ],
      0.056,
      0.007,
      0.007,
    );

    [-1, 1].forEach((side) => {
      // Horned upper silver nose & twin-lobed carapace tank
      bikeBody.add(
        createPivotedSidePanel(silverHornNoseGeo, silverBodyMat, {
          x: side * 0.165,
          pivotY: 0.72,
          pivotZ: -0.45,
          rotZ: side * 0.24,
          rotY: side * -0.09,
          castShadow: true,
        }),
      );

      // Swept forward crimson accent horn blade tucked under silver brow
      const crimsonBrowTrim = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.055, 0.71, noseTipZ + 0.01),
          new THREE.Vector3(side * 0.185, 0.81, frontZ + 0.03),
          new THREE.Vector3(side * 0.195, 0.91, -0.2),
        ],
        0.01,
        crimsonMetalMat,
        16,
      );
      bikeBody.add(crimsonBrowTrim);

      // Forward silver boomerang side cheek fairing
      bikeBody.add(
        createPivotedSidePanel(silverBoomerangSideGeo, silverBodyMat, {
          x: side * 0.188,
          pivotY: 0.52,
          pivotZ: -0.35,
          rotZ: side * -0.05,
          castShadow: true,
        }),
      );

      // Rearward swept lower silver-and-crimson keel blade
      const lowerKeel = new THREE.Mesh(silverLowerBladeGeo, silverBodyMat);
      lowerKeel.position.set(side * 0.19, 0.01, 0);
      bikeBody.add(lowerKeel);

      const lowerCrimsonEdge = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.21, 0.44, -0.54),
          new THREE.Vector3(side * 0.215, 0.24, -0.16),
          new THREE.Vector3(side * 0.21, 0.31, 0.09),
          new THREE.Vector3(side * 0.205, 0.4, 0.3),
        ],
        0.01,
        panelMat,
        18,
      );
      bikeBody.add(lowerCrimsonEdge);

      // Curved silver exoskeleton tail arch (compact, framing rear tire cleanly)
      bikeBody.add(
        createPivotedSidePanel(silverExoskeletonTailGeo, silverBodyMat, {
          x: side * 0.125,
          pivotY: 0.82,
          pivotZ: 0.55,
          rotZ: side * -0.18,
          rotY: side * 0.11,
          castShadow: true,
        }),
      );

      // SIGNATURE TITAN FEATURE: Large Circular Recessed Crimson-Lit VTOL Ducted Side Turbine
      const vtolTurbine = buildDuctedTurbineCore({
        radius: 0.165,
        depth: 0.095,
        bladeCount: 12,
        housingMat: silverBodyMat,
        bladeMat: titaniumDarkMat,
        coreMat: mats.darkAlloy,
        glowMat: panelMat,
      });
      vtolTurbine.position.set(side * 0.185, 0.525, -0.06);
      if (side < 0) vtolTurbine.rotation.y = Math.PI;
      bikeBody.add(vtolTurbine);

      // Twin recessed circular crimson-ringed plasma exhaust ports flanking rear tire
      const rearPortHousing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.062, 0.14, 18),
        titaniumDarkMat,
      );
      rearPortHousing.rotation.x = Math.PI / 2;
      rearPortHousing.position.set(side * 0.135, design.seatHeightM - 0.01, tailTipZ - 0.08);
      bikeBody.add(rearPortHousing);

      const rearPortRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.052, 0.0085, 10, 24),
        panelMat,
      );
      rearPortRing.position.set(side * 0.135, design.seatHeightM - 0.01, tailTipZ - 0.008);
      bikeBody.add(rearPortRing);

      const rearPlume = createAdditiveThrusterPlume(energyHex, 0.048, 0.68);
      rearPlume.group.position.set(side * 0.135, design.seatHeightM - 0.01, tailTipZ - 0.01);
      bikeBody.add(rearPlume.group);
      thrusterCones.push(rearPlume.cone);
      thrusterMats.push(rearPlume.mat);
    });

    // Front View: Fiery Twin Crimson Slit Headlights, Crystal Covers & Chrome Intake Accents
    [-1, 1].forEach((side) => {
      const slitEye = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.032, 0.65, noseTipZ + 0.005),
          new THREE.Vector3(side * 0.135, 0.72, noseTipZ + 0.055),
          new THREE.Vector3(side * 0.19, 0.785, noseTipZ + 0.125),
        ],
        0.013,
        mats.headlightLed,
        12,
      );
      bikeBody.add(slitEye);

      const proj = new THREE.Mesh(
        new THREE.SphereGeometry(0.024, 14, 12),
        mats.headlightLed,
      );
      proj.scale.set(1.24, 0.68, 0.52);
      proj.position.set(side * 0.095, 0.685, noseTipZ + 0.03);
      proj.rotation.y = side * -0.44;
      bikeBody.add(proj);

      const lensCover = new THREE.Mesh(
        new THREE.SphereGeometry(0.03, 12, 10),
        mats.headlightGlass,
      );
      lensCover.scale.set(1.32, 0.74, 0.44);
      lensCover.position.set(side * 0.095, 0.685, noseTipZ + 0.024);
      lensCover.rotation.y = side * -0.44;
      lensCover.renderOrder = 4;
      bikeBody.add(lensCover);

      const fangLed = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.045, 0.565, noseTipZ + 0.025),
          new THREE.Vector3(side * 0.125, 0.64, noseTipZ + 0.085),
        ],
        0.009,
        drlMat,
        8,
      );
      bikeBody.add(fangLed);

      // Chrome brow fillet + crimson NOS side intake channel
      const chromeBrowTrim = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.075, 0.745, noseTipZ + 0.03),
          new THREE.Vector3(side * 0.185, 0.825, frontZ + 0.04),
        ],
        0.0055,
        platinumChromeMat,
        12,
      );
      bikeBody.add(chromeBrowTrim);

      const titanNosStrip = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.212, 0.56, -0.34),
          new THREE.Vector3(side * 0.218, 0.42, -0.36),
          new THREE.Vector3(side * 0.205, 0.27, 0.04),
        ],
        0.0068,
        nosChannelMat,
        14,
      );
      bikeBody.add(titanNosStrip);

      const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.15), mats.headlightGlow);
      halo.position.set(side * 0.09, 0.695, noseTipZ - 0.032);
      halo.renderOrder = 5;
      bikeBody.add(halo);
      headlightGlowMeshes.push(halo);
    });

    // Rear View: Bold Crimson V-Chevron Taillight framed by silver exoskeleton
    [-1, 1].forEach((side) => {
      const vTail = createGlowingTubeRibbon(
        [
          new THREE.Vector3(0, design.seatHeightM + 0.075, tailTipZ + 0.012),
          new THREE.Vector3(side * 0.09, design.seatHeightM + 0.145, tailTipZ - 0.01),
          new THREE.Vector3(side * 0.14, design.seatHeightM + 0.195, tailTipZ - 0.045),
        ],
        0.0125,
        mats.taillightLed,
        10,
      );
      bikeBody.add(vTail);
    });

    taillightGlowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.38, 0.2),
      mats.taillightGlow,
    );
    taillightGlowMesh.position.set(0, design.seatHeightM + 0.125, tailTipZ + 0.035);
    taillightGlowMesh.renderOrder = 5;
    bikeBody.add(taillightGlowMesh);

    // Extending Silver-and-Crimson Aero Lift Blades (flush in chassis on ground, sweep out in flight)
    [-1, 1].forEach((side) => {
      const wingGroup = new THREE.Group();
      const wingFoil = new THREE.Mesh(
        createTopExtrudedGeometry(
          [
            [0.0, -0.09],
            [side * 0.34, 0.03],
            [side * 0.3, 0.15],
            [0.0, 0.08],
          ],
          0.016,
          0.004,
          0.004,
        ),
        silverBodyMat,
      );
      wingGroup.add(wingFoil);

      const wingEdge = createGlowingTubeRibbon(
        [
          new THREE.Vector3(0, 0, -0.085),
          new THREE.Vector3(side * 0.33, 0, 0.03),
        ],
        0.007,
        panelMat,
        8,
      );
      wingGroup.add(wingEdge);

      const downPlume = createAdditiveThrusterPlume(energyHex, 0.046, 0.48);
      downPlume.group.rotation.x = Math.PI / 2;
      downPlume.group.position.set(side * 0.2, -0.015, 0.05);
      wingGroup.add(downPlume.group);
      thrusterCones.push(downPlume.cone);
      thrusterMats.push(downPlume.mat);

      const retPos: [number, number, number] = [side * 0.15, 0.67, 0.1];
      const depPos: [number, number, number] = [side * 0.22, 0.69, 0.12];
      const retractedRot: [number, number, number] = [0, side * -1.24, side * -0.42];
      wingGroup.position.set(...retPos);
      wingGroup.rotation.set(...retractedRot);
      bikeBody.add(wingGroup);

      pods.push({
        group: wingGroup,
        retractedPos: retPos,
        deployedPos: depPos,
        retractedRot,
        deployedRot: [-0.04, side * -0.14, side * 0.12],
      });
    });
  } else {
    // =======================================================================
    // 3. KESTREL OMEGA X-1000 — Black, Gold & Violet Cyber-Predator Hyperbike
    // =======================================================================
    const obsidianMat = mats.primaryDouble; // Deep satin obsidian black
    const platinumGoldMat = secondaryMetallicMat; // Metallic gold armor plates

    // Obsidian stealth inner monocoque core
    const omegaCore = new THREE.Mesh(
      createLoftedSurface(
        [
          { z: noseTipZ + 0.02, yBottom: 0.56, yTop: 0.72, halfWidth: 0.068, topRound: 0.45, bottomRound: 0.45 },
          { z: frontZ - 0.03, yBottom: 0.42, yTop: 0.85, halfWidth: 0.18, topRound: 0.6, bottomRound: 0.5 },
          { z: steeringHeadZ + 0.08, yBottom: 0.23, yTop: 0.94, halfWidth: 0.19, topRound: 0.75, bottomRound: 0.5 },
          { z: -0.05, yBottom: 0.21, yTop: 0.99, halfWidth: 0.165, topRound: 0.88, bottomRound: 0.5 },
          { z: 0.22, yBottom: 0.48, yTop: design.seatHeightM - 0.01, halfWidth: 0.132, topRound: 0.7, bottomRound: 0.6 },
          { z: 0.5, yBottom: design.seatHeightM - 0.04, yTop: design.seatHeightM + 0.1, halfWidth: 0.122, topRound: 0.65, bottomRound: 0.45 },
          { z: tailTipZ, yBottom: design.seatHeightM + 0.03, yTop: design.seatHeightM + 0.17, halfWidth: 0.082, topRound: 0.55, bottomRound: 0.45 },
        ],
        24,
        { frontDomeDepth: 0.034, rearDomeDepth: 0.025 },
      ),
      obsidianMat,
    );
    omegaCore.castShadow = true;
    omegaCore.receiveShadow = true;
    bikeBody.add(omegaCore);

    // Smoked violet-tinted stealth racing canopy
    const omegaScreen = new THREE.Mesh(
      createLoftedSurface(
        [
          { z: noseTipZ + 0.09, yBottom: 0.78, yTop: 0.84, halfWidth: 0.105, topRound: 0.85 },
          { z: steeringHeadZ - 0.02, yBottom: 0.92, yTop: 1.07, halfWidth: 0.145, topRound: 0.95 },
          { z: steeringHeadZ + 0.14, yBottom: 0.95, yTop: 1.05, halfWidth: 0.115, topRound: 0.9 },
        ],
        16,
        { frontDomeDepth: 0.018, rearDomeDepth: 0.014 },
      ),
      mats.windscreen,
    );
    bikeBody.add(omegaScreen);

    // ICONIC FRONT HAWK-BEAK GOLD CROWN plunging cleanly down nose center
    const hawkBeakCrown = new THREE.Mesh(
      createSideExtrudedGeometry(
        [
          [noseTipZ - 0.035, 0.6],
          [noseTipZ + 0.03, 0.76],
          [frontZ + 0.02, 0.87],
          [steeringHeadZ - 0.03, 0.91],
          [frontZ + 0.04, 0.74],
          [noseTipZ + 0.05, 0.58],
        ],
        0.052,
        0.007,
        0.007,
      ),
      platinumGoldMat,
    );
    hawkBeakCrown.castShadow = true;
    bikeBody.add(hawkBeakCrown);

    // Gold Lower Nose Splitter Tusks + Upper Gold Tank Shoulder Blades + Outward Flared Gold Tail Blades
    const goldTankCrownGeo = createSideExtrudedGeometry(
      [
        [frontZ - 0.01, 0.82],
        [steeringHeadZ + 0.04, 0.96],
        [-0.08, 1.01],
        [0.02, 0.88],
        [steeringHeadZ + 0.05, 0.8],
        [frontZ + 0.04, 0.74],
      ],
      0.056,
      0.007,
      0.007,
    );
    const goldForwardChevronShieldGeo = createSideExtrudedGeometry(
      [
        [noseTipZ + 0.08, 0.66],
        [frontZ + 0.08, 0.76],
        [-0.22, 0.79],
        [-0.14, 0.68],
        [-0.22, 0.42],
        [-0.04, 0.24],
        [-0.36, 0.22],
        [-0.48, 0.44],
      ],
      0.04,
      0.006,
      0.006,
    );
    const goldTailWingBladeGeo = createSideExtrudedGeometry(
      [
        [0.24, design.seatHeightM + 0.02],
        [0.46, design.seatHeightM + 0.14],
        [tailTipZ + 0.05, design.seatHeightM + 0.25],
        [tailTipZ - 0.06, design.seatHeightM + 0.1],
        [0.42, design.seatHeightM - 0.01],
      ],
      0.044,
      0.006,
      0.006,
    );

    [-1, 1].forEach((side) => {
      // Gold front nose horn / tank shoulder strake
      bikeBody.add(
        createPivotedSidePanel(goldTankCrownGeo, platinumGoldMat, {
          x: side * 0.162,
          pivotY: 0.74,
          pivotZ: -0.42,
          rotZ: side * 0.22,
          rotY: side * -0.09,
          castShadow: true,
        }),
      );

      // Gold lower nose splitter tusk
      const lowerTusk = new THREE.Mesh(
        createTopExtrudedGeometry(
          [
            [0.04, noseTipZ + 0.0],
            [0.19, frontZ - 0.02],
            [0.18, frontZ + 0.14],
            [0.06, frontZ + 0.08],
          ],
          0.02,
          0.004,
          0.004,
        ),
        platinumGoldMat,
      );
      lowerTusk.scale.x = side;
      lowerTusk.position.set(0, 0.56, 0);
      lowerTusk.rotation.x = 0.18;
      lowerTusk.rotation.z = side * -0.22;
      bikeBody.add(lowerTusk);

      // Forward metallic gold chevron armor shield framing the violet turbine
      bikeBody.add(
        createPivotedSidePanel(goldForwardChevronShieldGeo, platinumGoldMat, {
          x: side * 0.198,
          pivotY: 0.52,
          pivotZ: -0.32,
          rotZ: side * -0.04,
          castShadow: true,
        }),
      );

      // Violet LED edge lining the forward gold chevron shield
      const shieldVioletTrim = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.22, 0.74, -0.3),
          new THREE.Vector3(side * 0.235, 0.57, -0.19),
          new THREE.Vector3(side * 0.225, 0.34, -0.35),
          new THREE.Vector3(side * 0.205, 0.24, -0.06),
        ],
        0.0095,
        panelMat,
        18,
      );
      bikeBody.add(shieldVioletTrim);

      // SIGNATURE OMEGA FEATURE 1: Armored Oval Electric-Violet Mid-Core Plasma Turbine
      const ovalTurbine = buildDuctedTurbineCore({
        radius: 0.145,
        depth: 0.088,
        bladeCount: 10,
        housingMat: obsidianMat,
        bladeMat: platinumGoldMat,
        coreMat: mats.darkAlloy,
        glowMat: panelMat,
      });
      ovalTurbine.scale.set(1, 0.86, 1.12);
      ovalTurbine.position.set(side * 0.182, 0.54, -0.03);
      if (side < 0) ovalTurbine.rotation.y = Math.PI;
      bikeBody.add(ovalTurbine);

      // SIGNATURE OMEGA FEATURE 2: 4 Stacked Overlapping Serrated Gold Aerodynamic Gill Fins
      for (let g = 0; g < 4; g += 1) {
        const zStart = 0.02 + g * 0.105;
        const yBase = 0.35 + g * 0.068;
        const gillGeo = createSideExtrudedGeometry(
          [
            [zStart, yBase],
            [zStart + 0.17, yBase + 0.095],
            [zStart + 0.24, yBase + 0.065],
            [zStart + 0.09, yBase - 0.03],
          ],
          0.032,
          0.004,
          0.004,
        );
        bikeBody.add(
          createPivotedSidePanel(gillGeo, platinumGoldMat, {
            x: side * (0.195 - g * 0.008),
            pivotY: yBase,
            pivotZ: zStart + 0.08,
            rotZ: side * -0.12,
            rotY: side * 0.12,
            castShadow: true,
          }),
        );

        // Glowing electric-violet seam tucked under each gold gill fin
        const gillPlasma = createGlowingTubeRibbon(
          [
            new THREE.Vector3(side * (0.19 - g * 0.007), yBase - 0.005, zStart + 0.015),
            new THREE.Vector3(side * (0.2 - g * 0.007), yBase + 0.055, zStart + 0.16),
          ],
          0.0075,
          panelMat,
          8,
        );
        bikeBody.add(gillPlasma);
      }

      // Tiered outward-flared gold tail wing blades (compact, ending over rear tire)
      bikeBody.add(
        createPivotedSidePanel(goldTailWingBladeGeo, platinumGoldMat, {
          x: side * 0.12,
          pivotY: 0.83,
          pivotZ: 0.55,
          rotZ: side * -0.22,
          rotY: side * 0.14,
          castShadow: true,
        }),
      );

      bikeBody.add(
        createPivotedSidePanel(goldTailWingBladeGeo, platinumGoldMat, {
          x: side * 0.145,
          pivotY: 0.76,
          pivotZ: 0.58,
          rotZ: side * -0.32,
          rotY: side * 0.18,
          scale: [0.85, 0.78, 0.85],
        }),
      );

      const tailVioletAccent = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.12, design.seatHeightM + 0.11, 0.44),
          new THREE.Vector3(side * 0.165, design.seatHeightM + 0.22, tailTipZ + 0.01),
        ],
        0.009,
        panelMat,
        10,
      );
      bikeBody.add(tailVioletAccent);
    });

    // Front View: Luxury Gold DRL + Electric-Violet Photonic LED Headlights & Crystal Covers
    [-1, 1].forEach((side) => {
      const upperGoldDrl = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.035, 0.65, noseTipZ + 0.005),
          new THREE.Vector3(side * 0.125, 0.73, noseTipZ + 0.05),
          new THREE.Vector3(side * 0.185, 0.79, noseTipZ + 0.115),
        ],
        0.0125,
        drlMat,
        12,
      );
      bikeBody.add(upperGoldDrl);

      const proj = new THREE.Mesh(
        new THREE.SphereGeometry(0.025, 14, 12),
        mats.headlightLed,
      );
      proj.scale.set(1.22, 0.74, 0.54);
      proj.position.set(side * 0.086, 0.688, noseTipZ + 0.024);
      proj.rotation.y = side * -0.4;
      bikeBody.add(proj);

      const lensCover = new THREE.Mesh(
        new THREE.SphereGeometry(0.031, 12, 10),
        mats.headlightGlass,
      );
      lensCover.scale.set(1.3, 0.8, 0.45);
      lensCover.position.set(side * 0.086, 0.688, noseTipZ + 0.018);
      lensCover.rotation.y = side * -0.4;
      lensCover.renderOrder = 4;
      bikeBody.add(lensCover);

      const cheekFangViolet = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.05, 0.59, noseTipZ + 0.02),
          new THREE.Vector3(side * 0.165, 0.665, noseTipZ + 0.11),
        ],
        0.01,
        panelMat,
        10,
      );
      bikeBody.add(cheekFangViolet);

      // Gold canopy brow trim & violet NOS contour surge rail
      const goldSpineAccent = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.14, 0.84, frontZ - 0.02),
          new THREE.Vector3(side * 0.175, 0.96, -0.08),
        ],
        0.0055,
        goldHardwareMat,
        12,
      );
      bikeBody.add(goldSpineAccent);

      const omegaNosChannel = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.205, 0.52, -0.34),
          new THREE.Vector3(side * 0.215, 0.36, -0.29),
          new THREE.Vector3(side * 0.205, 0.25, -0.02),
        ],
        0.007,
        nosChannelMat,
        14,
      );
      bikeBody.add(omegaNosChannel);

      const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.16), mats.headlightGlow);
      halo.position.set(side * 0.085, 0.695, noseTipZ - 0.038);
      halo.renderOrder = 5;
      bikeBody.add(halo);
      headlightGlowMeshes.push(halo);
    });

    // Rear View: Electric-Violet Diamond/V Taillight Core + Vertical Quantum Thruster Vent
    const rearCoreFrame = new THREE.Mesh(
      new THREE.TorusGeometry(0.088, 0.018, 10, 4),
      platinumGoldMat,
    );
    rearCoreFrame.position.set(0, design.seatHeightM + 0.095, tailTipZ - 0.01);
    bikeBody.add(rearCoreFrame);

    const rearVioletDiamond = new THREE.Mesh(
      new THREE.TorusGeometry(0.072, 0.011, 10, 4),
      mats.taillightLed,
    );
    rearVioletDiamond.position.set(0, design.seatHeightM + 0.095, tailTipZ + 0.008);
    bikeBody.add(rearVioletDiamond);

    [-1, 1].forEach((side) => {
      const hipTaillight = createGlowingTubeRibbon(
        [
          new THREE.Vector3(side * 0.055, design.seatHeightM + 0.11, tailTipZ + 0.005),
          new THREE.Vector3(side * 0.14, design.seatHeightM + 0.175, tailTipZ - 0.025),
        ],
        0.01,
        mats.taillightLed,
        8,
      );
      bikeBody.add(hipTaillight);
    });

    taillightGlowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.4, 0.24),
      mats.taillightGlow,
    );
    taillightGlowMesh.position.set(0, design.seatHeightM + 0.1, tailTipZ + 0.035);
    taillightGlowMesh.renderOrder = 5;
    bikeBody.add(taillightGlowMesh);

    const centerSingularityPlume = createAdditiveThrusterPlume(energyHex, 0.075, 0.85);
    centerSingularityPlume.group.position.set(0, design.seatHeightM + 0.095, tailTipZ);
    bikeBody.add(centerSingularityPlume.group);
    thrusterCones.push(centerSingularityPlume.cone);
    thrusterMats.push(centerSingularityPlume.mat);

    // Bi-Plane Gold & Violet Quantum Vector Wings (tucked cleanly into flank/tail on ground, flare open in flight)
    [-1, 1].forEach((side) => {
      const upperWing = new THREE.Group();
      const upperFoil = new THREE.Mesh(
        createTopExtrudedGeometry(
          [
            [0.0, -0.095],
            [side * 0.42, 0.04],
            [side * 0.36, 0.16],
            [0.0, 0.07],
          ],
          0.016,
          0.004,
          0.004,
        ),
        obsidianMat,
      );
      upperWing.add(upperFoil);
      const upperGoldEdge = createGlowingTubeRibbon(
        [
          new THREE.Vector3(0, 0, -0.09),
          new THREE.Vector3(side * 0.41, 0, 0.04),
        ],
        0.0085,
        platinumGoldMat,
        8,
      );
      upperWing.add(upperGoldEdge);
      const upperVioletEdge = createGlowingTubeRibbon(
        [
          new THREE.Vector3(0, 0, 0.065),
          new THREE.Vector3(side * 0.35, 0, 0.155),
        ],
        0.0065,
        panelMat,
        8,
      );
      upperWing.add(upperVioletEdge);

      const uRetPos: [number, number, number] = [side * 0.125, 0.83, 0.27];
      const uDepPos: [number, number, number] = [side * 0.185, 0.89, 0.26];
      const uRetRot: [number, number, number] = [0.05, side * -1.28, side * -0.44];
      upperWing.position.set(...uRetPos);
      upperWing.rotation.set(...uRetRot);
      bikeBody.add(upperWing);
      pods.push({
        group: upperWing,
        retractedPos: uRetPos,
        deployedPos: uDepPos,
        retractedRot: uRetRot,
        deployedRot: [-0.04, side * -0.18, side * 0.24],
      });

      const lowerWing = new THREE.Group();
      const lowerFoil = new THREE.Mesh(
        createTopExtrudedGeometry(
          [
            [0.0, -0.08],
            [side * 0.36, 0.03],
            [side * 0.31, 0.14],
            [0.0, 0.065],
          ],
          0.015,
          0.004,
          0.004,
        ),
        platinumGoldMat,
      );
      lowerWing.add(lowerFoil);

      const gravPlume = createAdditiveThrusterPlume(energyHex, 0.05, 0.5);
      gravPlume.group.rotation.x = Math.PI / 2;
      gravPlume.group.position.set(side * 0.22, -0.018, 0.04);
      lowerWing.add(gravPlume.group);
      thrusterCones.push(gravPlume.cone);
      thrusterMats.push(gravPlume.mat);

      const lRetPos: [number, number, number] = [side * 0.145, 0.54, 0.2];
      const lDepPos: [number, number, number] = [side * 0.2, 0.56, 0.21];
      const lRetRot: [number, number, number] = [-0.04, side * -1.28, side * 0.4];
      lowerWing.position.set(...lRetPos);
      lowerWing.rotation.set(...lRetRot);
      bikeBody.add(lowerWing);
      pods.push({
        group: lowerWing,
        retractedPos: lRetPos,
        deployedPos: lDepPos,
        retractedRot: lRetRot,
        deployedRot: [0.02, side * -0.16, side * -0.18],
      });
    });
  }

  // --- INTEGRATED AMBER TURN INDICATORS (FRONT FAIRING CHEEKS & COMPACT TAIL) ---
  const frontLeftInd = buildIndicatorPod({
    side: -1,
    isRear: false,
    ledMat: mats.indicatorLeftLed,
    glowMat: mats.indicatorLeftGlow,
    housingMat: mats.darkAlloy,
    scale: 0.95,
  });
  const frontRightInd = buildIndicatorPod({
    side: 1,
    isRear: false,
    ledMat: mats.indicatorRightLed,
    glowMat: mats.indicatorRightGlow,
    housingMat: mats.darkAlloy,
    scale: 0.95,
  });
  frontLeftInd.pod.position.set(-0.22, 0.76, steeringHeadZ - 0.06);
  frontRightInd.pod.position.set(0.22, 0.76, steeringHeadZ - 0.06);
  bikeBody.add(frontLeftInd.pod, frontRightInd.pod);

  const rearLeftInd = buildIndicatorPod({
    side: -1,
    isRear: true,
    ledMat: mats.indicatorLeftLed,
    glowMat: mats.indicatorLeftGlow,
    housingMat: mats.darkAlloy,
    scale: 0.9,
  });
  const rearRightInd = buildIndicatorPod({
    side: 1,
    isRear: true,
    ledMat: mats.indicatorRightLed,
    glowMat: mats.indicatorRightGlow,
    housingMat: mats.darkAlloy,
    scale: 0.9,
  });
  rearLeftInd.pod.position.set(-0.138, design.seatHeightM + 0.045, tailTipZ - 0.06);
  rearRightInd.pod.position.set(0.138, design.seatHeightM + 0.045, tailTipZ - 0.06);
  bikeBody.add(rearLeftInd.pod, rearRightInd.pod);

  const indicatorLeftPods: THREE.Object3D[] = [frontLeftInd.pod, rearLeftInd.pod];
  const indicatorRightPods: THREE.Object3D[] = [frontRightInd.pod, rearRightInd.pod];
  const indicatorLeftGlows: THREE.Mesh[] = [frontLeftInd.glow, rearLeftInd.glow];
  const indicatorRightGlows: THREE.Mesh[] = [frontRightInd.glow, rearRightInd.glow];

  // --- FOOTPEG & RIDER ANCHORS ---
  const leftFootpegAnchor = new THREE.Object3D();
  const rightFootpegAnchor = new THREE.Object3D();
  leftFootpegAnchor.name = 'LeftFootpegAnchor';
  rightFootpegAnchor.name = 'RightFootpegAnchor';

  [-1, 1].forEach((side) => {
    const bracketCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.16, pivotY + 0.04, design.footpegZ - 0.09),
      new THREE.Vector3(side * 0.21, design.footpegY, design.footpegZ),
    ]);
    bikeBody.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(bracketCurve, 6, 0.011, 6, false),
        mats.frameMetal,
      ),
    );
    const peg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.09, 8),
      mats.chrome,
    );
    peg.rotation.z = Math.PI / 2;
    peg.position.set(side * 0.24, design.footpegY, design.footpegZ);
    bikeBody.add(peg);

    const anchor = side < 0 ? leftFootpegAnchor : rightFootpegAnchor;
    anchor.position.set(side * 0.24, design.footpegY + 0.035, design.footpegZ);
    bikeBody.add(anchor);
  });

  const riderSeatMount = new THREE.Group();
  riderSeatMount.name = 'RiderSeatMount';
  riderSeatMount.position.set(0, design.seatHeightM, 0.21);
  bikeBody.add(riderSeatMount);

  const cameraChaseAnchor = new THREE.Object3D();
  cameraChaseAnchor.name = 'CameraChaseAnchor';
  cameraChaseAnchor.position.set(0, 1.48, 3.45);
  bikeBody.add(cameraChaseAnchor);

  let headlightBeam: THREE.SpotLight | null = null;
  const beamColor = new THREE.Color(
    customization?.headlightColorHex || lightingAudioConfig.headlight.defaultLensHex,
  );
  if (mode === 'racing') {
    const low = lightingAudioConfig.headlight.lowBeam;
    headlightBeam = new THREE.SpotLight(
      beamColor,
      low.intensity,
      low.distance,
      low.angle,
      low.penumbra,
      1.25,
    );
    headlightBeam.position.set(0, 0.72, noseTipZ - 0.03);
    headlightBeam.target.position.set(0, low.targetY, noseTipZ - 0.03 + low.targetZ);
    bikeBody.add(headlightBeam);
    bikeBody.add(headlightBeam.target);
  }

  // Nitrous Plasma Afterburner Flame Group positioned right at compact tail vent
  const nitroFlameGroup = new THREE.Group();
  nitroFlameGroup.name = 'NitroExhaustFlameFX';
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(energyHex),
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const outerConeGeo = new THREE.ConeGeometry(0.082, 0.92, 12);
  outerConeGeo.rotateX(Math.PI / 2);
  outerConeGeo.translate(0, 0, 0.44);
  const innerConeGeo = new THREE.ConeGeometry(0.04, 0.56, 10);
  innerConeGeo.rotateX(Math.PI / 2);
  innerConeGeo.translate(0, 0, 0.27);
  nitroFlameGroup.add(
    new THREE.Mesh(outerConeGeo, flameOuterMat),
    new THREE.Mesh(innerConeGeo, flameInnerMat),
  );
  nitroFlameGroup.position.set(0, design.seatHeightM + 0.05, tailTipZ - 0.02);
  nitroFlameGroup.visible = false;
  bikeBody.add(nitroFlameGroup);

  const glowColor = new THREE.Color(energyHex);
  const underglowPoolTex = createUnderglowPoolTexture();
  const underglowMat = new THREE.MeshBasicMaterial({
    map: underglowPoolTex,
    color: glowColor,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const underglowGeo = new THREE.PlaneGeometry(1.18, design.wheelbaseM * 1.42);
  underglowGeo.rotateX(-Math.PI / 2);
  const underglowMesh = new THREE.Mesh(underglowGeo, underglowMat);
  underglowMesh.position.set(0, 0.022, 0.02);
  underglowMesh.visible = mode === 'showroom' || customization?.visualFx === 'underglow';
  leanPivot.add(underglowMesh);

  const kinematics: MotorcycleKinematicsMetrics = {
    wheelbaseM: design.wheelbaseM,
    frontRadius,
    rearRadius,
    frontTireHalfWidth: design.frontTireWidthM * 0.5,
    rearTireHalfWidth: design.rearTireWidthM * 0.5,
    frontZ,
    rearZ,
    steeringHeadZ,
    steeringHeadY,
    pivotZ,
    pivotY,
    rakeRad,
    forkLength,
  };

  const flightAnimHandles: FlightBikeAnimHandles = {
    pods,
    thrusterCones,
    thrusterMats,
    emissivePanelMats,
    wheelGlowMats,
    nosGlowMats,
    drlMats,
    brakeRotorGlowMats,
    brakeCaliperGlowMats,
    brakePulseMeshes,
    shadowMesh,
  };

  return {
    root,
    leanPivot,
    wheeliePivot,
    bikeBody,
    steeringPivot,
    frontForkSlider,
    frontWheelMount,
    frontWheelSpin,
    rearWheelSpin,
    rearSwingarmPivot,
    riderSeatMount,
    leftGripAnchor,
    rightGripAnchor,
    leftFootpegAnchor,
    rightFootpegAnchor,
    cameraChaseAnchor,
    headlightBeam,
    headlightGlowMeshes,
    taillightGlowMesh,
    indicatorLeftPods,
    indicatorRightPods,
    indicatorLeftGlows,
    indicatorRightGlows,
    nitroFlameGroup,
    underglowMesh,
    shadowMesh,
    flightAnimHandles,
    materials: mats,
    kinematics,
    lightingAudioConfig,
  };
}
