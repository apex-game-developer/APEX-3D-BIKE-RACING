import type { BikeHornConfig } from '../data/bikeLightingAudioConfig';
import type { GameSettings } from '../types/game';

export type EngineSoundProfile =
  | 'inline4'
  | 'v4'
  | 'vtwin'
  | 'triple'
  | 'supercharged4'
  | 'photon-turbine'
  | 'plasma-v8'
  | 'quantum-hyperdrive';

export type MusicTrackMode = 'menu' | 'race';

/**
 * Procedural Web Audio Racing Sound Engine
 * - 5 distinct motorcycle engine synthesis profiles (Inline-4, V4, V-Twin, Triple, Supercharged-4)
 * - RPM-driven harmonic oscillators, intake roar, supercharger whine, & exhaust resonance
 * - Hydraulic braking scrub / tire squeal synthesizer
 * - Gear-shift crackle, high-speed wind rush, near-miss Doppler whoosh, impact thud
 * - Procedural electronic synthwave racing background music sequencer with independent volume
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private engineGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private envGain: GainNode | null = null;
  private hornBusGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private menuTrackGain: GainNode | null = null;
  private raceTrackGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private oscPrimary: OscillatorNode | null = null;
  private oscHarmonic: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private oscWhine: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private whineGain: GainNode | null = null;

  private windSource: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;

  private brakeSource: AudioBufferSourceNode | null = null;
  private brakeFilter: BiquadFilterNode | null = null;
  private brakeGain: GainNode | null = null;

  private roadSource: AudioBufferSourceNode | null = null;
  private roadFilter: BiquadFilterNode | null = null;
  private roadGain: GainNode | null = null;

  private hornOscA: OscillatorNode | null = null;
  private hornOscB: OscillatorNode | null = null;
  private hornOscC: OscillatorNode | null = null;
  private hornLowpass: BiquadFilterNode | null = null;
  private hornPresence: BiquadFilterNode | null = null;
  private hornGain: GainNode | null = null;
  private hornActive = false;
  private hornConfig: BikeHornConfig = {
    bikeId: 'vortex-r299',
    profileName: 'Vortex Twin-Disc Sport',
    primaryHz: 425,
    secondaryHz: 535,
    overtoneHz: 1070,
    waveformA: 'sawtooth',
    waveformB: 'square',
    lowpassHz: 3000,
    presenceHz: 1420,
    presenceGainDb: 5.2,
    gain: 0.68,
    engineDuckFactor: 0.8,
  };

  private sirenOscPrimary: OscillatorNode | null = null;
  private sirenOscSecondary: OscillatorNode | null = null;
  private sirenLfo: OscillatorNode | null = null;
  private sirenLfoGain: GainNode | null = null;
  private sirenFilter: BiquadFilterNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenActive = false;
  private pursuitIntensity = 0;

  private initialized = false;
  private engineActive = false;
  private musicActive = false;
  private musicTrack: MusicTrackMode = 'menu';
  private activeLoopTrack: MusicTrackMode | null = null;
  private musicTimerId: number | null = null;
  private musicStep = 0;
  private autoplayArmed = false;

  private profile: EngineSoundProfile = 'inline4';
  private masterVolume = 0.72;
  private engineVolume = 0.76;
  private hornVolume = 0.94;
  private sfxVolume = 0.8;
  private environmentVolume = 0.78;
  private musicVolume = 0.45;
  private muted = false;

  public setSettings(
    settings: Pick<
      GameSettings,
      | 'masterVolume'
      | 'engineVolume'
      | 'sfxVolume'
      | 'musicVolume'
      | 'muted'
    > & {
      hornVolume?: number;
      environmentVolume?: number;
    },
  ): void {
    this.masterVolume = settings.masterVolume;
    this.engineVolume = settings.engineVolume;
    this.hornVolume = settings.hornVolume ?? this.hornVolume;
    this.sfxVolume = settings.sfxVolume;
    this.environmentVolume = settings.environmentVolume ?? settings.sfxVolume;
    this.musicVolume = settings.musicVolume ?? 0.45;
    this.muted = settings.muted;
    this.applyGainLevels();
  }

  public setEngineProfile(profile: EngineSoundProfile): void {
    this.profile = profile;
    if (!this.oscPrimary || !this.oscHarmonic) return;

    if (profile === 'v4') {
      this.oscPrimary.type = 'sawtooth';
      this.oscHarmonic.type = 'triangle';
    } else if (profile === 'vtwin') {
      this.oscPrimary.type = 'square';
      this.oscHarmonic.type = 'sawtooth';
    } else if (profile === 'triple') {
      this.oscPrimary.type = 'sawtooth';
      this.oscHarmonic.type = 'sine';
    } else if (profile === 'supercharged4') {
      this.oscPrimary.type = 'sawtooth';
      this.oscHarmonic.type = 'square';
    } else if (profile === 'photon-turbine') {
      this.oscPrimary.type = 'triangle';
      this.oscHarmonic.type = 'sine';
    } else if (profile === 'plasma-v8') {
      this.oscPrimary.type = 'sawtooth';
      this.oscHarmonic.type = 'triangle';
    } else if (profile === 'quantum-hyperdrive') {
      this.oscPrimary.type = 'sine';
      this.oscHarmonic.type = 'triangle';
    } else {
      this.oscPrimary.type = 'sawtooth';
      this.oscHarmonic.type = 'sawtooth';
    }
  }

  public setBikeHornConfig(config: BikeHornConfig): void {
    this.hornConfig = config;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.hornOscA) {
      this.hornOscA.type = config.waveformA;
      this.hornOscA.frequency.setTargetAtTime(config.primaryHz, now, 0.01);
    }
    if (this.hornOscB) {
      this.hornOscB.type = config.waveformB;
      this.hornOscB.frequency.setTargetAtTime(config.secondaryHz, now, 0.01);
    }
    if (this.hornOscC) {
      this.hornOscC.frequency.setTargetAtTime(config.overtoneHz, now, 0.01);
    }
    if (this.hornLowpass) {
      this.hornLowpass.frequency.setTargetAtTime(config.lowpassHz, now, 0.01);
    }
    if (this.hornPresence) {
      this.hornPresence.frequency.setTargetAtTime(config.presenceHz, now, 0.01);
      this.hornPresence.gain.setTargetAtTime(config.presenceGainDb, now, 0.01);
    }
    if (this.hornActive && this.hornGain && !this.muted) {
      this.hornGain.gain.setTargetAtTime(config.gain, now, 0.015);
    }
  }

  public getBikeHornConfig(): BikeHornConfig {
    return this.hornConfig;
  }

  private handleAutoplayGesture = (): void => {
    this.ensureStarted();
    if (this.ctx && this.ctx.state === 'running') {
      this.disarmAutoplayUnlock();
    }
  };

  /**
   * Safely unlocks WebAudio on the user's first pointer/key interaction when
   * blocked by browser autoplay policies, emitting zero console errors or warnings.
   */
  public armAutoplayUnlock(): void {
    if (typeof window === 'undefined') return;
    if (this.initialized && this.ctx?.state === 'running') return;

    // If user already interacted earlier in this tab session, start immediately
    const userActivation = (
      navigator as unknown as { userActivation?: { hasBeenActive?: boolean } }
    )?.userActivation;
    if (userActivation?.hasBeenActive) {
      this.ensureStarted();
      if (this.ctx?.state === 'running') return;
    }

    if (this.autoplayArmed) return;
    this.autoplayArmed = true;
    window.addEventListener('pointerdown', this.handleAutoplayGesture, {
      passive: true,
      capture: true,
    });
    window.addEventListener('keydown', this.handleAutoplayGesture, {
      passive: true,
      capture: true,
    });
    window.addEventListener('touchstart', this.handleAutoplayGesture, {
      passive: true,
      capture: true,
    });
  }

  private disarmAutoplayUnlock(): void {
    if (!this.autoplayArmed || typeof window === 'undefined') return;
    this.autoplayArmed = false;
    window.removeEventListener('pointerdown', this.handleAutoplayGesture, true);
    window.removeEventListener('keydown', this.handleAutoplayGesture, true);
    window.removeEventListener('touchstart', this.handleAutoplayGesture, true);
  }

  public ensureStarted(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx
          .resume()
          .then(() => {
            if (this.ctx?.state === 'running') {
              this.disarmAutoplayUnlock();
              this.applyGainLevels();
              if (this.musicActive) {
                this.startMusicLoop();
              }
            }
          })
          .catch(() => {
            // Silently wait for next user gesture if autoplay is still restricted
          });
      } else if (this.ctx?.state === 'running') {
        this.disarmAutoplayUnlock();
        if (this.musicActive && this.musicTimerId === null) {
          this.startMusicLoop();
        }
      }
      return;
    }

    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Soft master peak limiter guarantees zero digital clipping even with full horn + high-RPM engine
      const masterLimiter = ctx.createDynamicsCompressor();
      masterLimiter.threshold.value = -4.5;
      masterLimiter.knee.value = 12;
      masterLimiter.ratio.value = 8;
      masterLimiter.attack.value = 0.003;
      masterLimiter.release.value = 0.14;
      masterLimiter.connect(ctx.destination);

      const masterGain = ctx.createGain();
      const engineGain = ctx.createGain();
      const sfxGain = ctx.createGain();
      const envGain = ctx.createGain();
      const hornBusGain = ctx.createGain();
      const musicGain = ctx.createGain();
      const menuTrackGain = ctx.createGain();
      const raceTrackGain = ctx.createGain();

      masterGain.connect(masterLimiter);
      engineGain.connect(masterGain);
      sfxGain.connect(masterGain);
      envGain.connect(masterGain);
      hornBusGain.connect(masterGain);
      musicGain.connect(masterGain);
      menuTrackGain.connect(musicGain);
      raceTrackGain.connect(musicGain);

      menuTrackGain.gain.value = this.musicTrack === 'menu' ? 1 : 0;
      raceTrackGain.gain.value = this.musicTrack === 'race' ? 1 : 0;

      this.masterLimiter = masterLimiter;
      this.masterGain = masterGain;
      this.engineGain = engineGain;
      this.sfxGain = sfxGain;
      this.envGain = envGain;
      this.hornBusGain = hornBusGain;
      this.musicGain = musicGain;
      this.menuTrackGain = menuTrackGain;
      this.raceTrackGain = raceTrackGain;

      // Engine harmonic synthesis chain
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 620;
      engineFilter.Q.value = 3.2;
      engineFilter.connect(engineGain);
      this.engineFilter = engineFilter;

      const oscPrimary = ctx.createOscillator();
      const oscHarmonic = ctx.createOscillator();
      const oscSub = ctx.createOscillator();
      const oscWhine = ctx.createOscillator();

      oscPrimary.type = 'sawtooth';
      oscHarmonic.type = 'sawtooth';
      oscSub.type = 'triangle';
      oscWhine.type = 'sine';

      const primaryGain = ctx.createGain();
      primaryGain.gain.value = 0.24;
      const harmonicGain = ctx.createGain();
      harmonicGain.gain.value = 0.14;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.2;
      const whineGain = ctx.createGain();
      whineGain.gain.value = 0.0;

      oscPrimary.connect(primaryGain);
      oscHarmonic.connect(harmonicGain);
      oscSub.connect(subGain);
      oscWhine.connect(whineGain);

      primaryGain.connect(engineFilter);
      harmonicGain.connect(engineFilter);
      subGain.connect(engineFilter);
      whineGain.connect(engineGain);

      oscPrimary.start();
      oscHarmonic.start();
      oscSub.start();
      oscWhine.start();

      this.oscPrimary = oscPrimary;
      this.oscHarmonic = oscHarmonic;
      this.oscSub = oscSub;
      this.oscWhine = oscWhine;
      this.whineGain = whineGain;

      // Shared white noise buffer for wind rush, braking rotor scrub & synthwave percussion
      const noiseLen = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = noiseBuf;

      // Wind rush layer
      const windSource = ctx.createBufferSource();
      windSource.buffer = noiseBuf;
      windSource.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 480;
      windFilter.Q.value = 0.7;

      const windGain = ctx.createGain();
      windGain.gain.value = 0;

      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(envGain);
      windSource.start();

      this.windSource = windSource;
      this.windFilter = windFilter;
      this.windGain = windGain;

      // Braking disc/tire scrub layer
      const brakeSource = ctx.createBufferSource();
      brakeSource.buffer = noiseBuf;
      brakeSource.loop = true;

      const brakeFilter = ctx.createBiquadFilter();
      brakeFilter.type = 'bandpass';
      brakeFilter.frequency.value = 1450;
      brakeFilter.Q.value = 3.6;

      const brakeGain = ctx.createGain();
      brakeGain.gain.value = 0;

      brakeSource.connect(brakeFilter);
      brakeFilter.connect(brakeGain);
      brakeGain.connect(sfxGain);
      brakeSource.start();

      this.brakeSource = brakeSource;
      this.brakeFilter = brakeFilter;
      this.brakeGain = brakeGain;

      // Road & tire surface rolling layer (dry asphalt hum + wet tarmac hiss)
      const roadSource = ctx.createBufferSource();
      roadSource.buffer = noiseBuf;
      roadSource.loop = true;

      const roadFilter = ctx.createBiquadFilter();
      roadFilter.type = 'bandpass';
      roadFilter.frequency.value = 185;
      roadFilter.Q.value = 0.85;

      const roadGain = ctx.createGain();
      roadGain.gain.value = 0;

      roadSource.connect(roadFilter);
      roadFilter.connect(roadGain);
      roadGain.connect(envGain);
      roadSource.start();

      this.roadSource = roadSource;
      this.roadFilter = roadFilter;
      this.roadGain = roadGain;

      // High-output, distortion-free 3-oscillator motorcycle horn chain (bike-specific voicing)
      const hornOscA = ctx.createOscillator();
      const hornOscB = ctx.createOscillator();
      const hornOscC = ctx.createOscillator();
      const hornMixA = ctx.createGain();
      const hornMixB = ctx.createGain();
      const hornMixC = ctx.createGain();
      const hornLowpass = ctx.createBiquadFilter();
      const hornPresence = ctx.createBiquadFilter();
      const hornGain = ctx.createGain();

      hornOscA.type = this.hornConfig.waveformA;
      hornOscA.frequency.value = this.hornConfig.primaryHz;
      hornOscB.type = this.hornConfig.waveformB;
      hornOscB.frequency.value = this.hornConfig.secondaryHz;
      hornOscC.type = 'triangle';
      hornOscC.frequency.value = this.hornConfig.overtoneHz;

      hornMixA.gain.value = 0.52;
      hornMixB.gain.value = 0.46;
      hornMixC.gain.value = 0.22;

      hornLowpass.type = 'lowpass';
      hornLowpass.frequency.value = this.hornConfig.lowpassHz;
      hornLowpass.Q.value = 1.1;

      hornPresence.type = 'peaking';
      hornPresence.frequency.value = this.hornConfig.presenceHz;
      hornPresence.Q.value = 1.6;
      hornPresence.gain.value = this.hornConfig.presenceGainDb;

      hornGain.gain.value = 0;

      hornOscA.connect(hornMixA);
      hornOscB.connect(hornMixB);
      hornOscC.connect(hornMixC);
      hornMixA.connect(hornLowpass);
      hornMixB.connect(hornLowpass);
      hornMixC.connect(hornLowpass);
      hornLowpass.connect(hornPresence);
      hornPresence.connect(hornGain);
      hornGain.connect(hornBusGain);

      hornOscA.start();
      hornOscB.start();
      hornOscC.start();

      this.hornOscA = hornOscA;
      this.hornOscB = hornOscB;
      this.hornOscC = hornOscC;
      this.hornLowpass = hornLowpass;
      this.hornPresence = hornPresence;
      this.hornGain = hornGain;

      // Police pursuit dual-tone siren synthesizer (routed through sfxGain)
      const sirenOscPrimary = ctx.createOscillator();
      const sirenOscSecondary = ctx.createOscillator();
      const sirenLfo = ctx.createOscillator();
      const sirenLfoGain = ctx.createGain();
      const sirenFilter = ctx.createBiquadFilter();
      const sirenGain = ctx.createGain();

      sirenOscPrimary.type = 'sawtooth';
      sirenOscPrimary.frequency.value = 840;
      sirenOscSecondary.type = 'triangle';
      sirenOscSecondary.frequency.value = 1120;

      sirenLfo.type = 'sine';
      sirenLfo.frequency.value = 0.72; // wail cycle, speeds up to yelp at higher wanted levels
      sirenLfoGain.gain.value = 260;

      sirenFilter.type = 'bandpass';
      sirenFilter.frequency.value = 1180;
      sirenFilter.Q.value = 2.1;

      sirenGain.gain.value = 0;

      sirenLfo.connect(sirenLfoGain);
      sirenLfoGain.connect(sirenOscPrimary.frequency);
      sirenLfoGain.connect(sirenOscSecondary.frequency);

      const sirenMix1 = ctx.createGain();
      sirenMix1.gain.value = 0.55;
      const sirenMix2 = ctx.createGain();
      sirenMix2.gain.value = 0.3;

      sirenOscPrimary.connect(sirenMix1);
      sirenOscSecondary.connect(sirenMix2);
      sirenMix1.connect(sirenFilter);
      sirenMix2.connect(sirenFilter);
      sirenFilter.connect(sirenGain);
      sirenGain.connect(sfxGain);

      sirenOscPrimary.start();
      sirenOscSecondary.start();
      sirenLfo.start();

      this.sirenOscPrimary = sirenOscPrimary;
      this.sirenOscSecondary = sirenOscSecondary;
      this.sirenLfo = sirenLfo;
      this.sirenLfoGain = sirenLfoGain;
      this.sirenFilter = sirenFilter;
      this.sirenGain = sirenGain;

      this.initialized = true;
      this.setEngineProfile(this.profile);
      this.applyGainLevels();

      if (ctx.state === 'suspended') {
        void ctx
          .resume()
          .then(() => {
            if (this.ctx?.state === 'running') {
              this.disarmAutoplayUnlock();
              this.applyGainLevels();
              if (this.musicActive) {
                this.startMusicLoop();
              }
            } else {
              this.armAutoplayUnlock();
            }
          })
          .catch(() => {
            this.armAutoplayUnlock();
          });
      } else {
        this.disarmAutoplayUnlock();
        if (this.musicActive) {
          this.startMusicLoop();
        }
      }
    } catch {
      this.initialized = false;
    }
  }

  private applyGainLevels(): void {
    if (
      !this.ctx ||
      !this.masterGain ||
      !this.engineGain ||
      !this.sfxGain ||
      !this.envGain ||
      !this.hornBusGain ||
      !this.musicGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    const master = this.muted ? 0 : this.masterVolume;
    const engineDuck = this.hornActive ? this.hornConfig.engineDuckFactor : 1.0;
    this.masterGain.gain.setTargetAtTime(master, now, 0.03);
    this.engineGain.gain.setTargetAtTime(
      this.engineActive ? this.engineVolume * 0.52 * engineDuck : 0,
      now,
      0.04,
    );
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.78, now, 0.04);
    this.envGain.gain.setTargetAtTime(this.environmentVolume * 0.85, now, 0.05);
    // Dedicated loud horn bus controlled cleanly by hornVolume (never buried by engine/wind, soft-limited)
    const hornBusLevel = this.muted
      ? 0
      : Math.max(0, Math.min(1.24, this.hornVolume * 1.24));
    this.hornBusGain.gain.setTargetAtTime(hornBusLevel, now, 0.02);

    const trackScale = this.musicTrack === 'menu' ? 0.36 : 0.34;
    this.musicGain.gain.setTargetAtTime(
      this.musicActive ? this.musicVolume * trackScale : 0,
      now,
      0.14,
    );

    // Smooth crossfade between menu & racing soundtrack sub-buses
    if (this.menuTrackGain && this.raceTrackGain) {
      this.menuTrackGain.gain.setTargetAtTime(
        this.musicActive && this.musicTrack === 'menu' ? 1 : 0,
        now,
        0.14,
      );
      this.raceTrackGain.gain.setTargetAtTime(
        this.musicActive && this.musicTrack === 'race' ? 1 : 0,
        now,
        0.14,
      );
    }
  }

  public setEngineRunning(running: boolean): void {
    this.engineActive = running;
    if (!running) {
      this.hornActive = false;
      this.sirenActive = false;
      this.pursuitIntensity = 0;
    }
    this.applyGainLevels();
    if (!running && this.ctx) {
      const now = this.ctx.currentTime;
      this.windGain?.gain.setTargetAtTime(0, now, 0.08);
      this.brakeGain?.gain.setTargetAtTime(0, now, 0.05);
      this.roadGain?.gain.setTargetAtTime(0, now, 0.08);
      this.hornGain?.gain.setTargetAtTime(0, now, 0.02);
      this.sirenGain?.gain.setTargetAtTime(0, now, 0.08);
    }
  }

  public setHornActive(active: boolean): void {
    if (active && (!this.initialized || this.ctx?.state === 'suspended')) {
      this.ensureStarted();
    }
    const wasActive = this.hornActive;
    this.hornActive = active;
    if (!this.initialized || !this.ctx || !this.hornGain) return;
    if (wasActive === active && this.ctx.state === 'running') return;
    const now = this.ctx.currentTime;
    const targetGain = active && !this.muted ? this.hornConfig.gain : 0;
    this.hornGain.gain.cancelScheduledValues(now);
    // Instant punchy onset (8ms) and clean non-clicking release (22ms)
    this.hornGain.gain.setTargetAtTime(targetGain, now, active ? 0.008 : 0.022);
    // Gently duck engine while horn is held so horn cuts clearly through high-RPM exhaust & wind
    this.applyGainLevels();
  }

  public playIndicatorTick(blinkOn: boolean): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(blinkOn ? 1850 : 1320, now);
    osc.frequency.exponentialRampToValueAtTime(blinkOn ? 920 : 680, now + 0.014);
    gain.gain.setValueAtTime(0.048, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.02);
  }

  public setPoliceSiren(
    active: boolean,
    proximity01 = 0,
    wantedLevel = 1,
  ): void {
    this.sirenActive = active;
    this.pursuitIntensity = active
      ? Math.max(0.2, Math.min(1, wantedLevel / 5))
      : 0;

    if (
      !this.initialized ||
      !this.ctx ||
      !this.sirenGain ||
      !this.sirenLfo ||
      !this.sirenLfoGain ||
      !this.sirenFilter ||
      !this.sirenOscPrimary ||
      !this.sirenOscSecondary
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.sirenGain.gain.setTargetAtTime(0, now, 0.09);
      return;
    }

    const prox = Math.max(0, Math.min(1, proximity01));
    const lvl = Math.max(1, Math.min(5, wantedLevel));

    // Escalate from slower highway wail (L1-L2) to urgent dual-tone yelp (L3-L5)
    const lfoHz = lvl >= 4 ? 2.15 : lvl === 3 ? 1.45 : 0.78 + lvl * 0.12;
    const sweepHz = lvl >= 4 ? 320 : 250;
    const base1 = 760 + prox * 110 + (lvl - 1) * 18;
    const base2 = 1040 + prox * 130 + (lvl - 1) * 24;
    const cutoff = 760 + prox * 1250;
    const gainLevel = (0.028 + prox * 0.115) * (0.88 + lvl * 0.04);

    this.sirenLfo.frequency.setTargetAtTime(lfoHz, now, 0.14);
    this.sirenLfoGain.gain.setTargetAtTime(sweepHz, now, 0.14);
    this.sirenOscPrimary.frequency.setTargetAtTime(base1, now, 0.08);
    this.sirenOscSecondary.frequency.setTargetAtTime(base2, now, 0.08);
    this.sirenFilter.frequency.setTargetAtTime(cutoff, now, 0.08);
    this.sirenGain.gain.setTargetAtTime(gainLevel, now, 0.08);
  }

  public playPoliceAlert(kind: 'wanted-up' | 'escaped' | 'busted'): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    if (kind === 'wanted-up') {
      // Crisp two-tone tactical police dispatch chirp
      [920, 1240].forEach((freq, i) => {
        const t0 = now + i * 0.1;
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.18, t0 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
        osc.connect(gain);
        gain.connect(this.sfxGain!);
        osc.start(t0);
        osc.stop(t0 + 0.12);
      });
    } else if (kind === 'escaped') {
      // Bright triumphant escape chord
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const t0 = now + i * 0.065;
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.16, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.42);
        osc.connect(gain);
        gain.connect(this.sfxGain!);
        osc.start(t0);
        osc.stop(t0 + 0.44);
      });
    } else {
      // Heavy descending busted interceptor tone
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.46);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.5);
    }
  }

  public setMusicPlaying(playing: boolean, track?: MusicTrackMode): void {
    const nextTrack = track ?? this.musicTrack;
    const trackChanged = nextTrack !== this.musicTrack;
    this.musicTrack = nextTrack;
    this.musicActive = playing;

    if (playing) {
      if (!this.initialized || this.ctx?.state !== 'running') {
        this.armAutoplayUnlock();
      }
      this.applyGainLevels();
      if (this.initialized) {
        if (trackChanged || this.musicTimerId === null || this.activeLoopTrack !== nextTrack) {
          this.stopMusicLoop();
          this.musicStep = 0;
          this.startMusicLoop();
        }
      }
    } else {
      this.applyGainLevels();
      this.stopMusicLoop();
    }
  }

  public getMusicTrack(): MusicTrackMode {
    return this.musicTrack;
  }

  private triggerMenuMusicStep(): void {
    if (
      !this.ctx ||
      !this.menuTrackGain ||
      !this.musicActive ||
      this.musicTrack !== 'menu' ||
      this.muted ||
      this.musicVolume <= 0.01 ||
      this.ctx.state !== 'running'
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    const step = this.musicStep % 32; // 4-bar phrase @ 8th notes (112 BPM)
    const barIdx = Math.floor(step / 8) % 4;
    const beatStep = step % 8;

    // 4-bar atmospheric synthwave chord progression: Dm9 -> Fmaj7 -> Bbmaj7 -> Csus4/C
    const bassRoots = [73.42, 87.31, 58.27, 65.41]; // D2, F2, Bb1, C2
    const padChords: [number, number, number][] = [
      [293.66, 349.23, 440.0], // D4, F4, A4
      [261.63, 349.23, 440.0], // C4, F4, A4
      [233.08, 293.66, 349.23], // Bb3, D4, F4
      [261.63, 329.63, 392.0], // C4, E4, G4
    ];
    const arpPatterns: number[][] = [
      [293.66, 440.0, 523.25, 440.0, 587.33, 523.25, 440.0, 349.23],
      [349.23, 440.0, 523.25, 659.25, 523.25, 440.0, 349.23, 440.0],
      [233.08, 349.23, 440.0, 587.33, 440.0, 349.23, 293.66, 349.23],
      [261.63, 392.0, 523.25, 587.33, 523.25, 392.0, 329.63, 392.0],
    ];

    // 1. Lush warm analog synthwave pad swelling on each bar downbeat
    if (beatStep === 0) {
      const chord = padChords[barIdx];
      const padFilter = this.ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.setValueAtTime(520, now);
      padFilter.frequency.linearRampToValueAtTime(1180, now + 0.9);
      padFilter.frequency.linearRampToValueAtTime(640, now + 2.05);
      padFilter.Q.value = 1.4;

      const padEnv = this.ctx.createGain();
      padEnv.gain.setValueAtTime(0.001, now);
      padEnv.gain.linearRampToValueAtTime(0.115, now + 0.36);
      padEnv.gain.setValueAtTime(0.1, now + 1.55);
      padEnv.gain.exponentialRampToValueAtTime(0.001, now + 2.18);

      padFilter.connect(padEnv);
      padEnv.connect(this.menuTrackGain);

      chord.forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        osc.type = idx === 1 ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime(idx === 0 ? -5 : idx === 2 ? 5 : 0, now);
        const voiceGain = this.ctx!.createGain();
        voiceGain.gain.value = 0.33;
        osc.connect(voiceGain);
        voiceGain.connect(padFilter);
        osc.start(now);
        osc.stop(now + 2.2);
      });
    }

    // 2. Deep rolling synthwave analog bass pulse (8th-note pocket)
    const bassFreq = bassRoots[barIdx] * (beatStep === 7 ? 1.5 : 1);
    const bassOsc = this.ctx.createOscillator();
    const bassFilter = this.ctx.createBiquadFilter();
    const bassEnv = this.ctx.createGain();
    bassOsc.type = 'sawtooth';
    bassOsc.frequency.setValueAtTime(bassFreq, now);
    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(beatStep % 2 === 0 ? 390 : 280, now);
    bassFilter.frequency.exponentialRampToValueAtTime(125, now + 0.22);
    bassFilter.Q.value = 2.0;

    bassEnv.gain.setValueAtTime(0.001, now);
    bassEnv.gain.linearRampToValueAtTime(beatStep % 2 === 0 ? 0.24 : 0.17, now + 0.015);
    bassEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    bassOsc.connect(bassFilter);
    bassFilter.connect(bassEnv);
    bassEnv.connect(this.menuTrackGain);
    bassOsc.start(now);
    bassOsc.stop(now + 0.25);

    // 3. Shimmering neon arpeggio pluck
    const arpFreq = arpPatterns[barIdx][beatStep];
    const arpOsc = this.ctx.createOscillator();
    const arpFilter = this.ctx.createBiquadFilter();
    const arpEnv = this.ctx.createGain();
    arpOsc.type = 'triangle';
    arpOsc.frequency.setValueAtTime(arpFreq, now);
    arpFilter.type = 'lowpass';
    arpFilter.frequency.setValueAtTime(2200, now);
    arpFilter.frequency.exponentialRampToValueAtTime(680, now + 0.2);

    arpEnv.gain.setValueAtTime(0.001, now);
    arpEnv.gain.linearRampToValueAtTime(beatStep % 2 === 0 ? 0.11 : 0.08, now + 0.01);
    arpEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    arpOsc.connect(arpFilter);
    arpFilter.connect(arpEnv);
    arpEnv.connect(this.menuTrackGain);
    arpOsc.start(now);
    arpOsc.stop(now + 0.23);

    // 4. Tight punchy electronic kick on quarter beats (steps 0, 2, 4, 6)
    if (beatStep % 2 === 0) {
      const kickOsc = this.ctx.createOscillator();
      const kickEnv = this.ctx.createGain();
      kickOsc.type = 'sine';
      kickOsc.frequency.setValueAtTime(106, now);
      kickOsc.frequency.exponentialRampToValueAtTime(38, now + 0.1);
      kickEnv.gain.setValueAtTime(0.25, now);
      kickEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      kickOsc.connect(kickEnv);
      kickEnv.connect(this.menuTrackGain);
      kickOsc.start(now);
      kickOsc.stop(now + 0.13);
    }

    // 5. Crisp offbeat hi-hat & gated synthwave snare clap on beats 2 & 4
    if (this.noiseBuffer && (beatStep % 2 === 1 || beatStep === 2 || beatStep === 6)) {
      const isSnare = beatStep === 2 || beatStep === 6;
      const noiseSrc = this.ctx.createBufferSource();
      noiseSrc.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = isSnare ? 'bandpass' : 'highpass';
      filt.frequency.setValueAtTime(isSnare ? 1450 : 6200, now);
      filt.Q.value = isSnare ? 1.2 : 0.9;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(isSnare ? 0.085 : 0.042, now + 0.006);
      env.gain.exponentialRampToValueAtTime(0.001, now + (isSnare ? 0.13 : 0.045));

      noiseSrc.connect(filt);
      filt.connect(env);
      env.connect(this.menuTrackGain);
      noiseSrc.start(now, Math.random() * 0.8, isSnare ? 0.14 : 0.055);
    }

    this.musicStep += 1;
  }

  private triggerRaceMusicStep(): void {
    if (
      !this.ctx ||
      !this.raceTrackGain ||
      !this.musicActive ||
      this.musicTrack !== 'race' ||
      this.muted ||
      this.musicVolume <= 0.01 ||
      this.ctx.state !== 'running'
    ) {
      return;
    }

    const bassNotes = [55, 55, 65.41, 65.41, 73.42, 73.42, 65.41, 49.0]; // A1, C2, D2, C2, G1
    const leadNotes = [
      220, 261.63, 329.63, 392.0, 329.63, 261.63, 293.66, 329.63,
      220, 261.63, 329.63, 440.0, 392.0, 329.63, 293.66, 261.63,
    ];

    const now = this.ctx.currentTime;
    const step = this.musicStep % 16;
    const barIdx = Math.floor(step / 2) % bassNotes.length;

    // Driving synthwave sub-bass pulse
    const bassOsc = this.ctx.createOscillator();
    const bassFilter = this.ctx.createBiquadFilter();
    const bassEnv = this.ctx.createGain();
    bassOsc.type = 'sawtooth';
    bassOsc.frequency.setValueAtTime(bassNotes[barIdx], now);
    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(360, now);
    bassFilter.frequency.exponentialRampToValueAtTime(140, now + 0.18);

    bassEnv.gain.setValueAtTime(0.001, now);
    bassEnv.gain.linearRampToValueAtTime(0.26, now + 0.015);
    bassEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    bassOsc.connect(bassFilter);
    bassFilter.connect(bassEnv);
    bassEnv.connect(this.raceTrackGain);
    bassOsc.start(now);
    bassOsc.stop(now + 0.21);

    // Clean electronic lead pulse on accented steps
    if (step % 2 === 0 || step % 4 === 3) {
      const leadOsc = this.ctx.createOscillator();
      const leadEnv = this.ctx.createGain();
      leadOsc.type = 'triangle';
      leadOsc.frequency.setValueAtTime(leadNotes[step], now);
      leadEnv.gain.setValueAtTime(0.001, now);
      leadEnv.gain.linearRampToValueAtTime(0.12, now + 0.012);
      leadEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      leadOsc.connect(leadEnv);
      leadEnv.connect(this.raceTrackGain);
      leadOsc.start(now);
      leadOsc.stop(now + 0.18);
    }

    // Kick drum thump on quarter beats (steps 0, 2, 4, 6, ...)
    if (step % 2 === 0) {
      const kickOsc = this.ctx.createOscillator();
      const kickEnv = this.ctx.createGain();
      kickOsc.type = 'sine';
      kickOsc.frequency.setValueAtTime(118, now);
      kickOsc.frequency.exponentialRampToValueAtTime(38, now + 0.09);
      kickEnv.gain.setValueAtTime(0.32, now);
      kickEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      kickOsc.connect(kickEnv);
      kickEnv.connect(this.raceTrackGain);
      kickOsc.start(now);
      kickOsc.stop(now + 0.12);
    }

    // Dynamic pursuit tension pulse during active Police Chase
    if (this.pursuitIntensity > 0 && step % 2 === 1) {
      const tensionOsc = this.ctx.createOscillator();
      const tensionEnv = this.ctx.createGain();
      tensionOsc.type = 'square';
      tensionOsc.frequency.setValueAtTime(step % 4 === 3 ? 660 : 440, now);
      tensionEnv.gain.setValueAtTime(0.001, now);
      tensionEnv.gain.linearRampToValueAtTime(
        0.055 * this.pursuitIntensity,
        now + 0.008,
      );
      tensionEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      tensionOsc.connect(tensionEnv);
      tensionEnv.connect(this.raceTrackGain);
      tensionOsc.start(now);
      tensionOsc.stop(now + 0.085);
    }

    this.musicStep += 1;
  }

  private startMusicLoop(): void {
    if (this.musicTimerId !== null) return;
    const track = this.musicTrack;
    this.activeLoopTrack = track;

    if (track === 'menu') {
      // 112 BPM atmospheric synthwave menu groove (~268ms per 8th note)
      const stepMs = Math.round((60 / 112 / 2) * 1000);
      this.triggerMenuMusicStep();
      this.musicTimerId = window.setInterval(() => {
        this.triggerMenuMusicStep();
      }, stepMs);
    } else {
      // 132 BPM high-energy synthwave racing groove (~227ms per 8th note)
      const stepMs = Math.round((60 / 132 / 2) * 1000);
      this.triggerRaceMusicStep();
      this.musicTimerId = window.setInterval(() => {
        this.triggerRaceMusicStep();
      }, stepMs);
    }
  }

  private stopMusicLoop(): void {
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
    this.activeLoopTrack = null;
  }

  public updateTelemetry(
    rpm: number,
    redlineRpm: number,
    throttle: number,
    speedKmh: number,
    nitrousActive: boolean,
    brakeIntensity = 0,
    isWet = false,
    flightDeploy01 = 0,
    altitudeM = 0,
  ): void {
    if (!this.initialized || !this.ctx || !this.engineActive) return;
    if (
      !this.oscPrimary ||
      !this.oscHarmonic ||
      !this.oscSub ||
      !this.oscWhine ||
      !this.engineFilter ||
      !this.whineGain ||
      !this.windFilter ||
      !this.windGain ||
      !this.brakeFilter ||
      !this.brakeGain
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    const rpmNorm = Math.max(0.08, Math.min(1.08, rpm / Math.max(4000, redlineRpm)));

    // Distinct acoustic fundamental & harmonic multipliers per engine configuration
    let baseFreq = 58 + rpmNorm * 290;
    let harmonicRatio = 2.0;
    let subRatio = 0.5;
    let whineAmt = 0.0;
    let isFuturisticProfile = false;

    if (this.profile === 'v4') {
      baseFreq = 50 + rpmNorm * 245;
      harmonicRatio = 1.5;
      subRatio = 0.5;
    } else if (this.profile === 'vtwin') {
      baseFreq = 38 + rpmNorm * 185;
      harmonicRatio = 1.33;
      subRatio = 0.5;
    } else if (this.profile === 'triple') {
      baseFreq = 52 + rpmNorm * 265;
      harmonicRatio = 1.75;
      subRatio = 0.5;
    } else if (this.profile === 'supercharged4') {
      baseFreq = 56 + rpmNorm * 278;
      harmonicRatio = 2.02;
      whineAmt = 0.045 + rpmNorm * 0.095;
    } else if (this.profile === 'photon-turbine') {
      baseFreq = 72 + rpmNorm * 310;
      harmonicRatio = 2.5;
      subRatio = 0.5;
      whineAmt = 0.075 + rpmNorm * 0.12 + flightDeploy01 * 0.06;
      isFuturisticProfile = true;
    } else if (this.profile === 'plasma-v8') {
      baseFreq = 64 + rpmNorm * 305;
      harmonicRatio = 1.85;
      subRatio = 0.5;
      whineAmt = 0.085 + rpmNorm * 0.13 + flightDeploy01 * 0.065;
      isFuturisticProfile = true;
    } else if (this.profile === 'quantum-hyperdrive') {
      baseFreq = 82 + rpmNorm * 340;
      harmonicRatio = 3.0;
      subRatio = 0.5;
      whineAmt = 0.095 + rpmNorm * 0.14 + flightDeploy01 * 0.075;
      isFuturisticProfile = true;
    }

    const boostMult = nitrousActive ? 1.07 : 1.0;

    this.oscPrimary.frequency.setTargetAtTime(baseFreq * boostMult, now, 0.028);
    this.oscHarmonic.frequency.setTargetAtTime(
      baseFreq * harmonicRatio * boostMult,
      now,
      0.028,
    );
    this.oscSub.frequency.setTargetAtTime(baseFreq * subRatio, now, 0.032);
    this.oscWhine.frequency.setTargetAtTime(
      760 +
        rpmNorm * 2450 +
        (isFuturisticProfile ? 420 + flightDeploy01 * 560 : 0) +
        (nitrousActive ? 440 : 0),
      now,
      0.03,
    );

    const filterCutoff =
      310 +
      rpmNorm * 1880 +
      throttle * 740 +
      (isFuturisticProfile ? 420 : 0) +
      (nitrousActive ? 650 : 0);
    this.engineFilter.frequency.setTargetAtTime(filterCutoff, now, 0.04);
    this.whineGain.gain.setTargetAtTime(
      whineAmt + (nitrousActive ? 0.055 : 0),
      now,
      0.05,
    );

    // Velocity-driven wind rush above 70 km/h (scaled smoothly for futuristic hyper-speeds)
    const windDivisor = isFuturisticProfile ? 760 : 260;
    const windRatio = Math.max(0, Math.min(1, (speedKmh - 65) / windDivisor));
    this.windFilter.frequency.setTargetAtTime(340 + windRatio * 1450, now, 0.06);
    this.windGain.gain.setTargetAtTime(windRatio * 0.24, now, 0.06);

    // Tire & asphalt surface rolling sound (fades out cleanly when airborne above ground)
    const groundContactWeight = Math.max(0, 1 - altitudeM / 0.22);
    if (this.roadFilter && this.roadGain) {
      const rollRatio = Math.max(0, Math.min(1, (speedKmh - 18) / 240));
      const roadFreq = isWet ? 620 + rollRatio * 1350 : 140 + rollRatio * 290;
      const roadVol = rollRatio * (isWet ? 0.14 : 0.085) * groundContactWeight;
      this.roadFilter.frequency.setTargetAtTime(roadFreq, now, 0.07);
      this.roadGain.gain.setTargetAtTime(roadVol, now, 0.07);
    }

    // Braking disc/tire scrub sound when decelerating above 35 km/h
    const activeBrake =
      brakeIntensity > 0.12 && speedKmh > 35
        ? brakeIntensity * Math.min(1, speedKmh / 160) * (isFuturisticProfile ? 0.85 : 1.0)
        : 0;
    this.brakeFilter.frequency.setTargetAtTime(
      1150 + Math.min(900, speedKmh * 3.2),
      now,
      0.04,
    );
    this.brakeGain.gain.setTargetAtTime(activeBrake * 0.16, now, 0.04);
  }

  public playFlightCue(kind: 'takeoff' | 'stabilise' | 'land'): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = kind === 'stabilise' ? 'sine' : 'triangle';

    if (kind === 'takeoff') {
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.24);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (kind === 'stabilise') {
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(880, now + 0.06);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.18);
    } else {
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.22);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.27);
    }
  }

  public playGearShift(upshift: boolean): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(upshift ? 185 : 240, now);
    osc.frequency.exponentialRampToValueAtTime(upshift ? 68 : 110, now + 0.09);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playNearMiss(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(165, now + 0.24);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playImpact(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.28);

    gain.gain.setValueAtTime(0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playSideStandCue(deployed: boolean): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    if (this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime;
      const clackOsc = this.ctx.createOscillator();
      const clackGain = this.ctx.createGain();
      clackOsc.type = 'triangle';
      clackOsc.frequency.setValueAtTime(deployed ? 440 : 620, now);
      clackOsc.frequency.exponentialRampToValueAtTime(deployed ? 165 : 290, now + 0.085);
      clackGain.gain.setValueAtTime(0.001, now);
      clackGain.gain.linearRampToValueAtTime(0.18, now + 0.008);
      clackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      clackOsc.connect(clackGain);
      clackGain.connect(this.sfxGain);
      clackOsc.start(now);
      clackOsc.stop(now + 0.12);

      // Secondary spring detent snap
      const snapOsc = this.ctx.createOscillator();
      const snapGain = this.ctx.createGain();
      snapOsc.type = 'sine';
      snapOsc.frequency.setValueAtTime(deployed ? 920 : 1240, now + 0.035);
      snapOsc.frequency.exponentialRampToValueAtTime(340, now + 0.095);
      snapGain.gain.setValueAtTime(0.001, now + 0.035);
      snapGain.gain.linearRampToValueAtTime(0.09, now + 0.042);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.105);
      snapOsc.connect(snapGain);
      snapGain.connect(this.sfxGain);
      snapOsc.start(now + 0.035);
      snapOsc.stop(now + 0.115);
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  public playFootstep(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    if (this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime;
      const thudOsc = this.ctx.createOscillator();
      const thudGain = this.ctx.createGain();
      thudOsc.type = 'sine';
      thudOsc.frequency.setValueAtTime(118, now);
      thudOsc.frequency.exponentialRampToValueAtTime(52, now + 0.065);
      thudGain.gain.setValueAtTime(0.001, now);
      thudGain.gain.linearRampToValueAtTime(0.11, now + 0.008);
      thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      thudOsc.connect(thudGain);
      thudGain.connect(this.sfxGain);
      thudOsc.start(now);
      thudOsc.stop(now + 0.08);

      if (this.noiseBuffer) {
        const scuff = this.ctx.createBufferSource();
        scuff.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.value = 680;
        filt.Q.value = 1.4;
        const scuffGain = this.ctx.createGain();
        scuffGain.gain.setValueAtTime(0.001, now);
        scuffGain.gain.linearRampToValueAtTime(0.055, now + 0.006);
        scuffGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        scuff.connect(filt);
        filt.connect(scuffGain);
        scuffGain.connect(this.sfxGain);
        scuff.start(now, 0, 0.06);
      }
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  public playEngineStart(): void {
    this.ensureStarted();
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    if (this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime;
      const isFuturistic =
        this.profile === 'photon-turbine' ||
        this.profile === 'plasma-v8' ||
        this.profile === 'quantum-hyperdrive';

      if (isFuturistic) {
        // Futuristic turbine/hyperdrive core ignition sweep
        const coreOsc = this.ctx.createOscillator();
        const coreGain = this.ctx.createGain();
        coreOsc.type = 'sawtooth';
        coreOsc.frequency.setValueAtTime(140, now);
        coreOsc.frequency.exponentialRampToValueAtTime(640, now + 0.38);
        coreOsc.frequency.exponentialRampToValueAtTime(220, now + 0.68);
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(520, now);
        filt.frequency.exponentialRampToValueAtTime(2400, now + 0.36);
        filt.frequency.exponentialRampToValueAtTime(720, now + 0.68);
        coreGain.gain.setValueAtTime(0.001, now);
        coreGain.gain.linearRampToValueAtTime(0.16, now + 0.14);
        coreGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
        coreOsc.connect(filt);
        filt.connect(coreGain);
        coreGain.connect(this.sfxGain);
        coreOsc.start(now);
        coreOsc.stop(now + 0.72);
      } else {
        // Starter motor crank + superbike ignition rev flare
        const starterOsc = this.ctx.createOscillator();
        const starterGain = this.ctx.createGain();
        starterOsc.type = 'triangle';
        starterOsc.frequency.setValueAtTime(290, now);
        starterOsc.frequency.linearRampToValueAtTime(340, now + 0.24);
        starterGain.gain.setValueAtTime(0.001, now);
        starterGain.gain.linearRampToValueAtTime(0.095, now + 0.04);
        starterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        starterOsc.connect(starterGain);
        starterGain.connect(this.sfxGain);
        starterOsc.start(now);
        starterOsc.stop(now + 0.3);

        // Ignition bark + flare at t = +0.20s
        const barkOsc = this.ctx.createOscillator();
        const barkFilter = this.ctx.createBiquadFilter();
        const barkGain = this.ctx.createGain();
        const baseFreq =
          this.profile === 'vtwin' ? 48 : this.profile === 'v4' ? 58 : 68;
        barkOsc.type = 'sawtooth';
        barkOsc.frequency.setValueAtTime(baseFreq * 0.9, now + 0.2);
        barkOsc.frequency.exponentialRampToValueAtTime(baseFreq * 2.1, now + 0.36);
        barkOsc.frequency.exponentialRampToValueAtTime(baseFreq * 1.1, now + 0.68);
        barkFilter.type = 'lowpass';
        barkFilter.frequency.setValueAtTime(420, now + 0.2);
        barkFilter.frequency.exponentialRampToValueAtTime(1850, now + 0.36);
        barkFilter.frequency.exponentialRampToValueAtTime(520, now + 0.68);
        barkGain.gain.setValueAtTime(0.001, now + 0.2);
        barkGain.gain.linearRampToValueAtTime(0.22, now + 0.29);
        barkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
        barkOsc.connect(barkFilter);
        barkFilter.connect(barkGain);
        barkGain.connect(this.sfxGain);
        barkOsc.start(now + 0.2);
        barkOsc.stop(now + 0.72);
      }
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  public playUiClick(kind: 'select' | 'confirm' | 'back' = 'select'): void {
    this.ensureStarted();
    if (!this.initialized || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = kind === 'confirm' ? 'triangle' : 'sine';
    const startFreq = kind === 'confirm' ? 980 : kind === 'back' ? 540 : 780;
    const endFreq = kind === 'confirm' ? 620 : kind === 'back' ? 320 : 460;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.048);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /**
   * Subtle turbine-spool energy rise for Phase 1 (0.0s–1.2s) of the startup logo intro.
   * Strictly autoplay-safe: never forces or throws if browser AudioContext is locked.
   */
  public playIntroSpool(): void {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.sfxGain ||
      this.muted ||
      this.ctx.state !== 'running'
    ) {
      return;
    }

    try {
      const now = this.ctx.currentTime;

      // Rising turbine whine harmonic
      const turbineOsc = this.ctx.createOscillator();
      const turbineGain = this.ctx.createGain();
      turbineOsc.type = 'sine';
      turbineOsc.frequency.setValueAtTime(190, now);
      turbineOsc.frequency.exponentialRampToValueAtTime(980, now + 1.05);
      turbineGain.gain.setValueAtTime(0.001, now);
      turbineGain.gain.linearRampToValueAtTime(0.055, now + 0.72);
      turbineGain.gain.exponentialRampToValueAtTime(0.001, now + 1.12);
      turbineOsc.connect(turbineGain);
      turbineGain.connect(this.sfxGain);
      turbineOsc.start(now);
      turbineOsc.stop(now + 1.14);

      // Filtered high-speed air whoosh converging into center
      if (this.noiseBuffer) {
        const whoosh = this.ctx.createBufferSource();
        whoosh.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(240, now);
        filt.frequency.exponentialRampToValueAtTime(2400, now + 1.02);
        filt.Q.value = 1.9;

        const whooshGain = this.ctx.createGain();
        whooshGain.gain.setValueAtTime(0.001, now);
        whooshGain.gain.linearRampToValueAtTime(0.11, now + 0.85);
        whooshGain.gain.exponentialRampToValueAtTime(0.001, now + 1.14);

        whoosh.connect(filt);
        filt.connect(whooshGain);
        whooshGain.connect(this.sfxGain);
        whoosh.start(now, 0, 1.16);
      }
    } catch {
      // Silently ignore any WebAudio scheduling error
    }
  }

  /**
   * Crisp cinematic bass-drop + metallic turbine-spool whoosh synced with the 1.2s logo reveal.
   * Routed cleanly through existing sfxGain -> masterGain -> masterLimiter bus.
   */
  public playIntroImpact(): void {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.sfxGain ||
      this.muted ||
      this.ctx.state !== 'running'
    ) {
      return;
    }

    try {
      const now = this.ctx.currentTime;

      // 1. Deep cinematic sub-bass drop (116 Hz -> 34 Hz)
      const subOsc = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(116, now);
      subOsc.frequency.exponentialRampToValueAtTime(34, now + 0.62);
      subGain.gain.setValueAtTime(0.001, now);
      subGain.gain.linearRampToValueAtTime(0.38, now + 0.014);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.88);
      subOsc.connect(subGain);
      subGain.connect(this.sfxGain);
      subOsc.start(now);
      subOsc.stop(now + 0.92);

      // 2. Warm analog punch transient (lowpass sawtooth body)
      const punchOsc = this.ctx.createOscillator();
      const punchFilter = this.ctx.createBiquadFilter();
      const punchGain = this.ctx.createGain();
      punchOsc.type = 'sawtooth';
      punchOsc.frequency.setValueAtTime(92, now);
      punchOsc.frequency.exponentialRampToValueAtTime(44, now + 0.24);
      punchFilter.type = 'lowpass';
      punchFilter.frequency.setValueAtTime(640, now);
      punchFilter.frequency.exponentialRampToValueAtTime(120, now + 0.3);
      punchGain.gain.setValueAtTime(0.001, now);
      punchGain.gain.linearRampToValueAtTime(0.18, now + 0.01);
      punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      punchOsc.connect(punchFilter);
      punchFilter.connect(punchGain);
      punchGain.connect(this.sfxGain);
      punchOsc.start(now);
      punchOsc.stop(now + 0.36);

      // 3. Crisp filtered turbine shimmer tail
      if (this.noiseBuffer) {
        const shimmer = this.ctx.createBufferSource();
        shimmer.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(3200, now);
        filt.frequency.exponentialRampToValueAtTime(680, now + 0.65);
        filt.Q.value = 1.6;
        const shimmerGain = this.ctx.createGain();
        shimmerGain.gain.setValueAtTime(0.001, now);
        shimmerGain.gain.linearRampToValueAtTime(0.12, now + 0.018);
        shimmerGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
        shimmer.connect(filt);
        filt.connect(shimmerGain);
        shimmerGain.connect(this.sfxGain);
        shimmer.start(now, 0.25, 0.75);
      }

      // 4. Precision metallic chord halo (D5 + A5)
      [587.33, 880.0].forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + 0.02);
        gain.gain.setValueAtTime(0.001, now + 0.02);
        gain.gain.linearRampToValueAtTime(idx === 0 ? 0.065 : 0.042, now + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
        osc.connect(gain);
        gain.connect(this.sfxGain!);
        osc.start(now + 0.02);
        osc.stop(now + 0.98);
      });
    } catch {
      // Silently ignore any WebAudio scheduling error
    }
  }

  public dispose(): void {
    this.disarmAutoplayUnlock();
    this.stopMusicLoop();
    try {
      this.oscPrimary?.stop();
      this.oscHarmonic?.stop();
      this.oscSub?.stop();
      this.oscWhine?.stop();
      this.windSource?.stop();
      this.brakeSource?.stop();
      this.roadSource?.stop();
      this.hornOscA?.stop();
      this.hornOscB?.stop();
      this.hornOscC?.stop();
      this.sirenOscPrimary?.stop();
      this.sirenOscSecondary?.stop();
      this.sirenLfo?.stop();
      this.masterLimiter?.disconnect();
      void this.ctx?.close();
    } catch {
      // Ignore already-stopped nodes
    }
    this.initialized = false;
    this.hornActive = false;
    this.sirenActive = false;
    this.pursuitIntensity = 0;
    this.noiseBuffer = null;
    this.ctx = null;
  }
}
