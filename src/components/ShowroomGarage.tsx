import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Lock,
  Play,
} from 'lucide-react';
import {
  CUSTOM_BODY_COLORS,
  CUSTOM_EXHAUST_FINISHES,
  CUSTOM_HEADLIGHT_COLORS,
  CUSTOM_RIM_STYLES,
  CUSTOM_SUIT_COLORS,
  CUSTOM_VISUAL_FX,
  CUSTOM_WHEEL_COLORS,
  DEFAULT_BIKE_CUSTOMIZATION,
} from '../data/careerDatabase';
import {
  DEFAULT_UPGRADES,
  MOTORCYCLE_DATABASE,
  UPGRADE_CATEGORY_META,
  UPGRADE_COSTS,
  getEffectivePerformance,
  getMotorcycleById,
} from '../data/motorcycleDatabase';
import type {
  BikeClass,
  BikeCustomization,
  BikeUpgradeLevels,
  ProgressionSaveData,
  ShowroomCameraAngle,
} from '../types/game';

interface ShowroomGarageProps {
  saveData: ProgressionSaveData;
  inspectedBikeId: string;
  initialTab?: DockTab;
  onInspectBike: (bikeId: string) => void;
  onSelectOrPurchaseBike: (bikeId: string) => { ok: boolean; reason?: string };
  onSelectLivery: (bikeId: string, liveryId: string) => void;
  onUpdateCustomization: (
    bikeId: string,
    partial: Partial<BikeCustomization>,
  ) => void;
  onPurchaseUpgrade: (
    bikeId: string,
    category: keyof BikeUpgradeLevels,
  ) => { ok: boolean; reason?: string };
  onSelectCameraAngle?: (angle: ShowroomCameraAngle) => void;
  onLaunchRide: (bikeId: string) => void;
  onBackToMenu: () => void;
}

type DockTab = 'catalog' | 'liveries' | 'customize' | 'upgrades';
type ClassFilter = 'All' | BikeClass;

const CLASS_FILTERS: ClassFilter[] = [
  'All',
  'Supersport',
  'Streetfighter',
  'Superbike',
  'Hyperbike',
  'Premium Flying',
];

const CAMERA_PRESETS: { id: ShowroomCameraAngle; label: string }[] = [
  { id: 'hero', label: '3/4 Hero' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'rear', label: 'Rear' },
  { id: 'cockpit', label: 'Cockpit' },
];

function formatCatalogPrice(credits: number): string {
  if (credits >= 1_000_000) {
    const millions = credits / 1_000_000;
    const text = Number.isInteger(millions)
      ? millions.toString()
      : millions.toFixed(1).replace(/\.0$/, '');
    return `${text}M CR`;
  }
  if (credits >= 1000) {
    return `${Math.round(credits / 1000)}k CR`;
  }
  return `${credits.toLocaleString()} CR`;
}

