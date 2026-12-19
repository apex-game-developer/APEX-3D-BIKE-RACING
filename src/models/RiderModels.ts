import * as THREE from 'three';
import type { BikeLivery, RiderActionState } from '../types/game';
import type { MotorcycleRigHandles } from './MotorcycleModels';

export interface RiderPostureState {
  tuckAmount: number;
  bodyShiftX: number;
  wheelieLeanBack: number;
  brakeBrace: number;
  headStabilizeZ: number;
}

interface LimbVisuals {
  upper: THREE.Group;
  lower: THREE.Group;
  endEffector: THREE.Group;
  upperLen: number;
  lowerLen: number;
}

// Reusable scratch vectors for zero-GC 2-bone analytical IK solver
const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();
const _diff = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _bendAxis = new THREE.Vector3();
const _bendDir = new THREE.Vector3();
const _joint = new THREE.Vector3();
const _upY = new THREE.Vector3(0, 1, 0);
const _segDir = new THREE.Vector3();
const _tmpWorld = new THREE.Vector3();
const _invBikeMat = new THREE.Matrix4();
const _lShoulder = new THREE.Vector3();
const _rShoulder = new THREE.Vector3();
const _lGrip = new THREE.Vector3();
const _rGrip = new THREE.Vector3();
const _lHip = new THREE.Vector3();
const _rHip = new THREE.Vector3();
const _lPeg = new THREE.Vector3();
const _rPeg = new THREE.Vector3();
const _lElbowPole = new THREE.Vector3();
const _rElbowPole = new THREE.Vector3();
const _lKneePole = new THREE.Vector3();
const _rKneePole = new THREE.Vector3();

// Reusable scratch transforms & vectors for root-space dismount/stand/mount solver
const _invRootMat = new THREE.Matrix4();
const _rootToBikeMat = new THREE.Matrix4();
const _bikeToRootMat = new THREE.Matrix4();
const _rootToBikeRotQuat = new THREE.Quaternion();
const _pelvisPosRoot = new THREE.Vector3();
const _pelvisQuatRoot = new THREE.Quaternion();
const _seatedPelvisRoot = new THREE.Vector3();
const _seatRoot = new THREE.Vector3();
const _lGripRoot = new THREE.Vector3();
const _rGripRoot = new THREE.Vector3();
const _lPegRoot = new THREE.Vector3();
const _rPegRoot = new THREE.Vector3();
const _lHandTargetRoot = new THREE.Vector3();
const _rHandTargetRoot = new THREE.Vector3();
const _lFootTargetRoot = new THREE.Vector3();
const _rFootTargetRoot = new THREE.Vector3();
const _lElbowPoleRoot = new THREE.Vector3();
const _rElbowPoleRoot = new THREE.Vector3();
const _lKneePoleRoot = new THREE.Vector3();
const _rKneePoleRoot = new THREE.Vector3();
const _lHandBike = new THREE.Vector3();
const _rHandBike = new THREE.Vector3();
const _lFootBike = new THREE.Vector3();
const _rFootBike = new THREE.Vector3();
const _lElbowPoleBike = new THREE.Vector3();
const _rElbowPoleBike = new THREE.Vector3();
const _lKneePoleBike = new THREE.Vector3();
const _rKneePoleBike = new THREE.Vector3();
const _tmpQuatA = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _tmpDirVec = new THREE.Vector3();

