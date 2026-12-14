import * as THREE from 'three';
import type { BikeLivery } from '../types/game';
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
    this.unmount();
    this.bikeRig = bikeRig;
    this.posture.tuckAmount = 0;
    this.posture.bodyShiftX = 0;
    this.posture.wheelieLeanBack = 0;
    this.posture.brakeBrace = 0;
    this.posture.headStabilizeZ = 0;

    const accentColor = suitColorHex || livery.primaryHex;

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
      this.bikeRig.root.updateMatrixWorld(true);
      _invBikeMat.copy(this.bikeRig.bikeBody.matrixWorld).invert();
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

  public unmount(): void {
    if (!this.riderRoot) return;
    this.riderRoot.parent?.remove(this.riderRoot);
    this.riderRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
    this.riderRoot = null;
    this.pelvisGroup = null;
    this.torsoGroup = null;
    this.helmetGroup = null;
    this.leftArm = null;
    this.rightArm = null;
    this.leftLeg = null;
    this.rightLeg = null;
    this.bikeRig = null;
    this.suitAccentMat = null;
    this.helmetStripeMat = null;
  }

  public dispose(): void {
    this.unmount();
  }
}