export const ShowroomGarage: React.FC<ShowroomGarageProps> = ({
  saveData,
  inspectedBikeId,
  initialTab = 'catalog',
  onInspectBike,
  onSelectOrPurchaseBike,
  onSelectLivery,
  onUpdateCustomization,
  onPurchaseUpgrade,
  onSelectCameraAngle,
  onLaunchRide,
  onBackToMenu,
}) => {
  const [activeTab, setActiveTab] = useState<DockTab>(initialTab);
  const [classFilter, setClassFilter] = useState<ClassFilter>('All');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [activeCameraAngle, setActiveCameraAngle] =
    useState<ShowroomCameraAngle>('hero');
  const [previewUpgradeKey, setPreviewUpgradeKey] =
    useState<keyof BikeUpgradeLevels | null>('engine');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
    setDockCollapsed(false);
  }, [initialTab]);

  useEffect(() => {
    setPurchaseModalOpen(false);
  }, [inspectedBikeId]);

  const bike = getMotorcycleById(inspectedBikeId);
  const equippedBike = getMotorcycleById(saveData.selectedBikeId);
  const bikeIndex = MOTORCYCLE_DATABASE.findIndex((b) => b.id === bike.id);
  const isUnlocked = saveData.unlockedBikeIds.includes(bike.id);
  const isEquipped = saveData.selectedBikeId === bike.id;
  const upgrades = saveData.upgrades[bike.id] ?? DEFAULT_UPGRADES;
  const custom: BikeCustomization = {
    ...DEFAULT_BIKE_CUSTOMIZATION,
    ...(saveData.customizations[bike.id] ?? {}),
  };
  const stockPerf = getEffectivePerformance(bike, DEFAULT_UPGRADES);
  const perf = getEffectivePerformance(bike, upgrades);
  const previewPerf = useMemo(() => {
    if (!previewUpgradeKey) return null;
    const currLevel = upgrades[previewUpgradeKey];
    if (currLevel >= UPGRADE_COSTS.length) return null;
    return getEffectivePerformance(bike, {
      ...upgrades,
      [previewUpgradeKey]: currLevel + 1,
    });
  }, [bike, upgrades, previewUpgradeKey]);
  const selectedLiveryId =
    saveData.selectedLiveries[bike.id] ?? bike.liveries[0].id;
  const unitFactor = saveData.settings.units === 'mph' ? 0.621371 : 1;
  const unitLabel = saveData.settings.units === 'mph' ? 'mph' : 'km/h';

  const filteredBikes = useMemo(() => {
    if (classFilter === 'All') return MOTORCYCLE_DATABASE;
    return MOTORCYCLE_DATABASE.filter((b) => b.bikeClass === classFilter);
  }, [classFilter]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (purchaseModalOpen) {
          setPurchaseModalOpen(false);
          return;
        }
        onBackToMenu();
        return;
      }
      if (e.code === 'KeyH' && !purchaseModalOpen) {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBackToMenu, purchaseModalOpen]);

  const showTempMessage = (msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => {
      setFeedbackMsg((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const stepBike = (delta: number) => {
    const nextIdx =
      (bikeIndex + delta + MOTORCYCLE_DATABASE.length) %
      MOTORCYCLE_DATABASE.length;
    onInspectBike(MOTORCYCLE_DATABASE[nextIdx].id);
  };

  const handlePrimaryBikeAction = () => {
    if (isUnlocked) {
      if (!isEquipped) {
        onSelectOrPurchaseBike(bike.id);
      }
      onLaunchRide(bike.id);
      return;
    }
    setPurchaseModalOpen(true);
  };

  const handleConfirmPurchase = () => {
    if (isUnlocked) {
      setPurchaseModalOpen(false);
      return;
    }
    const res = onSelectOrPurchaseBike(bike.id);
    if (!res.ok) {
      if (res.reason) {
        showTempMessage(res.reason);
      }
      return;
    }
    setPurchaseModalOpen(false);
    showTempMessage(`Purchased and equipped ${bike.model}`);
  };

  const handleUpgrade = (category: keyof BikeUpgradeLevels) => {
    const res = onPurchaseUpgrade(bike.id, category);
    if (!res.ok && res.reason) {
      showTempMessage(res.reason);
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex h-dvh w-dvw flex-col justify-between overflow-hidden">
      {/* Top Minimal Bar — keeps central 3D showroom motorcycle completely open */}
      <header className="pointer-events-auto flex items-start justify-between gap-3 px-3 py-2.5 sm:px-5 sm:py-3 md:px-10 md:py-4">
        <div className="flex items-start gap-2.5 sm:gap-4 min-w-0">
          <button
            type="button"
            onClick={onBackToMenu}
            className="flex h-9 sm:h-10 items-center gap-1.5 rounded-md border border-white/12 bg-[#0B0E16]/92 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Menu</span>
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] sm:text-xs text-slate-400">
              {bike.isFlyingBike && (
                <span className="rounded border border-[#38BDF8]/50 bg-[#0B233C]/90 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-[#7DD3FC] uppercase">
                  Premium Flying
                </span>
              )}
              <span className="truncate">
                {bike.manufacturer} · {bike.bikeClass} · {bikeIndex + 1} /{' '}
                {MOTORCYCLE_DATABASE.length}
              </span>
              {!isUnlocked && (
                <span className="text-[#F59E0B] truncate">
                  · Active: {equippedBike.model}
                </span>
              )}
            </div>
            <h1 className="font-display text-lg sm:text-2xl font-bold tracking-tight text-white truncate">
              {bike.model}
            </h1>
            <p className="mt-0.5 hidden md:block text-xs text-slate-400">
              {bike.isFlyingBike
                ? `${bike.flightSpecs?.propulsionLabel ?? 'Vector Flight Thrusters'} · ${bike.gearRatios.length}-Speed · ${bike.brakingCategory ?? 'Ultra Disc Brakes'}`
                : 'Drag to orbit 360° · Scroll to zoom · Press H to toggle controls'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-1">
            <button
              type="button"
              onClick={() => stepBike(-1)}
              aria-label="Previous motorcycle"
              className="flex h-10 w-9 items-center justify-center rounded-md border border-white/12 bg-[#0B0E16]/92 text-slate-300 hover:border-white/25 hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => stepBike(1)}
              aria-label="Next motorcycle"
              className="flex h-10 w-9 items-center justify-center rounded-md border border-white/12 bg-[#0B0E16]/92 text-slate-300 hover:border-white/25 hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="text-right">
            <p className="text-xs text-slate-400">Credits</p>
            <p className="font-mono-tabular text-base font-semibold text-white">
              {saveData.credits.toLocaleString()} CR
            </p>
          </div>

          <button
            type="button"
            onClick={handlePrimaryBikeAction}
            className="flex h-10 items-center gap-2 rounded-md bg-[#E11D48] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#BE123C] whitespace-nowrap shrink-0"
          >
            {isEquipped || isUnlocked ? (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Ride Now</span>
              </>
            ) : (
              <span>Buy · {bike.priceCredits.toLocaleString()} CR</span>
            )}
          </button>
        </div>
      </header>

      {/* Feedback notification strip */}
      {feedbackMsg && (
        <div className="pointer-events-none mx-auto rounded-md border border-[#F59E0B]/40 bg-[#0D1119]/95 px-4 py-2 text-xs font-medium text-[#FBBF24]">
          {feedbackMsg}
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock */}
      <div className="pointer-events-auto mx-auto mb-3 flex w-full max-w-[1060px] flex-col items-center px-3 md:mb-4 md:px-4">
        {/* Camera Angle Preset Strip + Dock Toggle */}
        <div className="mb-1 flex flex-wrap items-center justify-center gap-1.5">
          {onSelectCameraAngle && (
            <div className="flex items-center gap-1 rounded-t-md border border-b-0 border-white/12 bg-[#0B0E16]/94 px-2 py-1">
              <Camera className="h-3 w-3 text-amber-400 mr-1" />
              {CAMERA_PRESETS.map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => {
                    setActiveCameraAngle(cam.id);
                    onSelectCameraAngle(cam.id);
                  }}
                  className={`rounded px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                    activeCameraAngle === cam.id
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-400 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="flex items-center gap-1.5 rounded-t-md border border-b-0 border-white/12 bg-[#0B0E16]/94 px-3.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:text-white cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>Show Garage Controls</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>Hide Controls</span>
              </>
            )}
          </button>
        </div>

        {!dockCollapsed && (
          <div className="w-full max-h-[44dvh] sm:max-h-[48dvh] overflow-y-auto rounded-lg border border-white/12 bg-[#0B0E16]/95 p-2.5 sm:p-3.5 md:p-4">
            {/* Dock Header: Tabs + Key Telemetry Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div
                role="tablist"
                aria-label="Showroom sections"
                className="flex items-center gap-1 overflow-x-auto rounded-md bg-[#121722] p-1"
              >
                {(
                  [
                    { id: 'catalog', label: `Superbikes (${MOTORCYCLE_DATABASE.length})` },
                    { id: 'liveries', label: 'Liveries' },
                    { id: 'customize', label: 'Customize' },
                    { id: 'upgrades', label: 'Tuning & Specs' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      activeTab === tab.id
                        ? 'bg-[#1F2738] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5 text-xs text-slate-300 font-mono-tabular">
                <span className="hidden md:inline">{bike.engineConfig}</span>
                <span aria-hidden="true" className="hidden md:inline text-slate-600">
                  ·
                </span>
                <span>{perf.horsepower} HP</span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span>
                  {Math.round(perf.topSpeedKmh * unitFactor)} {unitLabel}
                </span>
                {bike.isFlyingBike && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="font-semibold text-[#38BDF8]">
                      NOS {Math.round(perf.nosTopSpeedKmh * unitFactor)} {unitLabel}
                    </span>
                    <span aria-hidden="true" className="hidden sm:inline text-slate-600">
                      ·
                    </span>
                    <span className="hidden sm:inline text-amber-300">
                      1s: {Math.round(bike.accelerationProfile.pickupSpeed1sKmh * unitFactor)} {unitLabel}
                    </span>
                  </>
                )}
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span>{bike.gearRatios.length}G</span>
                <span aria-hidden="true" className="hidden sm:inline text-slate-600">
                  ·
                </span>
                <span className="hidden sm:inline">{bike.wetWeightKg} kg</span>
              </div>
            </div>

            {/* Tab 1: Motorcycle Catalog */}
            {activeTab === 'catalog' && (
              <div className="mt-3">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 overflow-x-auto">
                    {CLASS_FILTERS.map((cls) => (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => setClassFilter(cls)}
                        className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          classFilter === cls
                            ? cls === 'Premium Flying'
                              ? 'bg-[#0284C7] text-white'
                              : 'bg-[#1F2738] text-white'
                            : cls === 'Premium Flying'
                              ? 'text-[#7DD3FC] hover:bg-[#0B233C] hover:text-white'
                              : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {cls}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Showing {filteredBikes.length} custom 3D motorcycles
                  </p>
                </div>

                <div className="flex gap-2.5 overflow-x-auto pb-1.5">
                  {filteredBikes.map((item) => {
                    const selected = item.id === bike.id;
                    const owned = saveData.unlockedBikeIds.includes(item.id);
                    const equipped = saveData.selectedBikeId === item.id;
                    const topDisp = Math.round(item.topSpeedKmh * unitFactor);
                    const nosDisp = item.nosTopSpeedKmh
                      ? Math.round(item.nosTopSpeedKmh * unitFactor)
                      : null;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onInspectBike(item.id)}
                        className={`flex w-[166px] shrink-0 flex-col justify-between rounded-md border p-2.5 text-left transition-colors ${
                          selected
                            ? 'border-[#E11D48] bg-[#161B28]'
                            : item.isFlyingBike
                              ? 'border-[#38BDF8]/40 bg-[#0D1628] hover:border-[#38BDF8]/80'
                              : 'border-white/8 bg-[#10141F] hover:border-white/22'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1 text-[10px] text-slate-400">
                            <span
                              className={`truncate ${
                                item.isFlyingBike
                                  ? 'font-semibold text-[#7DD3FC]'
                                  : ''
                              }`}
                            >
                              {item.isFlyingBike ? 'FLYING · 8G' : item.bikeClass}
                            </span>
                            {!owned && <Lock className="h-3 w-3 shrink-0" />}
                          </div>
                          <p className="font-display mt-1 text-xs font-semibold text-white truncate">
                            {item.model}
                          </p>
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-1 text-[11px] font-mono-tabular">
                          <span className="text-slate-300 truncate">
                            {nosDisp
                              ? `${topDisp}/${nosDisp}`
                              : `${topDisp} ${unitLabel}`}
                          </span>
                          <span
                            className={`shrink-0 ${
                              equipped
                                ? 'text-[#F59E0B] font-medium'
                                : owned
                                  ? 'text-slate-400'
                                  : 'text-slate-300'
                            }`}
                          >
                            {equipped
                              ? 'Equipped'
                              : owned
                                ? 'Owned'
                                : formatCatalogPrice(item.priceCredits)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tab 2: Factory Livery Finish Swatches */}
            {activeTab === 'liveries' && (
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  {bike.liveries.map((livery) => {
                    const active =
                      livery.id === selectedLiveryId && custom.bodyColorHex === null;
                    return (
                      <button
                        key={livery.id}
                        type="button"
                        onClick={() => onSelectLivery(bike.id, livery.id)}
                        className={`flex items-center gap-3 rounded-md border px-3.5 py-2.5 transition-colors ${
                          active
                            ? 'border-[#E11D48] bg-[#161B28]'
                            : 'border-white/10 bg-[#10141F] hover:border-white/25'
                        }`}
                      >
                        <span
                          className="h-6 w-6 rounded-sm border border-white/20 shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${livery.primaryHex} 55%, ${livery.secondaryHex} 100%)`,
                          }}
                        />
                        <div className="text-left">
                          <p className="text-xs font-medium text-white whitespace-nowrap">
                            {livery.name}
                          </p>
                          <p className="text-[11px] capitalize text-slate-400">
                            {livery.finish} finish
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <p className="max-w-sm text-xs leading-relaxed text-slate-400">
                  {bike.description}
                </p>
              </div>
            )}

            {/* Tab 3: Expanded Motorcycle & Rider Customization */}
            {activeTab === 'customize' && (
              <div className="mt-3 grid max-h-[210px] grid-cols-1 gap-3.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-4">
                {/* 1. Body Paint Color */}
                <div>
                  <p className="mb-1.5 text-[11px] font-medium text-slate-300">
                    Body Paint
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {CUSTOM_BODY_COLORS.map((c) => {
                      const active = custom.bodyColorHex === c.hex;
                      return (
                        <button
                          key={c.label}
                          type="button"
                          title={c.label}
                          onClick={() =>
                            onUpdateCustomization(bike.id, { bodyColorHex: c.hex })
                          }
                          className={`h-6 w-6 rounded border transition-transform ${
                            active
                              ? 'scale-110 border-white ring-1 ring-[#E11D48]'
                              : 'border-white/20 hover:border-white/60'
                          }`}
                          style={{
                            background: c.hex ?? 'linear-gradient(135deg,#e11d48 50%,#1e293b 50%)',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* 2. Wheel Color & Rim Design */}
                <div>
                  <p className="mb-1.5 text-[11px] font-medium text-slate-300">
                    Wheel Color &amp; Rim Design
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {CUSTOM_WHEEL_COLORS.map((c) => {
                      const active =
                        custom.wheelColorHex.toLowerCase() === c.hex.toLowerCase();
                      return (
                        <button
                          key={c.label}
                          type="button"
                          title={c.label}
                          onClick={() =>
                            onUpdateCustomization(bike.id, { wheelColorHex: c.hex })
                          }
                          className={`h-6 w-6 rounded-full border transition-transform ${
                            active
                              ? 'scale-110 border-white ring-1 ring-[#E11D48]'
                              : 'border-white/25 hover:border-white/60'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      );
                    })}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {CUSTOM_RIM_STYLES.map((rim) => {
                      const active = custom.rimStyle === rim.value;
                      return (
                        <button
                          key={rim.label}
                          type="button"
                          onClick={() =>
                            onUpdateCustomization(bike.id, { rimStyle: rim.value })
                          }
                          className={`rounded px-2 py-1 text-[10px] font-medium transition-colors ${
                            active
                              ? 'bg-[#E11D48] text-white'
                              : 'bg-[#141A26] text-slate-300 hover:bg-[#1E2738]'
                          }`}
                        >
                          {rim.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Headlights & Exhaust Finish */}
                <div>
                  <p className="mb-1.5 text-[11px] font-medium text-slate-300">
                    Headlight LED Tint
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {CUSTOM_HEADLIGHT_COLORS.map((hl) => {
                      const active =
                        custom.headlightColorHex.toLowerCase() === hl.hex.toLowerCase();
                      return (
                        <button
                          key={hl.label}
                          type="button"
                          title={hl.label}
                          onClick={() =>
                            onUpdateCustomization(bike.id, {
                              headlightColorHex: hl.hex,
                            })
                          }
                          className={`h-6 w-6 rounded border transition-transform ${
                            active
                              ? 'scale-110 border-white ring-1 ring-[#E11D48]'
                              : 'border-white/25 hover:border-white/60'
                          }`}
                          style={{ backgroundColor: hl.hex }}
                        />
                      );
                    })}
                  </div>

                  <p className="mt-2.5 mb-1 text-[11px] font-medium text-slate-300">
                    Exhaust Finish
                  </p>
                  <div className="grid grid-cols-2 gap-1">
                    {CUSTOM_EXHAUST_FINISHES.map((ex) => {
                      const active = custom.exhaustFinish === ex.value;
                      return (
                        <button
                          key={ex.value}
                          type="button"
                          onClick={() =>
                            onUpdateCustomization(bike.id, {
                              exhaustFinish: ex.value,
                            })
                          }
                          className={`rounded px-2 py-1 text-[10px] font-medium transition-colors truncate ${
                            active
                              ? 'bg-[#E11D48] text-white'
                              : 'bg-[#141A26] text-slate-300 hover:bg-[#1E2738]'
                          }`}
                        >
                          {ex.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Rider Suit Color & Visual FX */}
                <div>
                  <p className="mb-1.5 text-[11px] font-medium text-slate-300">
                    Rider Racing Suit
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {CUSTOM_SUIT_COLORS.map((s) => {
                      const active = custom.riderSuitColorHex === s.hex;
                      return (
                        <button
                          key={s.label}
                          type="button"
                          title={s.label}
                          onClick={() =>
                            onUpdateCustomization(bike.id, {
                              riderSuitColorHex: s.hex,
                            })
                          }
                          className={`h-6 w-6 rounded border transition-transform ${
                            active
                              ? 'scale-110 border-white ring-1 ring-[#E11D48]'
                              : 'border-white/20 hover:border-white/60'
                          }`}
                          style={{
                            background:
                              s.hex ??
                              'linear-gradient(135deg,#f59e0b 50%,#1e293b 50%)',
                          }}
                        />
                      );
                    })}
                  </div>

                  <p className="mt-2.5 mb-1 text-[11px] font-medium text-slate-300">
                    Visual Effects
                  </p>
                  <div className="grid grid-cols-2 gap-1">
                    {CUSTOM_VISUAL_FX.map((fx) => {
                      const active = custom.visualFx === fx.value;
                      return (
                        <button
                          key={fx.value}
                          type="button"
                          title={fx.detail}
                          onClick={() =>
                            onUpdateCustomization(bike.id, { visualFx: fx.value })
                          }
                          className={`rounded px-2 py-1 text-[10px] font-medium transition-colors truncate ${
                            active
                              ? 'bg-[#E11D48] text-white'
                              : 'bg-[#141A26] text-slate-300 hover:bg-[#1E2738]'
                          }`}
                        >
                          {fx.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Tab 4: 8-Category Performance Tuning with Original vs Upgraded Comparison */}
            {activeTab === 'upgrades' && (
              <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Original vs Current vs Next-Stage Stat Comparison */}
                <div className="space-y-2 rounded-md border border-white/10 bg-[#0E1320] p-3 lg:col-span-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                      Original vs Upgraded
                    </span>
                    <span className="font-mono text-[10px] text-sky-300">
                      {previewPerf ? 'Next Stage Preview' : 'Current Build'}
                    </span>
                  </div>

                  {/* Numeric Key Specs Delta */}
                  <div className="grid grid-cols-3 gap-2 text-center font-mono">
                    <div className="rounded bg-[#090D16] px-2 py-1.5">
                      <div className="text-[9px] uppercase text-slate-400">Power</div>
                      <div className="text-xs font-bold text-white">
                        {perf.horsepower} HP
                      </div>
                      {previewPerf && previewPerf.horsepower > perf.horsepower ? (
                        <div className="text-[10px] font-bold text-emerald-400">
                          → {previewPerf.horsepower}
                        </div>
                      ) : perf.horsepower > stockPerf.horsepower ? (
                        <div className="text-[10px] text-amber-400">
                          +{perf.horsepower - stockPerf.horsepower} stock
                        </div>
                      ) : null}
                    </div>
                    <div className="rounded bg-[#090D16] px-2 py-1.5">
                      <div className="text-[9px] uppercase text-slate-400">
                        {bike.isFlyingBike ? 'Max / NOS' : 'Top Speed'}
                      </div>
                      <div className="text-xs font-bold text-white">
                        {Math.round(perf.topSpeedKmh * unitFactor)} {unitLabel}
                      </div>
                      {bike.isFlyingBike ? (
                        <div className="text-[10px] font-bold text-[#38BDF8]">
                          NOS {Math.round(perf.nosTopSpeedKmh * unitFactor)}
                        </div>
                      ) : previewPerf && previewPerf.topSpeedKmh > perf.topSpeedKmh ? (
                        <div className="text-[10px] font-bold text-emerald-400">
                          → {Math.round(previewPerf.topSpeedKmh * unitFactor)}
                        </div>
                      ) : perf.topSpeedKmh > stockPerf.topSpeedKmh ? (
                        <div className="text-[10px] text-amber-400">
                          +{Math.round((perf.topSpeedKmh - stockPerf.topSpeedKmh) * unitFactor)}
                        </div>
                      ) : null}
                    </div>
                    <div className="rounded bg-[#090D16] px-2 py-1.5">
                      <div className="text-[9px] uppercase text-slate-400">
                        1s Pickup
                      </div>
                      <div className="text-xs font-bold text-white">
                        {Math.round(bike.accelerationProfile.pickupSpeed1sKmh * unitFactor)}{' '}
                        {unitLabel}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {bike.gearRatios.length}-Gear
                      </div>
                    </div>
                  </div>

                  {bike.isFlyingBike && (
                    <div className="rounded border border-[#38BDF8]/30 bg-[#0A1829] px-2.5 py-1.5 text-[10px] text-slate-200">
                      <div className="flex items-center justify-between gap-2 font-semibold text-[#7DD3FC]">
                        <span>{bike.flightSpecs?.propulsionLabel}</span>
                        <span>
                          {bike.flightSpecs?.minCruiseAltitudeM}–{bike.flightSpecs?.maxAltitudeM}m
                        </span>
                      </div>
                      <div className="mt-0.5 text-[9.5px] text-slate-400">
                        Brakes: {bike.brakingCategory}
                      </div>
                    </div>
                  )}

                  {/* Comparative Stat Bars (Stock / Current / Next Stage Preview) */}
                  <div className="space-y-1.5 pt-1">
                    {[
                      {
                        label: 'Top Speed',
                        stock: stockPerf.topSpeedRating,
                        curr: perf.topSpeedRating,
                        next: previewPerf?.topSpeedRating ?? perf.topSpeedRating,
                      },
                      {
                        label: 'Acceleration',
                        stock: stockPerf.accelerationRating,
                        curr: perf.accelerationRating,
                        next: previewPerf?.accelerationRating ?? perf.accelerationRating,
                      },
                      {
                        label: 'Braking',
                        stock: stockPerf.brakingRating,
                        curr: perf.brakingRating,
                        next: previewPerf?.brakingRating ?? perf.brakingRating,
                      },
                      {
                        label: 'Handling',
                        stock: stockPerf.handlingRating,
                        curr: perf.handlingRating,
                        next: previewPerf?.handlingRating ?? perf.handlingRating,
                      },
                      {
                        label: 'Traction',
                        stock: stockPerf.tractionRating,
                        curr: perf.tractionRating,
                        next: previewPerf?.tractionRating ?? perf.tractionRating,
                      },
                      {
                        label: 'Suspension',
                        stock: stockPerf.suspensionRating,
                        curr: perf.suspensionRating,
                        next: previewPerf?.suspensionRating ?? perf.suspensionRating,
                      },
                    ].map((stat) => {
                      const deltaNext = stat.next - stat.curr;
                      return (
                        <div key={stat.label}>
                          <div className="mb-0.5 flex justify-between text-[11px]">
                            <span className="text-slate-300">{stat.label}</span>
                            <span className="font-mono-tabular text-white">
                              {stat.curr}
                              {deltaNext > 0 && (
                                <span className="ml-1 text-emerald-400 font-bold">
                                  +{deltaNext}
                                </span>
                              )}
                              <span className="text-slate-500"> / 100</span>
                            </span>
                          </div>
                          <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                            {deltaNext > 0 && (
                              <div
                                className="absolute inset-y-0 left-0 bg-emerald-400/75 transition-all duration-200"
                                style={{ width: `${stat.next}%` }}
                              />
                            )}
                            <div
                              className="absolute inset-y-0 left-0 bg-sky-500 transition-all duration-200"
                              style={{ width: `${stat.curr}%` }}
                            />
                            <div
                              className="absolute inset-y-0 left-0 bg-amber-400/80"
                              style={{ width: `${stat.stock}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* All 8 Upgrade Categories Grid */}
                <div className="grid max-h-[235px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-4 lg:col-span-8">
                  {UPGRADE_CATEGORY_META.map((u) => {
                    const level = upgrades[u.key];
                    const maxed = level >= UPGRADE_COSTS.length;
                    const nextCost = maxed ? 0 : UPGRADE_COSTS[level];
                    const canAfford =
                      isUnlocked && !maxed && saveData.credits >= nextCost;
                    const isPreviewed = previewUpgradeKey === u.key;

                    return (
                      <div
                        key={u.key}
                        onMouseEnter={() => setPreviewUpgradeKey(u.key)}
                        onClick={() => setPreviewUpgradeKey(u.key)}
                        className={`flex flex-col justify-between rounded-md border p-2.5 transition-colors ${
                          isPreviewed
                            ? 'border-amber-400/70 bg-[#151C2C]'
                            : 'border-white/10 bg-[#10141F] hover:border-white/25'
                        }`}
                      >
                        <div>
                          <div className="flex items-baseline justify-between gap-1">
                            <span className="text-xs font-bold text-white">
                              {u.label}
                            </span>
                            <span className="font-mono-tabular text-[10px] text-amber-400">
                              Lv {level}/3
                            </span>
                          </div>
                          <p className="mt-0.5 text-[10px] leading-snug text-slate-400">
                            {u.effect}
                          </p>
                          {/* Stage Pips */}
                          <div className="mt-1.5 flex gap-1">
                            {[1, 2, 3].map((stage) => (
                              <div
                                key={stage}
                                className={`h-1 flex-1 rounded-full ${
                                  level >= stage ? 'bg-amber-400' : 'bg-white/12'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!isUnlocked || maxed}
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewUpgradeKey(u.key);
                            handleUpgrade(u.key);
                          }}
                          className={`mt-2 h-7 w-full rounded text-[11px] font-bold transition-colors ${
                            maxed
                              ? 'bg-emerald-500/15 text-emerald-300 cursor-default'
                              : canAfford
                                ? 'bg-sky-600 text-white hover:bg-amber-500 hover:text-slate-950 cursor-pointer'
                                : 'bg-white/5 text-slate-400 hover:bg-white/10'
                          }`}
                        >
                          {maxed
                            ? 'MAXED'
                            : !isUnlocked
                              ? 'Locked'
                              : `${(nextCost / 1000).toFixed(1)}k CR`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Purchase Confirmation & Insufficient Credits Modal */}
      {purchaseModalOpen && !isUnlocked && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="purchase-modal-title"
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4"
          onClick={() => setPurchaseModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-white/15 bg-[#0B101B] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-sky-400 uppercase">
                  {bike.isFlyingBike ? 'Exclusive Premium Flying Superbike' : `${bike.bikeClass} Purchase`}
                </p>
                <h2
                  id="purchase-modal-title"
                  className="font-display mt-0.5 text-xl font-bold text-white"
                >
                  {bike.model}
                </h2>
                <p className="text-xs text-slate-400">
                  {bike.manufacturer} · {bike.gearRatios.length}-Speed · {bike.horsepower} HP
                </p>
              </div>
              <span className="rounded border border-white/12 bg-white/5 px-2 py-1 font-mono-tabular text-xs font-semibold text-slate-200">
                {bike.nosTopSpeedKmh
                  ? `${Math.round(bike.topSpeedKmh * unitFactor)}/${Math.round(bike.nosTopSpeedKmh * unitFactor)} ${unitLabel}`
                  : `${Math.round(bike.topSpeedKmh * unitFactor)} ${unitLabel}`}
              </span>
            </div>

            <div className="mt-4 space-y-2 rounded-lg border border-white/10 bg-[#101626] p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Purchase Price</span>
                <span className="font-mono-tabular text-sm font-bold text-white">
                  {bike.priceCredits.toLocaleString()} CR
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Your Current Credits</span>
                <span
                  className={`font-mono-tabular text-sm font-semibold ${
                    saveData.credits >= bike.priceCredits
                      ? 'text-emerald-400'
                      : 'text-amber-300'
                  }`}
                >
                  {saveData.credits.toLocaleString()} CR
                </span>
              </div>
              <div className="border-t border-white/10 pt-2 flex items-center justify-between">
                {saveData.credits >= bike.priceCredits ? (
                  <>
                    <span className="text-slate-300">Balance After Purchase</span>
                    <span className="font-mono-tabular text-sm font-bold text-emerald-400">
                      {(saveData.credits - bike.priceCredits).toLocaleString()} CR
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-medium text-rose-300">Remaining Credits Needed</span>
                    <span className="font-mono-tabular text-sm font-bold text-rose-400">
                      {(bike.priceCredits - saveData.credits).toLocaleString()} CR
                    </span>
                  </>
                )}
              </div>
            </div>

            {saveData.credits < bike.priceCredits ? (
              <div className="mt-3 rounded-lg border border-rose-500/35 bg-rose-950/35 px-3.5 py-2.5 text-xs text-rose-200">
                <p className="font-semibold text-rose-300">Insufficient Credits</p>
                <p className="mt-0.5 leading-relaxed">
                  You currently have{' '}
                  <span className="font-mono-tabular font-semibold text-white">
                    {saveData.credits.toLocaleString()} CR
                  </span>
                  . Earn{' '}
                  <span className="font-mono-tabular font-semibold text-rose-300">
                    {(bike.priceCredits - saveData.credits).toLocaleString()} more CR
                  </span>{' '}
                  in races, missions, and challenges to unlock {bike.model}.
                </p>
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-300">
                Confirm purchasing <span className="font-semibold text-white">{bike.model}</span> for{' '}
                <span className="font-mono-tabular font-semibold text-amber-300">
                  {bike.priceCredits.toLocaleString()} CR
                </span>
                ? It will be unlocked permanently and equipped immediately.
              </p>
            )}

            <div className="mt-4 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPurchaseModalOpen(false)}
                className="h-9 rounded-md border border-white/15 bg-white/5 px-4 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10"
              >
                {saveData.credits >= bike.priceCredits ? 'Cancel' : 'Close'}
              </button>
              <button
                type="button"
                disabled={saveData.credits < bike.priceCredits}
                onClick={handleConfirmPurchase}
                className={`h-9 rounded-md px-4 text-xs font-semibold transition-colors ${
                  saveData.credits >= bike.priceCredits
                    ? 'bg-[#E11D48] text-white hover:bg-[#BE123C] cursor-pointer'
                    : 'bg-white/10 text-slate-500 cursor-not-allowed'
                }`}
              >
                Confirm Purchase
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