function smoothstep01(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function segmentProgress(t: number, start: number, end: number): number {
  return smoothstep01((t - start) / Math.max(1e-4, end - start));
}

function createSculptedLimbSegment(
  radiusTop: number,
  radiusMid: number,
  radiusBot: number,
  length: number,
  mat: THREE.Material,
): THREE.Mesh {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.002, 0),
    new THREE.Vector2(radiusTop, length * 0.08),
    new THREE.Vector2(radiusMid, length * 0.5),
    new THREE.Vector2(radiusBot, length * 0.92),
    new THREE.Vector2(0.002, length),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Full Articulated 3D Human Superbike Rider
 *
 * Wears a 1-piece professional racing leather suit with dorsal aero speed hump,
 * full-face aerodynamic helmet with glossy tinted visor, armored gloves, and racing boots.
 * Uses real-time 2-bone analytical Inverse Kinematics (IK) every frame so:
 *  - Both hands remain locked onto the motorcycle's handlebar grips (even while steering)
 *  - Both boots remain planted on the motorcycle's footpegs across all 20 bike geometries
 *  - Torso & helmet lean into corners, tuck under speed, and shift back during wheelies
 */
export class RiderModelManager {
  private riderRoot: THREE.Group | null = null;
  private pelvisGroup: THREE.Group | null = null;
  private torsoGroup: THREE.Group | null = null;
  private helmetGroup: THREE.Group | null = null;

  private leftShoulderSocket: THREE.Object3D | null = null;
  private rightShoulderSocket: THREE.Object3D | null = null;
  private leftHipSocket: THREE.Object3D | null = null;
  private rightHipSocket: THREE.Object3D | null = null;

  private leftArm: LimbVisuals | null = null;
  private rightArm: LimbVisuals | null = null;
  private leftLeg: LimbVisuals | null = null;
  private rightLeg: LimbVisuals | null = null;

  private bikeRig: MotorcycleRigHandles | null = null;
  private suitAccentMat: THREE.MeshStandardMaterial | null = null;
  private helmetStripeMat: THREE.MeshStandardMaterial | null = null;

  public readonly posture: RiderPostureState = {
    tuckAmount: 0,
    bodyShiftX: 0,
    wheelieLeanBack: 0,
    brakeBrace: 0,
    headStabilizeZ: 0,
  };

  public mountToMotorcycle(
    bikeRig: MotorcycleRigHandles,
    livery: BikeLivery,
    suitColorHex?: string | null,
  ): void {
    this.bikeRig = bikeRig;
    this.posture.tuckAmount = 0;
    this.posture.bodyShiftX = 0;
    this.posture.wheelieLeanBack = 0;
    this.posture.brakeBrace = 0;
    this.posture.headStabilizeZ = 0;

    const accentColor = suitColorHex || livery.primaryHex;

    // Fast path: reuse existing articulated rider rig without rebuilding ~25 meshes/materials
    if (this.riderRoot && this.pelvisGroup && this.torsoGroup && this.helmetGroup) {
      this.setSuitColor(accentColor);
      this.riderRoot.visible = true;
      if (this.riderRoot.parent !== bikeRig.bikeBody) {
        bikeRig.bikeBody.add(this.riderRoot);
      }
      this.updatePosture(0.016, 0, 0, 0, 0);
      return;
    }

    const suitPrimary = new THREE.MeshStandardMaterial({
      color: 0x161922,
      roughness: 0.62,
      metalness: 0.08,
    });
    const suitAccent = new THREE.MeshStandardMaterial({
      color: new THREE.Color(accentColor),
      roughness: 0.45,
      metalness: 0.18,
    });
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x262c38,
      roughness: 0.35,
      metalness: 0.35,
    });
    const gloveBootMat = new THREE.MeshStandardMaterial({
      color: 0x11131a,
      roughness: 0.55,
      metalness: 0.15,
    });
    const sliderMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.32,
      metalness: 0.12,
    });
    const helmetShellMat = new THREE.MeshPhysicalMaterial({
      color: 0x111520,
      roughness: 0.14,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const helmetStripeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(accentColor),
      roughness: 0.2,
      metalness: 0.4,
    });
    const visorMat = new THREE.MeshPhysicalMaterial({
      color: 0x0a1324,
      roughness: 0.05,
      metalness: 0.85,
      clearcoat: 1.0,
    });

    this.suitAccentMat = suitAccent;
    this.helmetStripeMat = helmetStripeMat;

    // Rider root mounted directly in bikeBody coordinate space so IK operates in unified bike space
    const riderRoot = new THREE.Group();
    riderRoot.name = 'HumanSuperbikeRider';
    riderRoot.userData.__managedByRider = true;
    bikeRig.bikeBody.add(riderRoot);
    this.riderRoot = riderRoot;

    const seatPos = bikeRig.riderSeatMount.position;

    // Pelvis seated firmly in the sculpted saddle pocket
    const pelvisGroup = new THREE.Group();
    pelvisGroup.name = 'RiderPelvis';
    pelvisGroup.position.set(0, seatPos.y + 0.045, seatPos.z + 0.005);
    riderRoot.add(pelvisGroup);
    this.pelvisGroup = pelvisGroup;

    const pelvisMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 14, 12),
      suitPrimary,
    );
    pelvisMesh.scale.set(1.18, 0.78, 1.05);
    pelvisMesh.castShadow = true;
    pelvisGroup.add(pelvisMesh);

    const leftHipSocket = new THREE.Object3D();
    leftHipSocket.position.set(-0.11, -0.02, -0.02);
    pelvisGroup.add(leftHipSocket);
    this.leftHipSocket = leftHipSocket;

    const rightHipSocket = new THREE.Object3D();
    rightHipSocket.position.set(0.11, -0.02, -0.02);
    pelvisGroup.add(rightHipSocket);
    this.rightHipSocket = rightHipSocket;

    // Articulated Torso leaning forward over the sculpted fuel tank
    const torsoGroup = new THREE.Group();
    torsoGroup.name = 'RiderTorso';
    torsoGroup.position.set(0, 0.06, -0.02);
    pelvisGroup.add(torsoGroup);
    this.torsoGroup = torsoGroup;

    // Sculpted athletic leather suit torso
    const torsoPts: THREE.Vector2[] = [
      new THREE.Vector2(0.002, 0),
      new THREE.Vector2(0.118, 0.05),
      new THREE.Vector2(0.132, 0.20),
      new THREE.Vector2(0.162, 0.36),
      new THREE.Vector2(0.155, 0.46),
      new THREE.Vector2(0.065, 0.50),
    ];
    const torsoMesh = new THREE.Mesh(
      new THREE.LatheGeometry(torsoPts, 16),
      suitPrimary,
    );
    torsoMesh.scale.set(1.15, 1, 0.78);
    torsoMesh.castShadow = true;
    torsoGroup.add(torsoMesh);

    // Color-matched racing suit chest & shoulder stripe panels
    const chestPanel = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 14, 12),
      suitAccent,
    );
    chestPanel.scale.set(1.12, 1.05, 0.56);
    chestPanel.position.set(0, 0.33, -0.05);
    torsoGroup.add(chestPanel);

    // Aerodynamic MotoGP dorsal speed hump on upper back (prominent in chase cam!)
    const humpPts: THREE.Vector2[] = [
      new THREE.Vector2(0.002, 0),
      new THREE.Vector2(0.055, 0.06),
      new THREE.Vector2(0.088, 0.18),
      new THREE.Vector2(0.072, 0.28),
      new THREE.Vector2(0.002, 0.33),
    ];
    const speedHump = new THREE.Mesh(
      new THREE.LatheGeometry(humpPts, 12),
      suitAccent,
    );
    speedHump.scale.set(1.05, 1.0, 0.72);
    speedHump.position.set(0, 0.16, 0.105);
    speedHump.rotation.x = -0.18;
    speedHump.castShadow = true;
    torsoGroup.add(speedHump);

    // Shoulder armor caps + IK shoulder sockets
    const leftShoulderSocket = new THREE.Object3D();
    leftShoulderSocket.position.set(-0.185, 0.42, -0.01);
    torsoGroup.add(leftShoulderSocket);
    this.leftShoulderSocket = leftShoulderSocket;

    const rightShoulderSocket = new THREE.Object3D();
    rightShoulderSocket.position.set(0.185, 0.42, -0.01);
    torsoGroup.add(rightShoulderSocket);
    this.rightShoulderSocket = rightShoulderSocket;

    [-0.185, 0.185].forEach((sx) => {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.062, 12, 10),
        armorMat,
      );
      cap.position.set(sx, 0.42, -0.01);
      torsoGroup.add(cap);
    });

    // Neck + Full-Face Aerodynamic Racing Helmet
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.062, 0.085, 10),
      suitPrimary,
    );
    neck.position.set(0, 0.51, -0.02);
    torsoGroup.add(neck);

    const helmetGroup = new THREE.Group();
    helmetGroup.name = 'RiderHelmet';
    helmetGroup.position.set(0, 0.58, -0.04);
    torsoGroup.add(helmetGroup);
    this.helmetGroup = helmetGroup;

    // Aerodynamic helmet shell (slightly elongated front-to-back)
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 18, 16),
      helmetShellMat,
    );
    shell.scale.set(0.94, 0.98, 1.16);
    shell.position.set(0, 0.04, -0.01);
    shell.castShadow = true;
    helmetGroup.add(shell);

    // Racing stripe over top crest of helmet
    const crestCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.145, -0.08),
      new THREE.Vector3(0, 0.168, 0.0),
      new THREE.Vector3(0, 0.125, 0.11),
      new THREE.Vector3(0, 0.04, 0.135),
    ]);
    const crest = new THREE.Mesh(
      new THREE.TubeGeometry(crestCurve, 12, 0.018, 6, false),
      helmetStripeMat,
    );
    helmetGroup.add(crest);

    // Rear aerodynamic helmet spoiler (clearly visible from chase camera!)
    const spoilerGeo = new THREE.ConeGeometry(0.065, 0.11, 10);
    spoilerGeo.rotateX(Math.PI * 0.45);
    const spoiler = new THREE.Mesh(spoilerGeo, helmetStripeMat);
    spoiler.scale.set(1.2, 0.45, 1.0);
    spoiler.position.set(0, 0.075, 0.135);
    helmetGroup.add(spoiler);

    // Glossy dark tinted curved visor wrapped across front face (-Z)
    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(
        0.128,
        16,
        12,
        Math.PI * 0.65,
        Math.PI * 0.7,
        Math.PI * 0.28,
        Math.PI * 0.34,
      ),
      visorMat,
    );
    visor.scale.set(0.95, 0.96, 1.15);
    visor.position.set(0, 0.04, -0.014);
    helmetGroup.add(visor);

    // Build Articulated Arms (Upper Arm + Elbow Slider + Forearm + Armored Glove)
    const buildArm = (isLeft: boolean): LimbVisuals => {
      const upperLen = 0.305;
      const lowerLen = 0.295;

      const upper = new THREE.Group();
      upper.add(createSculptedLimbSegment(0.052, 0.048, 0.042, upperLen, suitPrimary));
      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.049, 0.045, upperLen * 0.45, 10),
        suitAccent,
      );
      stripe.position.y = upperLen * 0.48;
      upper.add(stripe);

      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), armorMat);
      elbow.position.y = upperLen;
      upper.add(elbow);

      const lower = new THREE.Group();
      lower.add(createSculptedLimbSegment(0.042, 0.038, 0.031, lowerLen, suitPrimary));

      const glove = new THREE.Group();
      const palm = new THREE.Mesh(
        new THREE.SphereGeometry(0.038, 10, 8),
        gloveBootMat,
      );
      palm.scale.set(0.95, 1.15, 0.85);
      glove.add(palm);

      const knuckle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.06, 8),
        armorMat,
      );
      knuckle.rotation.z = Math.PI / 2;
      knuckle.position.set(isLeft ? -0.01 : 0.01, 0.02, -0.02);
      glove.add(knuckle);

      riderRoot.add(upper, lower, glove);
      return { upper, lower, endEffector: glove, upperLen, lowerLen };
    };

    // Build Articulated Legs (Thigh + Knee Slider + Shin + Armored Racing Boot)
    const buildLeg = (isLeft: boolean): LimbVisuals => {
      const upperLen = 0.39;
      const lowerLen = 0.39;

      const upper = new THREE.Group();
      upper.add(createSculptedLimbSegment(0.082, 0.074, 0.056, upperLen, suitPrimary));

      // Knee joint & white outer knee slider puck
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), armorMat);
      knee.position.y = upperLen;
      upper.add(knee);

      const slider = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 10, 8),
        sliderMat,
      );
      slider.scale.set(0.55, 1.25, 0.85);
      slider.position.set(isLeft ? -0.052 : 0.052, upperLen, -0.02);
      upper.add(slider);

      const lower = new THREE.Group();
      lower.add(createSculptedLimbSegment(0.056, 0.05, 0.042, lowerLen, gloveBootMat));

      // Shin guard accent
      const shinAccent = new THREE.Mesh(
        new THREE.CylinderGeometry(0.051, 0.044, lowerLen * 0.45, 10),
        suitAccent,
      );
      shinAccent.position.y = lowerLen * 0.35;
      lower.add(shinAccent);

      // Armored racing boot sitting cleanly on footpeg
      const boot = new THREE.Group();
      const footMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.052, 12, 10),
        gloveBootMat,
      );
      footMesh.scale.set(0.88, 0.78, 2.05);
      footMesh.position.set(0, 0.01, -0.045);
      boot.add(footMesh);

      const heelCup = new THREE.Mesh(
        new THREE.SphereGeometry(0.044, 10, 8),
        armorMat,
      );
      heelCup.position.set(0, 0.025, 0.04);
      boot.add(heelCup);

      riderRoot.add(upper, lower, boot);
      return { upper, lower, endEffector: boot, upperLen, lowerLen };
    };

    this.leftArm = buildArm(true);
    this.rightArm = buildArm(false);
    this.leftLeg = buildLeg(true);
    this.rightLeg = buildLeg(false);

    // Solve initial pose immediately so showroom & frame 0 look crisp and grounded
    this.updatePosture(0.016, 0, 0, 0, 0);
  }

  public updateLivery(livery: BikeLivery): void {
    if (this.suitAccentMat) this.suitAccentMat.color.set(livery.primaryHex);
    if (this.helmetStripeMat) this.helmetStripeMat.color.set(livery.primaryHex);
  }

  private solveTwoBoneIK(
    limb: LimbVisuals,
    startLocal: THREE.Vector3,
    targetLocal: THREE.Vector3,
    poleHint: THREE.Vector3,
    endEffectorYawRad = 0,
    endEffectorPitchRad = 0,
  ): void {
    _pA.copy(startLocal);
    _pB.copy(targetLocal);
    _diff.subVectors(_pB, _pA);

    const L1 = limb.upperLen;
    const L2 = limb.lowerLen;
    const rawDist = _diff.length();
    const maxDist = (L1 + L2) * 0.992;
    const minDist = Math.abs(L1 - L2) + 0.03;
    const dist = THREE.MathUtils.clamp(rawDist, minDist, maxDist);

    if (rawDist > 1e-6) {
      _dir.copy(_diff).divideScalar(rawDist);
    } else {
      _dir.set(0, -1, 0);
    }

    // Law of cosines for anatomically natural elbow / knee bend
    const cosAngle = THREE.MathUtils.clamp(
      (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist),
      -1,
      1,
    );
    const angleA = Math.acos(cosAngle);

    // Compute orthogonal bend plane projected smoothly toward poleHint
    _pole.subVectors(poleHint, _pA);
    _bendAxis.crossVectors(_dir, _pole);
    if (_bendAxis.lengthSq() < 1e-6) {
      _bendAxis.set(1, 0, 0);
    } else {
      _bendAxis.normalize();
    }
    _bendDir.crossVectors(_bendAxis, _dir).normalize();

    const along = Math.cos(angleA) * L1;
    const out = Math.sin(angleA) * L1;

    _joint
      .copy(_pA)
      .addScaledVector(_dir, along)
      .addScaledVector(_bendDir, out);

    // Upper segment: exact start -> elbow/knee joint (fixed anatomical length, scale = 1)
    limb.upper.position.copy(_pA);
    _segDir.subVectors(_joint, _pA).normalize();
    limb.upper.quaternion.setFromUnitVectors(_upY, _segDir);
    limb.upper.scale.set(1, 1, 1);

    // Lower segment: exact elbow/knee joint -> grip/footpeg anchor (fixed anatomical length)
    limb.lower.position.copy(_joint);
    _segDir.subVectors(_pB, _joint).normalize();
    limb.lower.quaternion.setFromUnitVectors(_upY, _segDir);
    limb.lower.scale.set(1, 1, 1);

    // End effector (armored glove / racing boot) locked onto the grip / footpeg anchor
    limb.endEffector.position.copy(_pB);
    limb.endEffector.rotation.set(endEffectorPitchRad, endEffectorYawRad, 0);
  }

  public updatePosture(
    dt: number,
    speedKmh: number,
    leanAngleDeg: number,
    throttle: number,
    wheelieAngleDeg = 0,
    brake = 0,
  ): void {
    if (
      !this.bikeRig ||
      !this.pelvisGroup ||
      !this.torsoGroup ||
      !this.helmetGroup ||
      !this.leftShoulderSocket ||
      !this.rightShoulderSocket ||
      !this.leftHipSocket ||
      !this.rightHipSocket ||
      !this.leftArm ||
      !this.rightArm ||
      !this.leftLeg ||
      !this.rightLeg
    ) {
      return;
    }

    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
    const wheelieFactor = THREE.MathUtils.clamp(wheelieAngleDeg / 28, 0, 1);
    const brakeFactor = THREE.MathUtils.clamp(brake, 0, 1);
    const targetTuck =
      THREE.MathUtils.clamp((speedKmh - 85) / 170 + throttle * 0.14, 0, 1) *
      (1 - wheelieFactor * 0.78) *
      (1 - brakeFactor * 0.65);

    // Smooth lateral body shift into the turn (leanAngleDeg > 0 = left turn -> shift -X)
    const targetShift = THREE.MathUtils.clamp(-leanAngleDeg / 42, -1, 1);
    const targetHeadRoll = THREE.MathUtils.degToRad(-leanAngleDeg * 0.48);

    const alpha = 1 - Math.exp(-9.5 * safeDt);
    this.posture.tuckAmount += (targetTuck - this.posture.tuckAmount) * alpha;
    this.posture.bodyShiftX += (targetShift - this.posture.bodyShiftX) * alpha;
    this.posture.wheelieLeanBack +=
      (wheelieFactor - this.posture.wheelieLeanBack) * alpha;
    this.posture.brakeBrace += (brakeFactor - this.posture.brakeBrace) * alpha;
    this.posture.headStabilizeZ +=
      (targetHeadRoll - this.posture.headStabilizeZ) * alpha;

    const design = this.bikeRig.spec.design;
    const seatPos = this.bikeRig.riderSeatMount.position;

    // Ergonomic base forward lean adapted to each bike's handlebar height & forward reach
    // (upright streetfighters sit taller; aggressive clip-on superbikes/hyperbikes crouch lower)
    const barDrop = THREE.MathUtils.clamp(
      (0.99 - design.handlebarHeightM) / 0.14,
      0,
      1,
    );
    const barReach = THREE.MathUtils.clamp(
      (-0.31 - design.handlebarZ) / 0.09,
      0,
      1,
    );
    const baseCrouch = -0.66 - barDrop * 0.15 - barReach * 0.07;

    // Rider shifts hips naturally toward the inside of the saddle during cornering,
    // staying firmly planted over the seat pocket so legs and outside arm never over-stretch
    this.pelvisGroup.position.set(
      this.posture.bodyShiftX * 0.062,
      seatPos.y + 0.045 - this.posture.tuckAmount * 0.022,
      seatPos.z + 0.005 + this.posture.wheelieLeanBack * 0.018 - this.posture.brakeBrace * 0.015,
    );
    // Subtle natural pelvis roll with hip shift
    this.pelvisGroup.rotation.set(0, 0, -this.posture.bodyShiftX * 0.06);

    // Torso pitches smoothly for aero tuck, wheelie balance, and braking brace,
    // while leaning slightly inward and squaring the outside shoulder toward the outer handlebar
    const tuckDelta = -this.posture.tuckAmount * 0.24;
    const wheelieDelta = this.posture.wheelieLeanBack * 0.19;
    const brakeDelta = this.posture.brakeBrace * 0.09;
    let torsoPitchX = baseCrouch + tuckDelta + wheelieDelta + brakeDelta;

    const applyUpperBodyPose = (pitchX: number) => {
      this.torsoGroup!.rotation.set(
        pitchX,
        // Turning left (bodyShiftX < 0) yaws chest slightly +Y so outside right shoulder reaches forward cleanly
        -this.posture.bodyShiftX * 0.09,
        -this.posture.bodyShiftX * 0.15,
      );
      this.helmetGroup!.rotation.set(
        -pitchX * 0.78,
        -this.posture.bodyShiftX * 0.14,
        this.posture.headStabilizeZ,
      );
    };

    applyUpperBodyPose(torsoPitchX);

    // CRITICAL: Update the ENTIRE motorcycle hierarchy from root downwards BEFORE reading
    // bikeBody.matrixWorld so lateral movement, lean rotation, wheelie pitch, and handlebar steering
    // are 100% synchronized in the same frame (eliminates all stale-matrix dragging/detachment!).
    this.bikeRig.root.updateMatrixWorld(true);
    _invBikeMat.copy(this.bikeRig.bikeBody.matrixWorld).invert();

    const toBikeLocal = (obj: THREE.Object3D, out: THREE.Vector3) =>
      out.setFromMatrixPosition(obj.matrixWorld).applyMatrix4(_invBikeMat);

    const lGrip = toBikeLocal(this.bikeRig.leftGripAnchor, _lGrip);
    const rGrip = toBikeLocal(this.bikeRig.rightGripAnchor, _rGrip);
    const lShoulder = toBikeLocal(this.leftShoulderSocket, _lShoulder);
    const rShoulder = toBikeLocal(this.rightShoulderSocket, _rShoulder);

    // Guarantee natural athletic elbow bend (never hyper-extended or detached even under max wheelie + steer):
    // if either shoulder approaches max arm reach, gently pitch torso forward to keep full grip contact
    const safeArmLimit = (this.leftArm.upperLen + this.leftArm.lowerLen) * 0.945;
    const maxArmDist = Math.max(
      lShoulder.distanceTo(lGrip),
      rShoulder.distanceTo(rGrip),
    );
    if (maxArmDist > safeArmLimit) {
      const excess = maxArmDist - safeArmLimit;
      torsoPitchX -= Math.min(0.42, excess * 2.45);
      applyUpperBodyPose(torsoPitchX);
      this.pelvisGroup.updateMatrixWorld(true);
      toBikeLocal(this.leftShoulderSocket, _lShoulder);
      toBikeLocal(this.rightShoulderSocket, _rShoulder);
    }

    // Dynamic elbow poles relative to shoulder-to-grip midpoint: elbows bend naturally outward & slightly down
    const elbowDrop = 0.24 + this.posture.tuckAmount * 0.06;
    const elbowOut = 0.36;
    _lElbowPole.set(
      (lShoulder.x + lGrip.x) * 0.5 - elbowOut,
      (lShoulder.y + lGrip.y) * 0.5 - elbowDrop,
      (lShoulder.z + lGrip.z) * 0.5 + 0.08,
    );
    _rElbowPole.set(
      (rShoulder.x + rGrip.x) * 0.5 + elbowOut,
      (rShoulder.y + rGrip.y) * 0.5 - elbowDrop,
      (rShoulder.z + rGrip.z) * 0.5 + 0.08,
    );

    const steerYaw = this.bikeRig.steeringPivot.rotation.y;
    this.solveTwoBoneIK(this.leftArm, lShoulder, lGrip, _lElbowPole, steerYaw * 0.85, -0.18);
    this.solveTwoBoneIK(this.rightArm, rShoulder, rGrip, _rElbowPole, steerYaw * 0.85, -0.18);

    const lHip = toBikeLocal(this.leftHipSocket, _lHip);
    const rHip = toBikeLocal(this.rightHipSocket, _rHip);
    const lPeg = toBikeLocal(this.bikeRig.leftFootpegAnchor, _lPeg);
    const rPeg = toBikeLocal(this.bikeRig.rightFootpegAnchor, _rPeg);

    // Dynamic knee poles: knees bend forward hugging the sculpted tank, with the inside knee
    // opening subtly into corners while both boots remain planted solidly on the footpegs
    const leftKneeOut = 0.22 + Math.max(0, -this.posture.bodyShiftX) * 0.2;
    const rightKneeOut = 0.22 + Math.max(0, this.posture.bodyShiftX) * 0.2;
    _lKneePole.set(
      (lHip.x + lPeg.x) * 0.5 - leftKneeOut,
      (lHip.y + lPeg.y) * 0.5 + 0.14,
      (lHip.z + lPeg.z) * 0.5 - 0.44,
    );
    _rKneePole.set(
      (rHip.x + rPeg.x) * 0.5 + rightKneeOut,
      (rHip.y + rPeg.y) * 0.5 + 0.14,
      (rHip.z + rPeg.z) * 0.5 - 0.44,
    );

    this.solveTwoBoneIK(this.leftLeg, lHip, lPeg, _lKneePole, 0.08, 0.14);
    this.solveTwoBoneIK(this.rightLeg, rHip, rPeg, _rKneePole, -0.08, 0.14);
  }

  private solveRootLimbIK(
    limb: LimbVisuals,
    socketInBike: THREE.Object3D,
    targetRoot: THREE.Vector3,
    poleRoot: THREE.Vector3,
    endYawRootRad: number,
    endPitchRootRad: number,
    targetBikeScratch: THREE.Vector3,
    poleBikeScratch: THREE.Vector3,
    socketBikeScratch: THREE.Vector3,
  ): void {
    socketBikeScratch.setFromMatrixPosition(socketInBike.matrixWorld).applyMatrix4(_invBikeMat);
    targetBikeScratch.copy(targetRoot).applyMatrix4(_rootToBikeMat);
    poleBikeScratch.copy(poleRoot).applyMatrix4(_rootToBikeMat);

    this.solveTwoBoneIK(limb, socketBikeScratch, targetBikeScratch, poleBikeScratch, 0, 0);

    _tmpEuler.set(endPitchRootRad, endYawRootRad, 0, 'YXZ');
    _tmpQuatA.setFromEuler(_tmpEuler);
    limb.endEffector.quaternion.multiplyQuaternions(_rootToBikeRotQuat, _tmpQuatA);
  }

  /**
   * Solves realistic articulated 3D poses across the full disembarking, standing,
   * walking approach, remounting, and stand-retraction sequence in road-level coordinates
   * (`bikeRig.root` space, where Y = 0 is the exact highway asphalt surface).
   */
  public updateActionSequence(
    actionState: RiderActionState,
    phaseProgress: number,
    elapsedSec: number,
    dt: number,
  ): void {
    if (
      !this.bikeRig ||
      !this.pelvisGroup ||
      !this.torsoGroup ||
      !this.helmetGroup ||
      !this.leftShoulderSocket ||
      !this.rightShoulderSocket ||
      !this.leftHipSocket ||
      !this.rightHipSocket ||
      !this.leftArm ||
      !this.rightArm ||
      !this.leftLeg ||
      !this.rightLeg
    ) {
      return;
    }

    if (
      actionState === 'RIDING' ||
      actionState === 'STOPPING' ||
      actionState === 'SIDE_STAND_RETRACTING' ||
      actionState === 'ENGINE_STARTING'
    ) {
      this.pelvisGroup.quaternion.set(0, 0, 0, 1);
      this.updatePosture(dt, 0, 0, 0, 0, 0);
      return;
    }

    // Update motorcycle hierarchy first so root <-> bikeBody matrices & grip/peg anchors are exact
    this.bikeRig.root.updateMatrixWorld(true);
    _invBikeMat.copy(this.bikeRig.bikeBody.matrixWorld).invert();
    _invRootMat.copy(this.bikeRig.root.matrixWorld).invert();
    _rootToBikeMat.multiplyMatrices(_invBikeMat, this.bikeRig.root.matrixWorld);
    _bikeToRootMat.multiplyMatrices(_invRootMat, this.bikeRig.bikeBody.matrixWorld);
    _rootToBikeRotQuat.setFromRotationMatrix(_rootToBikeMat);

    const toRoot = (obj: THREE.Object3D, out: THREE.Vector3) =>
      out.setFromMatrixPosition(obj.matrixWorld).applyMatrix4(_invRootMat);

    const seatPosLocal = this.bikeRig.riderSeatMount.position;
    toRoot(this.bikeRig.riderSeatMount, _seatRoot);
    _seatedPelvisRoot
      .set(0, seatPosLocal.y + 0.045, seatPosLocal.z + 0.005)
      .applyMatrix4(_bikeToRootMat);
    toRoot(this.bikeRig.leftGripAnchor, _lGripRoot);
    toRoot(this.bikeRig.rightGripAnchor, _rGripRoot);
    toRoot(this.bikeRig.leftFootpegAnchor, _lPegRoot);
    toRoot(this.bikeRig.rightFootpegAnchor, _rPegRoot);

    const design = this.bikeRig.spec.design;
    const barDrop = THREE.MathUtils.clamp((0.99 - design.handlebarHeightM) / 0.14, 0, 1);
    const barReach = THREE.MathUtils.clamp((-0.31 - design.handlebarZ) / 0.09, 0, 1);
    const baseCrouch = -0.66 - barDrop * 0.15 - barReach * 0.07;

    // Exact ground-locked standing geometry (boot sole sits at y = 0.032 -> dead flush on road)
    const BOOT_SOLE_Y = 0.032;
    const STAND_PELVIS_X = -0.68;
    const STAND_PELVIS_Y = 0.802;
    const STAND_PELVIS_Z = _seatRoot.z - 0.04;
    const STAND_YAW = -0.36;
    const TAIL_CLEAR_Y = Math.max(_seatRoot.y + 0.22, 1.02);
    const TAIL_SWING_Z = _seatRoot.z + 0.30;

    // Standing relaxed foot coordinates (shoulder-width stance beside left fairing)
    const STAND_L_FOOT_X = -0.78;
    const STAND_L_FOOT_Z = STAND_PELVIS_Z + 0.06;
    const STAND_R_FOOT_X = -0.57;
    const STAND_R_FOOT_Z = STAND_PELVIS_Z - 0.07;

    // Left-foot ground stabilization coordinate beside motorcycle frame
    const STAB_L_FOOT_X = -0.36;
    const STAB_L_FOOT_Z = _seatRoot.z - 0.02;

    const u = THREE.MathUtils.clamp(phaseProgress, 0, 1);

    let pelvisYaw = 0;
    let pelvisRoll = 0;
    let pelvisPitch = 0;
    let torsoPitch = baseCrouch;
    let torsoYaw = 0;
    let torsoRoll = 0;
    let headPitch = -baseCrouch * 0.78;
    let headYaw = 0;
    let headRoll = 0;

    let lHandYaw = 0;
    let lHandPitch = -0.18;
    let rHandYaw = 0;
    let rHandPitch = -0.18;
    let lFootYaw = 0.08;
    let lFootPitch = 0.14;
    let rFootYaw = -0.08;
    let rFootPitch = 0.14;

    if (actionState === 'PARKING') {
      const p = smoothstep01(u);
      // Shift hips gently left, lower left boot off peg to road while right foot & hands stay planted
      _pelvisPosRoot.copy(_seatedPelvisRoot);
      _pelvisPosRoot.x -= p * 0.065;
      _pelvisPosRoot.y -= p * 0.015;

      torsoPitch = THREE.MathUtils.lerp(baseCrouch, baseCrouch + 0.12, p);
      headPitch = -torsoPitch * 0.78;

      _lHandTargetRoot.copy(_lGripRoot);
      _rHandTargetRoot.copy(_rGripRoot);
      _rFootTargetRoot.copy(_rPegRoot);

      // Left leg swings outward slightly around fairing before planting firmly on asphalt
      const footLift = Math.sin(Math.PI * p) * 0.06;
      _lFootTargetRoot.set(
        THREE.MathUtils.lerp(_lPegRoot.x, STAB_L_FOOT_X, p) - Math.sin(Math.PI * p) * 0.08,
        THREE.MathUtils.lerp(_lPegRoot.y, BOOT_SOLE_Y, p) + footLift,
        THREE.MathUtils.lerp(_lPegRoot.z, STAB_L_FOOT_Z, p),
      );
      lFootPitch = THREE.MathUtils.lerp(0.14, 0.0, p);
      lFootYaw = THREE.MathUtils.lerp(0.08, 0.14, p);
    } else if (actionState === 'SIDE_STAND_DEPLOYING') {
      // Phase A (0..0.46): Left heel kicks back & down to deploy custom side stand arm
      // Phase B (0.46..1.0): Left boot re-plants firmly on road as bike leans onto stand
      const kickOut = segmentProgress(u, 0.0, 0.42);
      const kickReturn = segmentProgress(u, 0.42, 0.88);
      const standContact = this.bikeRig.sideStand?.footplateGroup
        ? toRoot(this.bikeRig.sideStand.footplateGroup, _tmpDirVec)
        : _tmpDirVec.set(-0.34, 0.06, _seatRoot.z - 0.18);

      _pelvisPosRoot.set(
        _seatedPelvisRoot.x - 0.065 - u * 0.035,
        _seatedPelvisRoot.y - 0.015 - u * 0.012,
        _seatedPelvisRoot.z,
      );
      torsoPitch = THREE.MathUtils.lerp(baseCrouch + 0.12, baseCrouch + 0.2, u);
      headPitch = -torsoPitch * 0.78;
      headYaw = Math.sin(Math.PI * u) * 0.18;

      _lHandTargetRoot.copy(_lGripRoot);
      _rHandTargetRoot.copy(_rGripRoot);
      _rFootTargetRoot.copy(_rPegRoot);

      if (u < 0.42) {
        _lFootTargetRoot.set(
          THREE.MathUtils.lerp(STAB_L_FOOT_X, standContact.x - 0.05, kickOut),
          THREE.MathUtils.lerp(BOOT_SOLE_Y, Math.max(0.085, standContact.y + 0.055), kickOut),
          THREE.MathUtils.lerp(STAB_L_FOOT_Z, standContact.z + 0.09, kickOut),
        );
      } else {
        _lFootTargetRoot.set(
          THREE.MathUtils.lerp(standContact.x - 0.05, STAB_L_FOOT_X, kickReturn),
          THREE.MathUtils.lerp(Math.max(0.085, standContact.y + 0.055), BOOT_SOLE_Y, kickReturn),
          THREE.MathUtils.lerp(standContact.z + 0.09, STAB_L_FOOT_Z, kickReturn),
        );
      }
      lFootPitch = 0.0;
      lFootYaw = 0.14;
    } else if (actionState === 'DISMOUNTING') {
      // Sub-stage 1 (0..0.28): Release grips, shift weight onto planted left foot, lift torso upright
      // Sub-stage 2 (0.28..0.72): Swing right leg cleanly HIGH over rear tail/pillion seat
      // Sub-stage 3 (0.72..1.00): Right foot lands on road -> step cleanly beside parked bike
      const s1 = segmentProgress(u, 0.0, 0.28);
      const s2 = segmentProgress(u, 0.28, 0.72);
      const s3 = segmentProgress(u, 0.72, 1.0);

      // Pelvis trajectory: saddle-left -> beside saddle -> natural standing spot
      const p1x = THREE.MathUtils.lerp(_seatedPelvisRoot.x - 0.10, -0.22, s1);
      const p2x = THREE.MathUtils.lerp(p1x, -0.39, s2);
      const px = THREE.MathUtils.lerp(p2x, STAND_PELVIS_X, s3);

      const p1y = THREE.MathUtils.lerp(_seatedPelvisRoot.y - 0.025, _seatedPelvisRoot.y + 0.075, s1);
      const p2y = THREE.MathUtils.lerp(p1y, 0.83, s2);
      const py = THREE.MathUtils.lerp(p2y, STAND_PELVIS_Y, s3);

      const p1z = THREE.MathUtils.lerp(_seatedPelvisRoot.z, _seatRoot.z + 0.03, s1);
      const p2z = THREE.MathUtils.lerp(p1z, _seatRoot.z + 0.05, s2);
      const pz = THREE.MathUtils.lerp(p2z, STAND_PELVIS_Z, s3);

      _pelvisPosRoot.set(px, py, pz);

      // Pelvis turns toward bike-left as leg swings over, then settles to 3/4 forward stance
      const yaw1 = THREE.MathUtils.lerp(0, -0.28, s1);
      const yaw2 = THREE.MathUtils.lerp(yaw1, -1.08, s2);
      pelvisYaw = THREE.MathUtils.lerp(yaw2, STAND_YAW, s3);
      pelvisRoll = Math.sin(Math.PI * s2) * 0.08;

      torsoPitch = THREE.MathUtils.lerp(
        baseCrouch + 0.2,
        THREE.MathUtils.lerp(-0.18, -0.04, s2),
        Math.max(s1, s2),
      );
      headPitch = -torsoPitch * 0.82;
      headYaw = THREE.MathUtils.lerp(0.12 * s1, 0.14, s3);

      // Left foot stays grounded until step-out s3, then steps cleanly to standing stance
      _lFootTargetRoot.set(
        THREE.MathUtils.lerp(STAB_L_FOOT_X, STAND_L_FOOT_X, s3),
        BOOT_SOLE_Y + Math.sin(Math.PI * s3) * 0.052,
        THREE.MathUtils.lerp(STAB_L_FOOT_Z, STAND_L_FOOT_Z, s3),
      );
      lFootYaw = THREE.MathUtils.lerp(0.14, STAND_YAW + 0.08, s3);
      lFootPitch = 0;

      // Right leg: peg -> high arc behind/over rear tail -> left road landing -> final right stance
      if (u < 0.28) {
        _rFootTargetRoot.set(
          _rPegRoot.x + s1 * 0.04,
          _rPegRoot.y + s1 * 0.05,
          _rPegRoot.z + s1 * 0.04,
        );
        rFootYaw = -0.08;
        rFootPitch = 0.14 * (1 - s1);
      } else if (u < 0.72) {
        // Multi-keyframe 3D arc completely above rear fairing & tail cowl
        const arcLift = Math.sin(Math.PI * s2);
        const sideCross = s2 < 0.5
          ? THREE.MathUtils.lerp(_rPegRoot.x + 0.04, -0.02, segmentProgress(s2, 0, 0.5))
          : THREE.MathUtils.lerp(-0.02, -0.37, segmentProgress(s2, 0.5, 1.0));
        const arcZ = s2 < 0.5
          ? THREE.MathUtils.lerp(_rPegRoot.z + 0.04, TAIL_SWING_Z, segmentProgress(s2, 0, 0.5))
          : THREE.MathUtils.lerp(TAIL_SWING_Z, _seatRoot.z + 0.14, segmentProgress(s2, 0.5, 1.0));
        const arcY = THREE.MathUtils.lerp(_rPegRoot.y + 0.05, BOOT_SOLE_Y + 0.025, s2) + arcLift * (TAIL_CLEAR_Y - 0.36);

        _rFootTargetRoot.set(sideCross, arcY, arcZ);
        rFootYaw = THREE.MathUtils.lerp(-0.08, -0.82, s2);
        rFootPitch = arcLift * 0.24;
      } else {
        _rFootTargetRoot.set(
          THREE.MathUtils.lerp(-0.37, STAND_R_FOOT_X, s3),
          BOOT_SOLE_Y + Math.sin(Math.PI * s3) * 0.045,
          THREE.MathUtils.lerp(_seatRoot.z + 0.14, STAND_R_FOOT_Z, s3),
        );
        rFootYaw = THREE.MathUtils.lerp(-0.82, STAND_YAW - 0.08, s3);
        rFootPitch = 0;
      }

      // Hands smoothly release grips and drop into balanced natural standing arms
      const relaxL = segmentProgress(u, 0.14, 0.92);
      const relaxR = segmentProgress(u, 0.08, 0.88);
      const standLHandX = STAND_PELVIS_X - 0.22;
      const standLHandY = 0.76;
      const standLHandZ = STAND_PELVIS_Z + 0.03;
      const standRHandX = STAND_PELVIS_X + 0.16;
      const standRHandY = 0.76;
      const standRHandZ = STAND_PELVIS_Z - 0.11;

      _lHandTargetRoot.set(
        THREE.MathUtils.lerp(_lGripRoot.x, standLHandX, relaxL) - Math.sin(Math.PI * relaxL) * 0.08,
        THREE.MathUtils.lerp(_lGripRoot.y, standLHandY, relaxL) + Math.sin(Math.PI * relaxL) * 0.11,
        THREE.MathUtils.lerp(_lGripRoot.z, standLHandZ, relaxL),
      );
      _rHandTargetRoot.set(
        THREE.MathUtils.lerp(_rGripRoot.x, standRHandX, relaxR) - Math.sin(Math.PI * relaxR) * 0.14,
        THREE.MathUtils.lerp(_rGripRoot.y, standRHandY, relaxR) + Math.sin(Math.PI * relaxR) * 0.18,
        THREE.MathUtils.lerp(_rGripRoot.z, standRHandZ, relaxR),
      );
      lHandYaw = THREE.MathUtils.lerp(0, STAND_YAW, relaxL);
      rHandYaw = THREE.MathUtils.lerp(0, STAND_YAW, relaxR);
      lHandPitch = THREE.MathUtils.lerp(-0.18, 0.04, relaxL);
      rHandPitch = THREE.MathUtils.lerp(-0.18, 0.04, relaxR);
    } else if (actionState === 'STANDING') {
      // Ground-locked natural breathing & subtle weight-shift idle beside parked bike
      const breath = Math.sin(elapsedSec * 2.1);
      const weightShift = Math.sin(elapsedSec * 0.65) * 0.014;
      const lookSweep = Math.sin(elapsedSec * 0.52) * 0.14;

      _pelvisPosRoot.set(
        STAND_PELVIS_X + weightShift,
        STAND_PELVIS_Y + breath * 0.004,
        STAND_PELVIS_Z,
      );
      pelvisYaw = STAND_YAW;
      pelvisRoll = -weightShift * 0.6;
      torsoPitch = -0.04 + breath * 0.014;
      torsoRoll = weightShift * 0.4;
      headPitch = 0.04 - breath * 0.012;
      headYaw = 0.14 + lookSweep;

      _lFootTargetRoot.set(STAND_L_FOOT_X, BOOT_SOLE_Y, STAND_L_FOOT_Z);
      _rFootTargetRoot.set(STAND_R_FOOT_X, BOOT_SOLE_Y, STAND_R_FOOT_Z);
      lFootYaw = STAND_YAW + 0.08;
      rFootYaw = STAND_YAW - 0.08;
      lFootPitch = 0;
      rFootPitch = 0;

      // Natural relaxed arms hanging beside rider hips
      const cosY = Math.cos(STAND_YAW);
      const sinY = Math.sin(STAND_YAW);
      _lHandTargetRoot.set(
        _pelvisPosRoot.x - 0.22 * cosY,
        0.765 + breath * 0.008,
        _pelvisPosRoot.z + 0.22 * sinY + 0.02,
      );
      _rHandTargetRoot.set(
        _pelvisPosRoot.x + 0.22 * cosY,
        0.765 + breath * 0.008,
        _pelvisPosRoot.z - 0.22 * sinY - 0.02,
      );
      lHandYaw = STAND_YAW;
      rHandYaw = STAND_YAW;
      lHandPitch = 0.05;
      rHandPitch = 0.05;
    } else if (actionState === 'APPROACHING_BIKE') {
      // Rider turns toward motorcycle, walks 2 natural articulated steps to beside saddle, reaches for left grip
      const p = smoothstep01(u);
      const turnP = segmentProgress(u, 0, 0.35);
      const reachP = segmentProgress(u, 0.55, 1.0);

      const walkX = THREE.MathUtils.lerp(STAND_PELVIS_X, -0.37, p);
      const walkZ = THREE.MathUtils.lerp(STAND_PELVIS_Z, _seatRoot.z + 0.02, p);
      const strideBob = Math.abs(Math.sin(Math.PI * 2 * u)) * 0.018 * (1 - p * 0.3);

      _pelvisPosRoot.set(walkX, STAND_PELVIS_Y + strideBob, walkZ);
      pelvisYaw = THREE.MathUtils.lerp(STAND_YAW, -1.18, turnP);
      torsoPitch = THREE.MathUtils.lerp(-0.04, -0.14, reachP);
      headPitch = -torsoPitch * 0.8;
      headYaw = THREE.MathUtils.lerp(0.14, 0.04, turnP);

      // Step 1 (0..0.5): right foot steps toward saddle; Step 2 (0.5..1.0): left foot closes beside bike
      const stepR = segmentProgress(u, 0.08, 0.54);
      const stepL = segmentProgress(u, 0.48, 0.96);

      _rFootTargetRoot.set(
        THREE.MathUtils.lerp(STAND_R_FOOT_X, -0.35, stepR),
        BOOT_SOLE_Y + Math.sin(Math.PI * stepR) * 0.068,
        THREE.MathUtils.lerp(STAND_R_FOOT_Z, _seatRoot.z + 0.09, stepR),
      );
      _lFootTargetRoot.set(
        THREE.MathUtils.lerp(STAND_L_FOOT_X, STAB_L_FOOT_X - 0.03, stepL),
        BOOT_SOLE_Y + Math.sin(Math.PI * stepL) * 0.068,
        THREE.MathUtils.lerp(STAND_L_FOOT_Z, STAB_L_FOOT_Z - 0.02, stepL),
      );
      lFootYaw = THREE.MathUtils.lerp(STAND_YAW, -0.78, stepL);
      rFootYaw = THREE.MathUtils.lerp(STAND_YAW, -0.92, stepR);
      lFootPitch = 0;
      rFootPitch = 0;

      // Arms swing subtly during walk, then reach smoothly toward left grip & fuel tank
      const cosY = Math.cos(pelvisYaw);
      const sinY = Math.sin(pelvisYaw);
      const swing = Math.sin(Math.PI * 2 * u) * 0.08 * (1 - reachP);

      const walkLHandX = walkX - 0.21 * cosY - sinY * swing;
      const walkLHandY = 0.77;
      const walkLHandZ = walkZ + 0.21 * sinY - cosY * swing;

      const walkRHandX = walkX + 0.21 * cosY + sinY * swing;
      const walkRHandY = 0.77;
      const walkRHandZ = walkZ - 0.21 * sinY + cosY * swing;

      _lHandTargetRoot.set(
        THREE.MathUtils.lerp(walkLHandX, _lGripRoot.x - 0.04, reachP),
        THREE.MathUtils.lerp(walkLHandY, _lGripRoot.y + 0.02, reachP),
        THREE.MathUtils.lerp(walkLHandZ, _lGripRoot.z + 0.03, reachP),
      );
      _rHandTargetRoot.set(
        THREE.MathUtils.lerp(walkRHandX, _lGripRoot.x + 0.16, reachP),
        THREE.MathUtils.lerp(walkRHandY, _rGripRoot.y + 0.06, reachP),
        THREE.MathUtils.lerp(walkRHandZ, _rGripRoot.z + 0.12, reachP),
      );
      lHandYaw = THREE.MathUtils.lerp(pelvisYaw, 0, reachP);
      rHandYaw = THREE.MathUtils.lerp(pelvisYaw, 0, reachP);
      lHandPitch = THREE.MathUtils.lerp(0.04, -0.18, reachP);
      rHandPitch = THREE.MathUtils.lerp(0.04, -0.18, reachP);
    } else if (actionState === 'MOUNTING') {
      // Sub-stage 1 (0..0.28): Grab handlebars & plant left foot cleanly beside bike
      // Sub-stage 2 (0.28..0.74): Swing right leg HIGH over rear seat & rotate hips forward
      // Sub-stage 3 (0.74..1.00): Settle pelvis onto saddle, lock right & left boots on footpegs BEFORE stand retracts
      const s1 = segmentProgress(u, 0.0, 0.28);
      const s2 = segmentProgress(u, 0.28, 0.74);
      const s3 = segmentProgress(u, 0.74, 1.0);

      const p1x = THREE.MathUtils.lerp(-0.37, -0.34, s1);
      const p2x = THREE.MathUtils.lerp(p1x, -0.10, s2);
      const px = THREE.MathUtils.lerp(p2x, _seatedPelvisRoot.x, s3);

      const p1y = THREE.MathUtils.lerp(STAND_PELVIS_Y, _seatedPelvisRoot.y + 0.06, s1);
      const p2y = THREE.MathUtils.lerp(p1y, _seatedPelvisRoot.y + 0.08, s2);
      const py = THREE.MathUtils.lerp(p2y, _seatedPelvisRoot.y, s3);

      const p1z = THREE.MathUtils.lerp(_seatRoot.z + 0.02, _seatRoot.z + 0.03, s1);
      const p2z = THREE.MathUtils.lerp(p1z, _seatedPelvisRoot.z, s2);
      const pz = THREE.MathUtils.lerp(p2z, _seatedPelvisRoot.z, s3);

      _pelvisPosRoot.set(px, py, pz);

      const yaw1 = THREE.MathUtils.lerp(-1.18, -0.92, s1);
      const yaw2 = THREE.MathUtils.lerp(yaw1, -0.12, s2);
      pelvisYaw = THREE.MathUtils.lerp(yaw2, 0, s3);
      pelvisRoll = Math.sin(Math.PI * s2) * 0.07;

      torsoPitch = THREE.MathUtils.lerp(
        -0.14,
        THREE.MathUtils.lerp(-0.32, baseCrouch, s3),
        Math.max(s1, s2),
      );
      headPitch = -torsoPitch * 0.78;
      headYaw = THREE.MathUtils.lerp(0.04, 0, s2);

      // Hands grip handlebars early (s1) and remain solidly locked on grips through seating
      _lHandTargetRoot.set(
        THREE.MathUtils.lerp(_lGripRoot.x - 0.04, _lGripRoot.x, s1),
        THREE.MathUtils.lerp(_lGripRoot.y + 0.02, _lGripRoot.y, s1),
        THREE.MathUtils.lerp(_lGripRoot.z + 0.03, _lGripRoot.z, s1),
      );
      _rHandTargetRoot.set(
        THREE.MathUtils.lerp(_lGripRoot.x + 0.16, _rGripRoot.x, segmentProgress(u, 0.04, 0.34)),
        THREE.MathUtils.lerp(_rGripRoot.y + 0.06, _rGripRoot.y, segmentProgress(u, 0.04, 0.34)),
        THREE.MathUtils.lerp(_rGripRoot.z + 0.12, _rGripRoot.z, segmentProgress(u, 0.04, 0.34)),
      );
      lHandYaw = 0;
      rHandYaw = 0;
      lHandPitch = -0.18;
      rHandPitch = -0.18;

      // Left foot stays grounded until rider is seated, then lifts onto left footpeg cleanly
      const leftPegLift = segmentProgress(u, 0.76, 1.0);
      _lFootTargetRoot.set(
        THREE.MathUtils.lerp(STAB_L_FOOT_X, _lPegRoot.x, leftPegLift) - Math.sin(Math.PI * leftPegLift) * 0.06,
        THREE.MathUtils.lerp(BOOT_SOLE_Y, _lPegRoot.y, leftPegLift) + Math.sin(Math.PI * leftPegLift) * 0.05,
        THREE.MathUtils.lerp(STAB_L_FOOT_Z, _lPegRoot.z, leftPegLift),
      );
      lFootYaw = THREE.MathUtils.lerp(-0.55 * (1 - s2), 0.08, leftPegLift);
      lFootPitch = THREE.MathUtils.lerp(0, 0.14, leftPegLift);

      // Right leg arcs smoothly HIGH over rear seat & lands onto right footpeg BEFORE stand retracts
      if (u < 0.28) {
        _rFootTargetRoot.set(
          THREE.MathUtils.lerp(-0.35, -0.32, s1),
          BOOT_SOLE_Y + s1 * 0.08,
          THREE.MathUtils.lerp(_seatRoot.z + 0.09, _seatRoot.z + 0.20, s1),
        );
        rFootYaw = THREE.MathUtils.lerp(-0.92, -0.65, s1);
        rFootPitch = s1 * 0.12;
      } else if (u < 0.74) {
        const arcLift = Math.sin(Math.PI * s2);
        const sideCross = s2 < 0.5
          ? THREE.MathUtils.lerp(-0.32, 0.02, segmentProgress(s2, 0, 0.5))
          : THREE.MathUtils.lerp(0.02, _rPegRoot.x + 0.05, segmentProgress(s2, 0.5, 1.0));
        const arcZ = s2 < 0.5
          ? THREE.MathUtils.lerp(_seatRoot.z + 0.20, TAIL_SWING_Z, segmentProgress(s2, 0, 0.5))
          : THREE.MathUtils.lerp(TAIL_SWING_Z, _rPegRoot.z + 0.06, segmentProgress(s2, 0.5, 1.0));
        const arcY = THREE.MathUtils.lerp(BOOT_SOLE_Y + 0.08, _rPegRoot.y + 0.05, s2) + arcLift * (TAIL_CLEAR_Y - 0.34);

        _rFootTargetRoot.set(sideCross, arcY, arcZ);
        rFootYaw = THREE.MathUtils.lerp(-0.65, -0.08, s2);
        rFootPitch = arcLift * 0.22;
      } else {
        _rFootTargetRoot.set(
          THREE.MathUtils.lerp(_rPegRoot.x + 0.05, _rPegRoot.x, s3),
          THREE.MathUtils.lerp(_rPegRoot.y + 0.05, _rPegRoot.y, s3),
          THREE.MathUtils.lerp(_rPegRoot.z + 0.06, _rPegRoot.z, s3),
        );
        rFootYaw = -0.08;
        rFootPitch = THREE.MathUtils.lerp(0.1, 0.14, s3);
      }
    }

    // Apply solved pelvis, torso & helmet orientations in bikeRig.root frame -> bikeBody frame
    _tmpEuler.set(pelvisPitch, pelvisYaw, pelvisRoll, 'YXZ');
    _pelvisQuatRoot.setFromEuler(_tmpEuler);

    this.pelvisGroup.position.copy(_pelvisPosRoot).applyMatrix4(_rootToBikeMat);
    this.pelvisGroup.quaternion.multiplyQuaternions(_rootToBikeRotQuat, _pelvisQuatRoot);

    this.torsoGroup.rotation.set(torsoPitch, torsoYaw, torsoRoll);
    this.helmetGroup.rotation.set(headPitch, headYaw, headRoll);

    // Refresh rider subtree world matrices after updating pelvis/torso so shoulder & hip sockets are exact
    this.pelvisGroup.updateMatrixWorld(true);

    // Compute natural anatomical elbow & knee pole hints rotated with rider pelvis yaw
    const sinYaw = Math.sin(pelvisYaw);
    const cosYaw = Math.cos(pelvisYaw);
    const rotOffsetX = (lx: number, lz: number) => lx * cosYaw + lz * sinYaw;
    const rotOffsetZ = (lx: number, lz: number) => -lx * sinYaw + lz * cosYaw;

    // Elbow poles point behind & outward relative to rider chest
    _lElbowPoleRoot.set(
      (_pelvisPosRoot.x + _lHandTargetRoot.x) * 0.5 + rotOffsetX(-0.38, 0.16),
      (_pelvisPosRoot.y + _lHandTargetRoot.y) * 0.5 + 0.04,
      (_pelvisPosRoot.z + _lHandTargetRoot.z) * 0.5 + rotOffsetZ(-0.38, 0.16),
    );
    _rElbowPoleRoot.set(
      (_pelvisPosRoot.x + _rHandTargetRoot.x) * 0.5 + rotOffsetX(0.38, 0.16),
      (_pelvisPosRoot.y + _rHandTargetRoot.y) * 0.5 + 0.04,
      (_pelvisPosRoot.z + _rHandTargetRoot.z) * 0.5 + rotOffsetZ(0.38, 0.16),
    );

    // Knee poles bend forward & gently outward along rider facing direction
    _lKneePoleRoot.set(
      (_pelvisPosRoot.x + _lFootTargetRoot.x) * 0.5 + rotOffsetX(-0.26, -0.44),
      (_pelvisPosRoot.y + _lFootTargetRoot.y) * 0.5 + 0.14,
      (_pelvisPosRoot.z + _lFootTargetRoot.z) * 0.5 + rotOffsetZ(-0.26, -0.44),
    );
    _rKneePoleRoot.set(
      (_pelvisPosRoot.x + _rFootTargetRoot.x) * 0.5 + rotOffsetX(0.28, -0.44),
      (_pelvisPosRoot.y + _rFootTargetRoot.y) * 0.5 + 0.16,
      (_pelvisPosRoot.z + _rFootTargetRoot.z) * 0.5 + rotOffsetZ(0.28, -0.44),
    );

    this.solveRootLimbIK(
      this.leftArm,
      this.leftShoulderSocket,
      _lHandTargetRoot,
      _lElbowPoleRoot,
      lHandYaw,
      lHandPitch,
      _lHandBike,
      _lElbowPoleBike,
      _lShoulder,
    );
    this.solveRootLimbIK(
      this.rightArm,
      this.rightShoulderSocket,
      _rHandTargetRoot,
      _rElbowPoleRoot,
      rHandYaw,
      rHandPitch,
      _rHandBike,
      _rElbowPoleBike,
      _rShoulder,
    );
    this.solveRootLimbIK(
      this.leftLeg,
      this.leftHipSocket,
      _lFootTargetRoot,
      _lKneePoleRoot,
      lFootYaw,
      lFootPitch,
      _lFootBike,
      _lKneePoleBike,
      _lHip,
    );
    this.solveRootLimbIK(
      this.rightLeg,
      this.rightHipSocket,
      _rFootTargetRoot,
      _rKneePoleRoot,
      rFootYaw,
      rFootPitch,
      _rFootBike,
      _rKneePoleBike,
      _rHip,
    );
  }

  public setSuitColor(hex: string): void {
    this.suitAccentMat?.color.set(hex);
    this.helmetStripeMat?.color.set(hex);
  }

  /**
   * Hides only the rider's helmet & torso during First-Person cockpit view so the
   * camera never clips inside the helmet while keeping both gloved hands visible on the bars.
   */
  public setFirstPersonMode(isFirstPerson: boolean): void {
    if (this.helmetGroup) {
      this.helmetGroup.visible = !isFirstPerson;
    }
    if (this.torsoGroup) {
      this.torsoGroup.visible = !isFirstPerson;
    }
  }

  public getRiderRoot(): THREE.Object3D | null {
    return this.riderRoot;
  }

  public unmount(): void {
    if (!this.riderRoot) return;
    this.riderRoot.parent?.remove(this.riderRoot);
    this.bikeRig = null;
  }

  public dispose(): void {
    if (this.riderRoot) {
      this.riderRoot.parent?.remove(this.riderRoot);
      const disposedGeo = new Set<THREE.BufferGeometry>();
      const disposedMat = new Set<THREE.Material>();
      this.riderRoot.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry && !disposedGeo.has(mesh.geometry)) {
            disposedGeo.add(mesh.geometry);
            mesh.geometry.dispose();
          }
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => {
              if (!disposedMat.has(m)) {
                disposedMat.add(m);
                m.dispose();
              }
            });
          } else if (mesh.material && !disposedMat.has(mesh.material)) {
            disposedMat.add(mesh.material);
            mesh.material.dispose();
          }
        }
      });
    }
    this.riderRoot = null;
    this.pelvisGroup = null;
    this.torsoGroup = null;
    this.helmetGroup = null;
    this.leftShoulderSocket = null;
    this.rightShoulderSocket = null;
    this.leftHipSocket = null;
    this.rightHipSocket = null;
    this.leftArm = null;
    this.rightArm = null;
    this.leftLeg = null;
    this.rightLeg = null;
    this.bikeRig = null;
    this.suitAccentMat = null;
    this.helmetStripeMat = null;
  }
}
