import * as THREE from 'three';

export type VehicleArchetype =
  | 'sedan'
  | 'coupe'
  | 'suv'
  | 'sports-car'
  | 'delivery-van'
  | 'bus'
  | 'truck';

interface TrafficVehicleInstance {
  group: THREE.Group;
  archetype: VehicleArchetype;
  laneIndex: number;
  targetLaneIndex: number;
  laneChangeCooldown: number;
  signalLeadTimer: number;
  isChangingLane: boolean;
  speedMs: number;
  baseSpeedMs: number;
  widthM: number;
  lengthM: number;
  nearMissAwarded: boolean;
  overtakeAwarded: boolean;
  collisionCooldown: number;
  active: boolean;
  leftBlinkerMat: THREE.MeshStandardMaterial;
  rightBlinkerMat: THREE.MeshStandardMaterial;
}

export interface TrafficInteractionResult {
  nearMissTriggered: boolean;
  overtakesTriggered: number;
  collisionTriggered: boolean;
  collisionPushDir: number;
  proximityWarning: boolean;
}

// 4 highway lanes (centered across 21m road deck)
const LANE_CENTERS_X = [-6.9, -2.35, 2.35, 6.9];

const VEHICLE_COLORS = [
  0x263242, // Slate Metallic
  0x9ca3af, // Titanium Silver
  0x181c24, // Obsidian Black
  0x991b1b, // Deep Burgundy
  0x1e3a5f, // Midnight Blue
  0xd1d5db, // Pearl White
  0x475569, // Graphite
];

const SPORTS_COLORS = [
  0xdc2626, // Racing Red
  0xf59e0b, // Solar Yellow
  0x2563eb, // Cobalt Blue
  0x10b981, // Emerald
  0xea580c, // Track Orange
];

const BUS_COLORS = [0x1d4ed8, 0x0f766e, 0xd97706];
const TRUCK_CAB_COLORS = [0x991b1b, 0x1e3a5f, 0x334155, 0x0f766e];
const DELIVERY_VAN_COLORS = [0xe2e8f0, 0xf8fafc, 0xfde68a, 0xbfdbfe];

export class TrafficSystem {
  public readonly group = new THREE.Group();
  private vehicles: TrafficVehicleInstance[] = [];
  private sharedMaterials: THREE.Material[] = [];
  private sharedGeometries: THREE.BufferGeometry[] = [];
  private headlightMaterials: THREE.MeshStandardMaterial[] = [];
  private taillightMaterials: THREE.MeshStandardMaterial[] = [];
  private contactShadowTexture: THREE.CanvasTexture;

  private densityMultiplier = 1.0;
  private maxActiveCap = 24;
  private elapsedTime = 0;

  constructor(vehicleCount = 24) {
    this.group.name = 'TrafficVehiclePool';
    this.contactShadowTexture = this.createContactShadowTexture();
    this.initPool(vehicleCount);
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
    const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, 56);
    grad.addColorStop(0, 'rgba(0,0,0,0.68)');
    grad.addColorStop(0.58, 'rgba(0,0,0,0.28)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /**
   * Builds composite traffic vehicles.
   * Preserves existing sedan, coupe, and suv geometry intact while adding sports-car, bus, and truck.
   */
  private buildCompositeVehicle(
    archetype: VehicleArchetype,
    paintHex: number,
  ): {
    group: THREE.Group;
    widthM: number;
    lengthM: number;
    leftBlinkerMat: THREE.MeshStandardMaterial;
    rightBlinkerMat: THREE.MeshStandardMaterial;
  } {
    const root = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: paintHex,
      roughness: archetype === 'sports-car' ? 0.16 : 0.28,
      metalness: archetype === 'sports-car' ? 0.78 : 0.65,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0b1018,
      roughness: 0.08,
      metalness: 0.92,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x12151c,
      roughness: 0.78,
      metalness: 0.18,
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x111318,
      roughness: 0.88,
      metalness: 0.06,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xb8c2d1,
      roughness: 0.25,
      metalness: 0.88,
    });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe6f2ff,
      emissiveIntensity: 3.1,
      roughness: 0.1,
    });
    const taillightMat = new THREE.MeshStandardMaterial({
      color: 0xff1e38,
      emissive: 0xef4444,
      emissiveIntensity: 3.2,
      roughness: 0.15,
    });
    const leftBlinkerMat = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      emissive: 0xf59e0b,
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    const rightBlinkerMat = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      emissive: 0xf59e0b,
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    this.headlightMaterials.push(headlightMat);
    this.taillightMaterials.push(taillightMat);

    this.sharedMaterials.push(
      bodyMat,
      glassMat,
      trimMat,
      tireMat,
      rimMat,
      headlightMat,
      taillightMat,
      leftBlinkerMat,
      rightBlinkerMat,
      shadowMat,
    );

    // Helper to add flashing rear turn signals
    const addBlinkers = (w: number, len: number, y: number) => {
      const bGeo = new THREE.BoxGeometry(0.24, 0.1, 0.09);
      const lb = new THREE.Mesh(bGeo, leftBlinkerMat);
      lb.position.set(-w * 0.41, y, len * 0.5 + 0.03);
      root.add(lb);

      const rb = new THREE.Mesh(bGeo, rightBlinkerMat);
      rb.position.set(w * 0.41, y, len * 0.5 + 0.03);
      root.add(rb);
      this.sharedGeometries.push(bGeo);
    };

    // Helper to add wheels
    const addWheels = (
      wheelRadius: number,
      tireWidth: number,
      wheelX: number,
      zCoords: number[],
    ) => {
      const tireGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, tireWidth, 14);
      tireGeo.rotateZ(Math.PI / 2);
      const rimGeo = new THREE.CylinderGeometry(
        wheelRadius * 0.62,
        wheelRadius * 0.62,
        tireWidth + 0.015,
        10,
      );
      rimGeo.rotateZ(Math.PI / 2);
      this.sharedGeometries.push(tireGeo, rimGeo);

      for (const wz of zCoords) {
        for (const wx of [-wheelX, wheelX]) {
          const tire = new THREE.Mesh(tireGeo, tireMat);
          tire.position.set(wx, wheelRadius, wz);
          root.add(tire);

          const rim = new THREE.Mesh(rimGeo, rimMat);
          rim.position.set(wx, wheelRadius, wz);
          root.add(rim);
        }
      }
    };

    // -------------------------------------------------------------------------
    // PRESERVED ORIGINAL MODELS: sedan, coupe, suv (100% geometry intact!)
    // -------------------------------------------------------------------------
    if (archetype === 'sedan' || archetype === 'coupe' || archetype === 'suv') {
      const isSuv = archetype === 'suv';
      const isCoupe = archetype === 'coupe';

      const width = isSuv ? 2.02 : 1.88;
      const length = isSuv ? 4.72 : isCoupe ? 4.32 : 4.55;
      const bodyHeight = isSuv ? 0.78 : isCoupe ? 0.54 : 0.62;
      const cabinHeight = isSuv ? 0.68 : isCoupe ? 0.44 : 0.52;
      const cabinLength = isSuv ? 2.75 : isCoupe ? 1.85 : 2.18;

      const shadowGeo = new THREE.PlaneGeometry(width * 1.28, length * 1.18);
      shadowGeo.rotateX(-Math.PI / 2);
      const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.position.y = 0.04;
      root.add(shadowMesh);

      const sillGeo = new THREE.BoxGeometry(width * 0.98, 0.2, length * 1.01);
      const sillMesh = new THREE.Mesh(sillGeo, trimMat);
      sillMesh.position.y = 0.3;
      root.add(sillMesh);

      const hullGeo = new THREE.BoxGeometry(width, bodyHeight, length);
      const hullMesh = new THREE.Mesh(hullGeo, bodyMat);
      hullMesh.position.y = 0.36 + bodyHeight * 0.5;
      hullMesh.castShadow = true;
      hullMesh.receiveShadow = true;
      root.add(hullMesh);

      const cabinGeo = new THREE.BoxGeometry(width * 0.82, cabinHeight, cabinLength);
      const cabinMesh = new THREE.Mesh(cabinGeo, glassMat);
      cabinMesh.position.set(
        0,
        0.36 + bodyHeight + cabinHeight * 0.44,
        isSuv ? 0.12 : 0.18,
      );
      root.add(cabinMesh);

      const roofGeo = new THREE.BoxGeometry(width * 0.78, 0.08, cabinLength * 0.86);
      const roofMesh = new THREE.Mesh(roofGeo, bodyMat);
      roofMesh.position.set(
        0,
        0.36 + bodyHeight + cabinHeight * 0.88,
        isSuv ? 0.12 : 0.18,
      );
      root.add(roofMesh);

      const headGeo = new THREE.BoxGeometry(0.42, 0.13, 0.08);
      [-width * 0.32, width * 0.32].forEach((hx) => {
        const lamp = new THREE.Mesh(headGeo, headlightMat);
        lamp.position.set(hx, 0.56, -length * 0.5 - 0.02);
        root.add(lamp);
      });

      const tailBarGeo = new THREE.BoxGeometry(width * 0.86, 0.11, 0.08);
      const tailBar = new THREE.Mesh(tailBarGeo, taillightMat);
      tailBar.position.set(0, 0.64, length * 0.5 + 0.02);
      root.add(tailBar);

      const diffuserGeo = new THREE.BoxGeometry(width * 0.72, 0.14, 0.1);
      const diffuser = new THREE.Mesh(diffuserGeo, trimMat);
      diffuser.position.set(0, 0.28, length * 0.5 + 0.02);
      root.add(diffuser);

      addBlinkers(width, length, 0.78);
      addWheels(isSuv ? 0.38 : 0.33, 0.26, width * 0.48, [
        -length * 0.31,
        length * 0.31,
      ]);

      this.sharedGeometries.push(
        shadowGeo,
        sillGeo,
        hullGeo,
        cabinGeo,
        roofGeo,
        headGeo,
        tailBarGeo,
        diffuserGeo,
      );

      return { group: root, widthM: width, lengthM: length, leftBlinkerMat, rightBlinkerMat };
    }

    // -------------------------------------------------------------------------
    // NEW ARCHETYPE 1: SPORTS CAR (low wide supercar profile + rear GT wing)
    // -------------------------------------------------------------------------
    if (archetype === 'sports-car') {
      const width = 2.02;
      const length = 4.46;

      const shadowGeo = new THREE.PlaneGeometry(width * 1.28, length * 1.18);
      shadowGeo.rotateX(-Math.PI / 2);
      const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.position.y = 0.04;
      root.add(shadowMesh);

      const splitterGeo = new THREE.BoxGeometry(width * 1.02, 0.14, length * 1.03);
      const splitter = new THREE.Mesh(splitterGeo, trimMat);
      splitter.position.y = 0.22;
      root.add(splitter);

      const hullGeo = new THREE.BoxGeometry(width, 0.48, length);
      const hull = new THREE.Mesh(hullGeo, bodyMat);
      hull.position.y = 0.48;
      hull.castShadow = true;
      root.add(hull);

      const cabinGeo = new THREE.BoxGeometry(width * 0.76, 0.38, 1.72);
      const cabin = new THREE.Mesh(cabinGeo, glassMat);
      cabin.position.set(0, 0.88, 0.06);
      root.add(cabin);

      const roofGeo = new THREE.BoxGeometry(width * 0.7, 0.06, 1.25);
      const roof = new THREE.Mesh(roofGeo, bodyMat);
      roof.position.set(0, 1.08, 0.08);
      root.add(roof);

      // Rear GT carbon wing
      const wingBladeGeo = new THREE.BoxGeometry(width * 0.94, 0.06, 0.28);
      const wingBlade = new THREE.Mesh(wingBladeGeo, trimMat);
      wingBlade.position.set(0, 0.98, length * 0.44);
      root.add(wingBlade);

      const wingStrutGeo = new THREE.BoxGeometry(0.06, 0.28, 0.2);
      [-0.48, 0.48].forEach((sx) => {
        const strut = new THREE.Mesh(wingStrutGeo, trimMat);
        strut.position.set(sx, 0.82, length * 0.42);
        root.add(strut);
      });

      const headGeo = new THREE.BoxGeometry(0.46, 0.09, 0.08);
      [-width * 0.34, width * 0.34].forEach((hx) => {
        const lamp = new THREE.Mesh(headGeo, headlightMat);
        lamp.position.set(hx, 0.52, -length * 0.5 - 0.02);
        root.add(lamp);
      });

      const tailGeo = new THREE.BoxGeometry(width * 0.9, 0.09, 0.08);
      const tail = new THREE.Mesh(tailGeo, taillightMat);
      tail.position.set(0, 0.58, length * 0.5 + 0.02);
      root.add(tail);

      addBlinkers(width, length, 0.68);
      addWheels(0.32, 0.3, width * 0.48, [-length * 0.32, length * 0.32]);

      this.sharedGeometries.push(
        shadowGeo,
        splitterGeo,
        hullGeo,
        cabinGeo,
        roofGeo,
        wingBladeGeo,
        wingStrutGeo,
        headGeo,
        tailGeo,
      );

      return { group: root, widthM: width, lengthM: length, leftBlinkerMat, rightBlinkerMat };
    }

    // -------------------------------------------------------------------------
    // NEW ARCHETYPE: COMMERCIAL DELIVERY VAN (express courier cargo van)
    // -------------------------------------------------------------------------
    if (archetype === 'delivery-van') {
      const width = 2.08;
      const length = 5.45;

      const stripeMat = new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        roughness: 0.34,
        metalness: 0.45,
      });
      this.sharedMaterials.push(stripeMat);

      const shadowGeo = new THREE.PlaneGeometry(width * 1.24, length * 1.15);
      shadowGeo.rotateX(-Math.PI / 2);
      const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.position.y = 0.04;
      root.add(shadowMesh);

      // Lower chassis skirt
      const skirtGeo = new THREE.BoxGeometry(width * 0.98, 0.24, length * 1.01);
      const skirt = new THREE.Mesh(skirtGeo, trimMat);
      skirt.position.y = 0.36;
      root.add(skirt);

      // Forward cab nose (-Z front)
      const noseGeo = new THREE.BoxGeometry(width * 0.96, 0.96, 1.48);
      const nose = new THREE.Mesh(noseGeo, bodyMat);
      nose.position.set(0, 0.92, -length * 0.5 + 0.78);
      nose.castShadow = true;
      root.add(nose);

      // Forward windshield & side cab glass
      const windshieldGeo = new THREE.BoxGeometry(width * 0.9, 0.72, 1.18);
      const windshield = new THREE.Mesh(windshieldGeo, glassMat);
      windshield.position.set(0, 1.62, -length * 0.5 + 1.08);
      root.add(windshield);

      // Tall rear cargo body (+Z)
      const cargoBodyGeo = new THREE.BoxGeometry(width, 1.88, length - 1.38);
      const cargoBody = new THREE.Mesh(cargoBodyGeo, bodyMat);
      cargoBody.position.set(0, 1.38, 0.68);
      cargoBody.castShadow = true;
      cargoBody.receiveShadow = true;
      root.add(cargoBody);

      // Courier side accent band
      const stripeGeo = new THREE.BoxGeometry(width * 1.01, 0.22, length - 1.5);
      const stripe = new THREE.Mesh(stripeGeo, stripeMat);
      stripe.position.set(0, 1.18, 0.68);
      root.add(stripe);

      // Front headlights
      const headGeo = new THREE.BoxGeometry(0.4, 0.16, 0.08);
      [-width * 0.34, width * 0.34].forEach((hx) => {
        const lamp = new THREE.Mesh(headGeo, headlightMat);
        lamp.position.set(hx, 0.72, -length * 0.5 - 0.02);
        root.add(lamp);
      });

      // Vertical rear cargo taillights + high roof brake marker
      const tailGeo = new THREE.BoxGeometry(0.18, 0.62, 0.08);
      [-width * 0.42, width * 0.42].forEach((tx) => {
        const tl = new THREE.Mesh(tailGeo, taillightMat);
        tl.position.set(tx, 1.02, length * 0.5 + 0.02);
        root.add(tl);
      });

      const topBrakeGeo = new THREE.BoxGeometry(0.64, 0.09, 0.08);
      const topBrake = new THREE.Mesh(topBrakeGeo, taillightMat);
      topBrake.position.set(0, 2.24, length * 0.5 + 0.02);
      root.add(topBrake);

      addBlinkers(width, length, 1.44);
      addWheels(0.39, 0.28, width * 0.47, [-length * 0.32, length * 0.32]);

      this.sharedGeometries.push(
        shadowGeo,
        skirtGeo,
        noseGeo,
        windshieldGeo,
        cargoBodyGeo,
        stripeGeo,
        headGeo,
        tailGeo,
        topBrakeGeo,
      );

      return { group: root, widthM: width, lengthM: length, leftBlinkerMat, rightBlinkerMat };
    }

    // -------------------------------------------------------------------------
    // NEW ARCHETYPE 2: METROPOLITAN TRANSIT BUS
    // -------------------------------------------------------------------------
    if (archetype === 'bus') {
      const width = 2.42;
      const length = 9.4;

      const shadowGeo = new THREE.PlaneGeometry(width * 1.24, length * 1.12);
      shadowGeo.rotateX(-Math.PI / 2);
      const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.position.y = 0.04;
      root.add(shadowMesh);

      const lowerGeo = new THREE.BoxGeometry(width, 1.12, length);
      const lower = new THREE.Mesh(lowerGeo, bodyMat);
      lower.position.y = 0.96;
      lower.castShadow = true;
      root.add(lower);

      const windowBandGeo = new THREE.BoxGeometry(width * 1.005, 1.08, length * 0.96);
      const windowBand = new THREE.Mesh(windowBandGeo, glassMat);
      windowBand.position.y = 2.04;
      root.add(windowBand);

      const upperRoofGeo = new THREE.BoxGeometry(width * 0.98, 0.42, length * 0.99);
      const upperRoof = new THREE.Mesh(upperRoofGeo, bodyMat);
      upperRoof.position.y = 2.76;
      root.add(upperRoof);

      const acUnitGeo = new THREE.BoxGeometry(width * 0.62, 0.24, 3.6);
      const acUnit = new THREE.Mesh(acUnitGeo, trimMat);
      acUnit.position.set(0, 3.08, 0.2);
      root.add(acUnit);

      // Front headlights + amber destination header
      const headGeo = new THREE.BoxGeometry(0.42, 0.18, 0.08);
      [-width * 0.36, width * 0.36].forEach((hx) => {
        const lamp = new THREE.Mesh(headGeo, headlightMat);
        lamp.position.set(hx, 0.72, -length * 0.5 - 0.02);
        root.add(lamp);
      });

      const tailGeo = new THREE.BoxGeometry(0.32, 0.56, 0.08);
      [-width * 0.4, width * 0.4].forEach((tx) => {
        const tl = new THREE.Mesh(tailGeo, taillightMat);
        tl.position.set(tx, 0.96, length * 0.5 + 0.02);
        root.add(tl);
      });

      // Upper rear safety marker bar
      const topMarkerGeo = new THREE.BoxGeometry(width * 0.72, 0.1, 0.08);
      const topMarker = new THREE.Mesh(topMarkerGeo, taillightMat);
      topMarker.position.set(0, 2.78, length * 0.5 + 0.02);
      root.add(topMarker);

      addBlinkers(width, length, 1.38);
      addWheels(0.48, 0.34, width * 0.47, [-length * 0.33, length * 0.28, length * 0.4]);

      this.sharedGeometries.push(
        shadowGeo,
        lowerGeo,
        windowBandGeo,
        upperRoofGeo,
        acUnitGeo,
        headGeo,
        tailGeo,
        topMarkerGeo,
      );

      return { group: root, widthM: width, lengthM: length, leftBlinkerMat, rightBlinkerMat };
    }

    // -------------------------------------------------------------------------
    // NEW ARCHETYPE 3: COMMERCIAL FREIGHT TRUCK
    // -------------------------------------------------------------------------
    const width = 2.4;
    const length = 8.6;

    const cargoMat = new THREE.MeshStandardMaterial({
      color: 0xdbe2eb,
      roughness: 0.48,
      metalness: 0.32,
    });
    this.sharedMaterials.push(cargoMat);

    const shadowGeo = new THREE.PlaneGeometry(width * 1.24, length * 1.12);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.y = 0.04;
    root.add(shadowMesh);

    // Steel chassis rail
    const chassisGeo = new THREE.BoxGeometry(width * 0.86, 0.34, length * 0.96);
    const chassis = new THREE.Mesh(chassisGeo, trimMat);
    chassis.position.y = 0.62;
    root.add(chassis);

    // Forward tractor cab (-Z front)
    const cabGeo = new THREE.BoxGeometry(width * 0.94, 2.05, 2.25);
    const cab = new THREE.Mesh(cabGeo, bodyMat);
    cab.position.set(0, 1.66, -length * 0.5 + 1.18);
    cab.castShadow = true;
    root.add(cab);

    const cabGlassGeo = new THREE.BoxGeometry(width * 0.95, 0.78, 1.4);
    const cabGlass = new THREE.Mesh(cabGlassGeo, glassMat);
    cabGlass.position.set(0, 2.08, -length * 0.5 + 0.78);
    root.add(cabGlass);

    // Rear freight cargo container (+Z back)
    const cargoGeo = new THREE.BoxGeometry(width, 2.55, 6.05);
    const cargo = new THREE.Mesh(cargoGeo, cargoMat);
    cargo.position.set(0, 2.08, length * 0.5 - 3.05);
    cargo.castShadow = true;
    cargo.receiveShadow = true;
    root.add(cargo);

    // Rear bumper & dual taillights
    const bumperGeo = new THREE.BoxGeometry(width * 0.94, 0.24, 0.16);
    const bumper = new THREE.Mesh(bumperGeo, trimMat);
    bumper.position.set(0, 0.58, length * 0.5 + 0.02);
    root.add(bumper);

    const headGeo = new THREE.BoxGeometry(0.42, 0.18, 0.08);
    [-width * 0.34, width * 0.34].forEach((hx) => {
      const lamp = new THREE.Mesh(headGeo, headlightMat);
      lamp.position.set(hx, 0.88, -length * 0.5 - 0.02);
      root.add(lamp);
    });

    const tailGeo = new THREE.BoxGeometry(0.42, 0.18, 0.08);
    [-width * 0.36, width * 0.36].forEach((tx) => {
      const tl = new THREE.Mesh(tailGeo, taillightMat);
      tl.position.set(tx, 0.68, length * 0.5 + 0.06);
      root.add(tl);
    });

    const topMarkerGeo = new THREE.BoxGeometry(width * 0.78, 0.1, 0.08);
    const topMarker = new THREE.Mesh(topMarkerGeo, taillightMat);
    topMarker.position.set(0, 3.24, length * 0.5 + 0.02);
    root.add(topMarker);

    addBlinkers(width, length, 0.96);
    addWheels(0.48, 0.36, width * 0.46, [-length * 0.36, length * 0.18, length * 0.36]);

    this.sharedGeometries.push(
      shadowGeo,
      chassisGeo,
      cabGeo,
      cabGlassGeo,
      cargoGeo,
      bumperGeo,
      headGeo,
      tailGeo,
      topMarkerGeo,
    );

    return { group: root, widthM: width, lengthM: length, leftBlinkerMat, rightBlinkerMat };
  }

  private pickSpeedForArchetype(archetype: VehicleArchetype, laneIndex: number): number {
    const isInner = laneIndex === 1 || laneIndex === 2;
    switch (archetype) {
      case 'sports-car':
        return (isInner ? 33 : 27) + Math.random() * 6;
      case 'coupe':
        return (isInner ? 28 : 23) + Math.random() * 6;
      case 'sedan':
        return (isInner ? 25 : 21) + Math.random() * 5;
      case 'suv':
        return (isInner ? 24 : 20) + Math.random() * 4.5;
      case 'delivery-van':
        return (isInner ? 22 : 19) + Math.random() * 4.0;
      case 'bus':
        return 17 + Math.random() * 3.5;
      case 'truck':
        return 16.5 + Math.random() * 3.5;
    }
  }

  private initPool(count: number): void {
    const pattern: VehicleArchetype[] = [
      'sedan',
      'suv',
      'sports-car',
      'delivery-van',
      'coupe',
      'truck',
      'sedan',
      'bus',
      'sports-car',
      'delivery-van',
      'suv',
      'coupe',
      'sedan',
      'truck',
    ];

    for (let i = 0; i < count; i += 1) {
      const archetype = pattern[i % pattern.length];
      let colorHex = VEHICLE_COLORS[i % VEHICLE_COLORS.length];
      if (archetype === 'sports-car') {
        colorHex = SPORTS_COLORS[i % SPORTS_COLORS.length];
      } else if (archetype === 'bus') {
        colorHex = BUS_COLORS[i % BUS_COLORS.length];
      } else if (archetype === 'truck') {
        colorHex = TRUCK_CAB_COLORS[i % TRUCK_CAB_COLORS.length];
      } else if (archetype === 'delivery-van') {
        colorHex = DELIVERY_VAN_COLORS[i % DELIVERY_VAN_COLORS.length];
      }

      const built = this.buildCompositeVehicle(archetype, colorHex);
      const isHeavy = archetype === 'bus' || archetype === 'truck';
      const laneIndex = isHeavy
        ? i % 2 === 0
          ? 0
          : 3
        : i % LANE_CENTERS_X.length;

      const baseSpeed = this.pickSpeedForArchetype(archetype, laneIndex);

      this.group.add(built.group);
      this.vehicles.push({
        group: built.group,
        archetype,
        laneIndex,
        targetLaneIndex: laneIndex,
        laneChangeCooldown: 3 + Math.random() * 7,
        signalLeadTimer: 0,
        isChangingLane: false,
        speedMs: baseSpeed,
        baseSpeedMs: baseSpeed,
        widthM: built.widthM,
        lengthM: built.lengthM,
        nearMissAwarded: false,
        overtakeAwarded: false,
        collisionCooldown: 0,
        active: true,
        leftBlinkerMat: built.leftBlinkerMat,
        rightBlinkerMat: built.rightBlinkerMat,
      });
    }

    this.resetForRun();
  }

  public setDensityMultiplier(mult: number): void {
    this.densityMultiplier = THREE.MathUtils.clamp(mult, 0.55, 1.75);
  }

  public setMaxActiveCap(cap: number): void {
    this.maxActiveCap = Math.max(8, Math.min(this.vehicles.length, Math.round(cap)));
  }

  public setNightLighting(isDarkOrFog: boolean): void {
    const headIntensity = isDarkOrFog ? 5.2 : 2.6;
    const tailIntensity = isDarkOrFog ? 4.8 : 2.8;
    for (let i = 0; i < this.headlightMaterials.length; i += 1) {
      this.headlightMaterials[i].emissiveIntensity = headIntensity;
    }
    for (let i = 0; i < this.taillightMaterials.length; i += 1) {
      this.taillightMaterials[i].emissiveIntensity = tailIntensity;
    }
  }

  private getTargetActiveCount(): number {
    // Dynamic traffic wave gently ebbs and flows (+/- 2 vehicles) over time
    const wave = Math.sin(this.elapsedTime * 0.14) * 2;
    const desired = Math.round(13 * this.densityMultiplier + wave);
    const maxCap = Math.min(this.vehicles.length, this.maxActiveCap);
    return Math.max(8, Math.min(maxCap, desired));
  }

  /**
   * Verifies that placing `candidate` at `(laneIdx, zPos)` never overlaps any active vehicle
   * and never spawns dangerously close to the player at z = 0.
   */
  private isSpotSafe(
    candidate: TrafficVehicleInstance,
    laneIdx: number,
    zPos: number,
    minBufferM = 20,
  ): boolean {
    // Never spawn directly on or right in front of player motorcycle
    if (zPos > -65 && zPos < 28) return false;

    for (const other of this.vehicles) {
      if (other === candidate || !other.active) continue;
      const sharesLane =
        other.laneIndex === laneIdx || other.targetLaneIndex === laneIdx;
      if (!sharesLane) continue;

      const minGap = (candidate.lengthM + other.lengthM) * 0.5 + minBufferM;
      if (Math.abs(other.group.position.z - zPos) < minGap) {
        return false;
      }
    }
    return true;
  }

  public resetForRun(): void {
    this.elapsedTime = 0;
    const activeTarget = this.getTargetActiveCount();

    // Place every vehicle with guaranteed longitudinal separation per lane
    const laneCursors = [-76, -94, -84, -102];

    this.vehicles.forEach((v, idx) => {
      const isHeavy = v.archetype === 'bus' || v.archetype === 'truck';
      const laneIndex = isHeavy
        ? idx % 2 === 0
          ? 0
          : 3
        : idx % LANE_CENTERS_X.length;

      v.laneIndex = laneIndex;
      v.targetLaneIndex = laneIndex;
      v.isChangingLane = false;
      v.signalLeadTimer = 0;
      v.laneChangeCooldown = 4 + Math.random() * 8;
      v.leftBlinkerMat.emissiveIntensity = 0;
      v.rightBlinkerMat.emissiveIntensity = 0;
      v.group.rotation.y = 0;
      v.baseSpeedMs = this.pickSpeedForArchetype(v.archetype, laneIndex);
      v.speedMs = v.baseSpeedMs;
      v.nearMissAwarded = false;
      v.overtakeAwarded = false;
      v.collisionCooldown = 0;

      const spacing = v.lengthM + 38 + Math.random() * 24;
      const zPos = laneCursors[laneIndex];
      laneCursors[laneIndex] -= spacing;

      v.group.position.set(LANE_CENTERS_X[laneIndex], 0, zPos);
      v.active = idx < activeTarget;
      v.group.visible = v.active;
    });
  }

  public update(
    dt: number,
    playerSpeedMs: number,
    playerLateralX: number,
    checkInteractions: boolean,
  ): TrafficInteractionResult {
    const result: TrafficInteractionResult = {
      nearMissTriggered: false,
      overtakesTriggered: 0,
      collisionTriggered: false,
      collisionPushDir: 1,
      proximityWarning: false,
    };

    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
    this.elapsedTime += safeDt;

    const targetActive = this.getTargetActiveCount();
    const blinkOn = Math.floor(this.elapsedTime * 5.2) % 2 === 0;

    for (let i = 0; i < this.vehicles.length; i += 1) {
      const v = this.vehicles[i];

      // Activate/deactivate vehicles cleanly only when recycled far ahead
      if (!v.active) {
        if (i < targetActive) {
          this.respawnAhead(v, true);
        }
        continue;
      }

      if (v.collisionCooldown > 0) {
        v.collisionCooldown = Math.max(0, v.collisionCooldown - safeDt);
      }

      // Adaptive following distance so faster traffic does not clip through slower buses/trucks ahead
      let desiredSpeed = v.baseSpeedMs;
      for (let j = 0; j < this.vehicles.length; j += 1) {
        if (i === j) continue;
        const other = this.vehicles[j];
        if (!other.active) continue;
        const sameLane =
          other.laneIndex === v.targetLaneIndex ||
          other.targetLaneIndex === v.targetLaneIndex;
        if (!sameLane) continue;

        // Ahead in world travel (-Z is forward) means other.z < v.z
        const gapAhead = v.group.position.z - other.group.position.z - (v.lengthM + other.lengthM) * 0.5;
        if (gapAhead > 0 && gapAhead < 24) {
          desiredSpeed = Math.min(desiredSpeed, Math.max(12, other.speedMs - 1.5));
          // Trigger earlier lane-change evaluation if stuck behind slower vehicle
          if (v.laneChangeCooldown > 1.2) {
            v.laneChangeCooldown = 1.0;
          }
        }
      }
      v.speedMs += (desiredSpeed - v.speedMs) * (1 - Math.exp(-3.5 * safeDt));

      // Lane-changing AI (cars/SUVs/sports cars only; buses/trucks stay predictable in outer lanes)
      const canChangeLanes = v.archetype !== 'bus' && v.archetype !== 'truck';
      if (canChangeLanes) {
        if (v.isChangingLane) {
          const dir = v.targetLaneIndex > v.laneIndex ? 1 : -1;
          v.leftBlinkerMat.emissiveIntensity = dir < 0 && blinkOn ? 3.8 : 0;
          v.rightBlinkerMat.emissiveIntensity = dir > 0 && blinkOn ? 3.8 : 0;

          if (v.signalLeadTimer > 0) {
            v.signalLeadTimer = Math.max(0, v.signalLeadTimer - safeDt);
          } else {
            const targetX = LANE_CENTERS_X[v.targetLaneIndex];
            const prevX = v.group.position.x;
            v.group.position.x = THREE.MathUtils.damp(prevX, targetX, 4.2, safeDt);
            const lateralDelta = (v.group.position.x - prevX) / safeDt;
            v.group.rotation.y = THREE.MathUtils.clamp(-lateralDelta * 0.032, -0.14, 0.14);

            if (Math.abs(v.group.position.x - targetX) < 0.06) {
              v.group.position.x = targetX;
              v.group.rotation.y = 0;
              v.laneIndex = v.targetLaneIndex;
              v.isChangingLane = false;
              v.leftBlinkerMat.emissiveIntensity = 0;
              v.rightBlinkerMat.emissiveIntensity = 0;
              v.laneChangeCooldown = 5 + Math.random() * 8;
            }
          }
        } else {
          v.laneChangeCooldown -= safeDt;
          // Only initiate lane change well ahead of player (-260m..-45m) so player can read the blinker!
          if (
            v.laneChangeCooldown <= 0 &&
            v.group.position.z < -48 &&
            v.group.position.z > -260
          ) {
            const candidates: number[] = [];
            if (v.laneIndex > 0) candidates.push(v.laneIndex - 1);
            if (v.laneIndex < LANE_CENTERS_X.length - 1) candidates.push(v.laneIndex + 1);
            const nextLane = candidates[Math.floor(Math.random() * candidates.length)];

            if (
              nextLane !== undefined &&
              this.isSpotSafe(v, nextLane, v.group.position.z, 22)
            ) {
              v.targetLaneIndex = nextLane;
              v.isChangingLane = true;
              v.signalLeadTimer = 0.65; // Blinker leads the maneuver clearly
            } else {
              v.laneChangeCooldown = 2.5 + Math.random() * 4;
            }
          }
        }
      }

      // Relative forward motion
      const relativeDeltaZ = (playerSpeedMs - v.speedMs) * safeDt;
      v.group.position.z += relativeDeltaZ;

      // Recycle vehicles that pass behind camera or drift too far ahead
      if (v.group.position.z > 42) {
        if (i >= targetActive) {
          v.active = false;
          v.group.visible = false;
          continue;
        }
        this.respawnAhead(v, false);
      } else if (v.group.position.z < -520) {
        this.respawnAhead(v, false);
      }

      if (!checkInteractions) continue;

      const dx = playerLateralX - v.group.position.x;
      const absDx = Math.abs(dx);
      const dz = v.group.position.z;

      const hitHalfWidth = v.widthM * 0.5 + 0.36;
      const hitHalfLength = v.lengthM * 0.5 + 0.95;

      if (
        v.collisionCooldown === 0 &&
        absDx < hitHalfWidth &&
        Math.abs(dz) < hitHalfLength
      ) {
        result.collisionTriggered = true;
        result.collisionPushDir = dx >= 0 ? 1 : -1;
        v.collisionCooldown = 1.25;
        v.nearMissAwarded = true;
        v.overtakeAwarded = true;
      } else {
        if (
          dz < -hitHalfLength &&
          dz > -30 &&
          absDx < hitHalfWidth + 0.38 &&
          playerSpeedMs > v.speedMs + 8
        ) {
          result.proximityWarning = true;
        }

        if (
          !v.overtakeAwarded &&
          dz > hitHalfLength &&
          dz < 14 &&
          playerSpeedMs > v.speedMs + 2
        ) {
          v.overtakeAwarded = true;
          result.overtakesTriggered += 1;
        }

        if (
          !v.nearMissAwarded &&
          dz > 0.6 &&
          dz < 7.2 &&
          absDx >= hitHalfWidth &&
          absDx < hitHalfWidth + 1.45 &&
          playerSpeedMs > 27.8
        ) {
          v.nearMissAwarded = true;
          result.nearMissTriggered = true;
        }
      }
    }

    return result;
  }

  private respawnAhead(v: TrafficVehicleInstance, activating: boolean): void {
    const isHeavy = v.archetype === 'bus' || v.archetype === 'truck';
    const allowedLanes = isHeavy ? [0, 3] : [0, 1, 2, 3];

    let chosenLane = allowedLanes[Math.floor(Math.random() * allowedLanes.length)];
    let chosenZ = -310 - Math.random() * 90;

    // Try up to 10 safe lane/Z placements to guarantee zero overlapping vehicles
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const testLane = allowedLanes[(attempt + Math.floor(Math.random() * allowedLanes.length)) % allowedLanes.length];
      let furthestZ = -265;
      for (const other of this.vehicles) {
        if (other !== v && other.active && (other.laneIndex === testLane || other.targetLaneIndex === testLane)) {
          if (other.group.position.z < furthestZ) {
            furthestZ = other.group.position.z;
          }
        }
      }
      const candidateZ = Math.min(-295, furthestZ - (v.lengthM + 34)) - Math.random() * 48;
      if (this.isSpotSafe(v, testLane, candidateZ, 22)) {
        chosenLane = testLane;
        chosenZ = candidateZ;
        break;
      }
    }

    v.laneIndex = chosenLane;
    v.targetLaneIndex = chosenLane;
    v.isChangingLane = false;
    v.signalLeadTimer = 0;
    v.leftBlinkerMat.emissiveIntensity = 0;
    v.rightBlinkerMat.emissiveIntensity = 0;
    v.group.rotation.y = 0;
    v.baseSpeedMs = this.pickSpeedForArchetype(v.archetype, chosenLane);
    v.speedMs = v.baseSpeedMs;
    v.group.position.set(LANE_CENTERS_X[chosenLane], 0, chosenZ);
    v.nearMissAwarded = false;
    v.overtakeAwarded = false;
    v.collisionCooldown = 0;
    if (activating) {
      v.active = true;
      v.group.visible = true;
    }
  }

  public getActiveObstacles(): {
    x: number;
    z: number;
    widthM: number;
    lengthM: number;
    speedMs: number;
  }[] {
    const out: {
      x: number;
      z: number;
      widthM: number;
      lengthM: number;
      speedMs: number;
    }[] = [];
    for (let i = 0; i < this.vehicles.length; i += 1) {
      const v = this.vehicles[i];
      if (!v.active) continue;
      out.push({
        x: v.group.position.x,
        z: v.group.position.z,
        widthM: v.widthM,
        lengthM: v.lengthM,
        speedMs: v.speedMs,
      });
    }
    return out;
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  public getVehicleSummary(): { total: number; active: number; archetypes: Record<VehicleArchetype, number> } {
    const archetypes: Record<VehicleArchetype, number> = {
      sedan: 0,
      coupe: 0,
      suv: 0,
      'sports-car': 0,
      'delivery-van': 0,
      bus: 0,
      truck: 0,
    };
    let active = 0;
    for (const v of this.vehicles) {
      archetypes[v.archetype] += 1;
      if (v.active) active += 1;
    }
    return { total: this.vehicles.length, active, archetypes };
  }

  public dispose(): void {
    this.contactShadowTexture.dispose();
    this.sharedGeometries.forEach((g) => g.dispose());
    this.sharedMaterials.forEach((m) => m.dispose());
    this.vehicles = [];
  }
}
