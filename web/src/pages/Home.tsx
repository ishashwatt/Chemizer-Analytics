import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  ArrowUpRight,
  FlaskConical,
  LogOut,
  User,
  Compass,
  Gauge,
  FileSpreadsheet,
  FileDown,
  ShieldCheck,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { apiClient } from "@/lib/api";
import { toast } from "sonner";

const PROCESS_UNITS = [
  {
    code: "P-101",
    name: "Centrifugal Feed Pump",
    stage: "STAGE 01 · TRANSFER",
    flow: "245.4 L/min",
    pressure: "4.82 bar",
    temp: "68.2 °C",
    efficiency: 84,
    status: "NOMINAL",
    note: "Impeller cavitation margin +1.4 bar above NPSHr.",
    curve: "0,34 35,30 70,32 105,22 140,25 175,18 210,20 245,14 280,16 320,12",
  },
  {
    code: "R-204",
    name: "Jacketed Batch Reactor",
    stage: "STAGE 02 · SYNTHESIS",
    flow: "118.0 L/min",
    pressure: "12.40 bar",
    temp: "142.5 °C",
    efficiency: 91,
    status: "NOMINAL",
    note: "Exothermic jacket ΔT steady within ±0.8 °C tolerance.",
    curve: "0,40 35,36 70,28 105,20 140,14 175,12 210,13 245,11 280,10 320,9",
  },
  {
    code: "HX-302",
    name: "Shell & Tube Exchanger",
    stage: "STAGE 03 · THERMAL",
    flow: "310.8 L/min",
    pressure: "3.18 bar",
    temp: "91.0 °C",
    efficiency: 78,
    status: "WATCH",
    note: "Minor fouling factor drift detected (+4.2% ΔP).",
    curve: "0,18 35,20 70,24 105,22 140,28 175,26 210,32 245,30 280,35 320,33",
  },
  {
    code: "C-105",
    name: "Two-Stage Gas Compressor",
    stage: "STAGE 04 · RECOVERY",
    flow: "420.1 L/min",
    pressure: "18.60 bar",
    temp: "115.4 °C",
    efficiency: 87,
    status: "NOMINAL",
    note: "Intercooler discharge within API 618 envelope.",
    curve: "0,30 35,24 70,26 105,18 140,21 175,15 210,17 245,12 280,14 320,11",
  },
];

const Home = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user, login, logout } = useAuth();
  const [startingGuest, setStartingGuest] = useState(false);
  const [activeUnitIdx, setActiveUnitIdx] = useState(0);
  const [autoCycle, setAutoCycle] = useState(true);

  useEffect(() => {
    if (!autoCycle) return;
    const timer = window.setInterval(() => {
      setActiveUnitIdx((prev) => (prev + 1) % PROCESS_UNITS.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [autoCycle]);

  const activeUnit = PROCESS_UNITS[activeUnitIdx];

  const handleLogout = () => {
    logout();
    window.location.href = "/";
  };

  const handleGuestAccess = async () => {
    if (isAuthenticated) {
      navigate("/main");
      return;
    }
    setStartingGuest(true);
    try {
      const result = await apiClient.guestLogin();
      if (result.error) {
        toast.error(result.error);
        return;
      }
      const data = result.data as {
        token?: string;
        user_id: string | number;
        username: string;
        email: string;
        full_name?: string;
      };
      if (data.token) {
        login(data.token, {
          user_id: data.user_id,
          username: data.username,
          email: data.email,
          full_name: data.full_name || "Guest Engineer",
          is_guest: true,
        });
        toast.success("Entered Guest Workspace");
        navigate("/main");
      }
    } catch {
      toast.error("Could not start guest session. Make sure backend is running.");
    } finally {
      setStartingGuest(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* 30% Obsidian Header */}
      <header className="sticky top-0 z-50 bg-secondary text-secondary-foreground border-b border-white/10">
        <div className="container mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-primary text-primary-foreground">
              <FlaskConical className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-[#FAF9F6]">
              CHEMIZER<span className="text-primary">.</span>
            </span>
            <span className="hidden lg:inline-block border-l border-white/15 pl-3 font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-400">
              Process Telemetry Lab
            </span>
          </div>

          <nav className="flex items-center gap-5">
            <a
              href="#architecture"
              className="hidden md:inline font-mono text-xs uppercase tracking-wider text-neutral-400 hover:text-white transition-colors"
            >
              Capabilities
            </a>
            <a
              href="#protocol"
              className="hidden md:inline font-mono text-xs uppercase tracking-wider text-neutral-400 hover:text-white transition-colors"
            >
              Protocol
            </a>

            {isAuthenticated && user ? (
              <div className="flex items-center gap-2.5">
                <span className="hidden sm:flex items-center gap-1.5 font-mono text-xs text-neutral-300">
                  <User className="h-3.5 w-3.5 text-primary" />
                  {user.full_name || user.username}
                </span>
                <Button size="sm" onClick={() => navigate("/main")} className="font-mono text-xs uppercase tracking-wider">
                  Workspace
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLogout}
                  className="text-neutral-300 hover:bg-white/10 hover:text-white font-mono text-xs uppercase tracking-wider"
                >
                  <LogOut className="h-3.5 w-3.5 mr-1.5" />
                  Exit
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate("/auth/login")}
                  className="text-neutral-300 hover:bg-white/10 hover:text-white font-mono text-xs uppercase tracking-wider"
                >
                  Sign In
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate("/auth/signup")}
                  className="border-white/20 bg-transparent text-[#FAF9F6] hover:bg-white/10 font-mono text-xs uppercase tracking-wider"
                >
                  Sign Up
                </Button>
                <Button
                  size="sm"
                  onClick={handleGuestAccess}
                  disabled={startingGuest}
                  className="font-mono text-xs uppercase tracking-wider"
                >
                  {startingGuest ? "Init..." : "Guest"}
                </Button>
              </div>
            )}
          </nav>
        </div>
      </header>

      {/* Kinetic Process Telemetry Ticker */}
      <div className="bg-secondary/95 border-b border-white/10 overflow-hidden py-2">
        <div className="animate-ticker font-mono text-[11px] uppercase tracking-[0.16em] text-neutral-400">
          {[0, 1].map((loop) => (
            <div key={loop} className="flex items-center gap-8 pr-8">
              <span><span className="text-primary">●</span> P-101 FLOW 245.4 L/MIN</span>
              <span>//</span>
              <span>R-204 PRESSURE 12.40 BAR</span>
              <span>//</span>
              <span>HX-302 SHELL ΔT 91.0 °C</span>
              <span>//</span>
              <span>C-105 API-618 NOMINAL</span>
              <span>//</span>
              <span>VECTOR PDF ENGINE READY</span>
              <span>//</span>
            </div>
          ))}
        </div>
      </div>

      {/* Editorial Hero — 60% Lab Paper + 30% Obsidian Instrument + 10% Signal Vermilion */}
      <section className="bg-lab-grid border-b border-border">
        <div className="container mx-auto max-w-6xl px-6 py-14 md:py-20 grid lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2.5 border border-border bg-card px-3 py-1.5 rounded-sm">
              <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                Chemical Equipment Analytics · v2.4
              </span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.35rem] font-bold leading-[1.03] tracking-tight text-foreground">
              Chemical process telemetry,{" "}
              <span className="text-primary">distilled.</span>
            </h1>

            <p className="text-base md:text-lg text-muted-foreground leading-relaxed max-w-xl border-l-2 border-primary pl-4">
              Ingest CSV and Excel logs from pumps, reactors, exchangers, and compressors.
              Audit parameter distributions, inspect multi-axis correlations, and export
              vector PDF engineering reports—instantly as a guest or with a verified account.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Button
                onClick={handleGuestAccess}
                disabled={startingGuest}
                className="font-mono text-xs uppercase tracking-wider px-5 h-11 whitespace-nowrap"
              >
                <Compass className="mr-2 h-4 w-4" />
                {isAuthenticated ? "Enter Workspace" : startingGuest ? "Starting Guest..." : "Continue as Guest"}
              </Button>

              {!isAuthenticated && (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => navigate("/auth/login")}
                    className="font-mono text-xs uppercase tracking-wider px-5 h-11 whitespace-nowrap"
                  >
                    Sign In
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => navigate("/auth/signup")}
                    className="bg-card border-foreground/20 font-mono text-xs uppercase tracking-wider px-4 h-11 whitespace-nowrap"
                  >
                    Create Account
                    <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
                  </Button>
                </>
              )}
            </div>

            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-border">
              <div>
                <p className="font-mono text-2xl font-bold text-foreground">0.02s</p>
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground mt-0.5">
                  Schema Parse
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl font-bold text-foreground">PDF</p>
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground mt-0.5">
                  Vector Charts
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl font-bold text-primary">48H</p>
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground mt-0.5">
                  Session Persistence
                </p>
              </div>
            </div>
          </div>

          {/* 30% Obsidian Interactive Process Unit Inspector */}
          <div className="lg:col-span-6 relative">
            <span className="pointer-events-none absolute -top-2 -left-2 font-mono text-xs text-primary/70">+</span>
            <span className="pointer-events-none absolute -top-2 -right-2 font-mono text-xs text-primary/70">+</span>
            <span className="pointer-events-none absolute -bottom-2 -left-2 font-mono text-xs text-primary/70">+</span>
            <span className="pointer-events-none absolute -bottom-2 -right-2 font-mono text-xs text-primary/70">+</span>
            <div className="bg-secondary bg-reactor-grid text-secondary-foreground border border-white/10 rounded-sm shadow-xl overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-black/30">
                <div className="flex items-center gap-2">
                  <Gauge className="h-4 w-4 text-primary" />
                  <span className="font-mono text-xs uppercase tracking-widest text-neutral-300">
                    Unit Telemetry Inspector
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setAutoCycle((v) => !v)}
                  className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-sm border border-white/15 text-neutral-300 hover:border-primary hover:text-primary transition-colors"
                >
                  {autoCycle ? "AUTO: ON" : "AUTO: PAUSED"}
                </button>
              </div>

              {/* Unit Selector Tabs */}
              <div className="grid grid-cols-4 border-b border-white/10">
                {PROCESS_UNITS.map((unit, idx) => {
                  const selected = idx === activeUnitIdx;
                  return (
                    <button
                      key={unit.code}
                      type="button"
                      onClick={() => {
                        setAutoCycle(false);
                        setActiveUnitIdx(idx);
                      }}
                      className={`px-3 py-3 text-left border-r last:border-r-0 border-white/10 transition-colors ${selected
                        ? "bg-primary text-primary-foreground"
                        : "hover:bg-white/5 text-neutral-300"
                        }`}
                    >
                      <p className="font-mono text-xs font-bold">{unit.code}</p>
                      <p className={`text-[10px] font-mono truncate mt-0.5 ${selected ? "text-white/90" : "text-neutral-500"}`}>
                        {unit.status}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Active Unit Readout */}
              <div className="p-6 space-y-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-primary">
                      {activeUnit.stage}
                    </p>
                    <h2 className="font-display text-2xl font-bold text-[#FAF9F6] mt-1">
                      {activeUnit.name}
                    </h2>
                  </div>
                  <span
                    className={`font-mono text-[11px] px-2.5 py-1 rounded-sm border ${activeUnit.status === "NOMINAL"
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                      : "border-primary/50 bg-primary/15 text-primary"
                      }`}
                  >
                    {activeUnit.status}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="border border-white/10 bg-black/25 p-3.5 rounded-sm">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">Flowrate</p>
                    <p className="font-mono text-lg font-semibold text-white mt-1">{activeUnit.flow}</p>
                  </div>
                  <div className="border border-white/10 bg-black/25 p-3.5 rounded-sm">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">Pressure</p>
                    <p className="font-mono text-lg font-semibold text-white mt-1">{activeUnit.pressure}</p>
                  </div>
                  <div className="border border-white/10 bg-black/25 p-3.5 rounded-sm">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">Temp</p>
                    <p className="font-mono text-lg font-semibold text-white mt-1">{activeUnit.temp}</p>
                  </div>
                </div>

                {/* Efficiency Gauge Bar */}
                <div className="space-y-2">
                  <div className="flex justify-between font-mono text-xs">
                    <span className="text-neutral-400 uppercase tracking-wider">Thermal / Mechanical Efficiency</span>
                    <span className="text-[#FAF9F6] font-semibold">{activeUnit.efficiency}%</span>
                  </div>
                  <div className="h-2 w-full bg-white/10 rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all duration-300"
                      style={{ width: `${activeUnit.efficiency}%` }}
                    />
                  </div>
                </div>

                {/* Live SVG Process Waveform */}
                <div className="border border-white/10 bg-black/30 rounded-sm p-3">
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-neutral-500 mb-1.5">
                    <span>Operating Trend (t-30m)</span>
                    <span className="text-primary">LIVE CURVE</span>
                  </div>
                  <svg viewBox="0 0 320 46" className="w-full h-11 overflow-visible">
                    <defs>
                      <linearGradient id="chemCurveFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#E84A27" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#E84A27" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <polyline
                      fill="none"
                      stroke="#E84A27"
                      strokeWidth="2"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={activeUnit.curve}
                    />
                    <polygon
                      fill="url(#chemCurveFill)"
                      points={`0,46 ${activeUnit.curve} 320,46`}
                    />
                  </svg>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs font-mono text-neutral-400">
                  <span>{activeUnit.note}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Architectural Capabilities Grid */}
      <section id="architecture" className="py-20 px-6 border-b border-border bg-card">
        <div className="container mx-auto max-w-6xl">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-primary mb-2">
                SYSTEM ARCHITECTURE
              </p>
              <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight">
                Engineered for real plant datasets.
              </h2>
            </div>
            <p className="text-sm text-muted-foreground max-w-md">
              Built with a pure-Python statistical engine and vector PDF pipeline for deterministic, auditable outputs.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 border border-border">
            <div className="group p-6 border-b lg:border-b-0 md:border-r border-border space-y-4 transition-colors hover:bg-background border-t-2 border-t-transparent hover:border-t-primary">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-muted-foreground group-hover:text-primary transition-colors">01</span>
                <FileSpreadsheet className="h-5 w-5 text-primary" />
              </div>
              <h3 className="font-display text-lg font-semibold">CSV &amp; XLSX Ingestion</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Automatic header detection, numeric type inference, and missing-value auditing across batches.
              </p>
            </div>

            <div className="group p-6 border-b lg:border-b-0 lg:border-r border-border space-y-4 transition-colors hover:bg-background border-t-2 border-t-transparent hover:border-t-primary">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-muted-foreground group-hover:text-primary transition-colors">02</span>
                <Gauge className="h-5 w-5 text-primary" />
              </div>
              <h3 className="font-display text-lg font-semibold">Quartile &amp; Trend Matrix</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Inspect mean, std dev, Q1/Median/Q3, sample trends, and cross-parameter scatter plots.
              </p>
            </div>

            <div className="group p-6 border-b md:border-b-0 md:border-r border-border space-y-4 transition-colors hover:bg-background border-t-2 border-t-transparent hover:border-t-primary">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-muted-foreground group-hover:text-primary transition-colors">03</span>
                <FileDown className="h-5 w-5 text-primary" />
              </div>
              <h3 className="font-display text-lg font-semibold">Vector PDF Sign-Off</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Generate print-sharp ReportLab PDF reports with vector bar/line plots and summary tables.
              </p>
            </div>

            <div className="group p-6 space-y-4 transition-colors hover:bg-background border-t-2 border-t-transparent hover:border-t-primary">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-muted-foreground group-hover:text-primary transition-colors">04</span>
                <ShieldCheck className="h-5 w-5 text-primary" />
              </div>
              <h3 className="font-display text-lg font-semibold">Guest &amp; OTP Accounts</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Enter immediately in Guest Mode or sign up with OTP verification for persistent logs.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Process Flowsheet + Report Preview (Middle Visual Anchor) */}
      <section className="py-20 px-6 bg-secondary bg-reactor-grid text-secondary-foreground border-b border-white/10">
        <div className="container mx-auto max-w-6xl space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-primary mb-2">
                LIVE PROCESS TOPOLOGY
              </p>
              <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#FAF9F6]">
                From sensor stream to audit-ready PDF.
              </h2>
            </div>
            <p className="text-sm text-neutral-400 max-w-md font-mono">
              Click any unit in the loop to trace how Chemizer structures multi-stage equipment logs.
            </p>
          </div>

          <div className="grid lg:grid-cols-12 gap-8 items-center">
            {/* Interactive P&ID Schematic (7 cols) */}
            <div className="lg:col-span-7 border border-white/10 bg-black/35 rounded-sm p-6 space-y-6">
              <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-neutral-400">
                <span>P&amp;ID LOOP // BATCH LINE 04</span>
                <span className="text-primary flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                  ACTIVE STREAM
                </span>
              </div>

              {/* SVG Pipe & Node Schematic */}
              <div className="relative py-4">
                <svg viewBox="0 0 640 130" className="w-full h-auto overflow-visible">
                  {/* Main process pipe */}
                  <line x1="60" y1="65" x2="580" y2="65" stroke="rgba(255,255,255,0.16)" strokeWidth="3" />
                  {/* Animated vermilion flow pulse */}
                  <line
                    x1="60"
                    y1="65"
                    x2="580"
                    y2="65"
                    stroke="#E84A27"
                    strokeWidth="3"
                    strokeDasharray="10 14"
                  >
                    <animate attributeName="stroke-dashoffset" from="48" to="0" dur="1.4s" repeatCount="indefinite" />
                  </line>

                  {PROCESS_UNITS.map((unit, idx) => {
                    const cx = 80 + idx * 160;
                    const isSelected = idx === activeUnitIdx;
                    return (
                      <g
                        key={unit.code}
                        onClick={() => {
                        setAutoCycle(false);
                        setActiveUnitIdx(idx);
                      }}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={cx}
                          cy={65}
                          r={isSelected ? 28 : 24}
                          fill={isSelected ? "#E84A27" : "#111315"}
                          stroke={isSelected ? "#FAF9F6" : "rgba(255,255,255,0.28)"}
                          strokeWidth="2"
                        />
                        <text
                          x={cx}
                          y={69}
                          textAnchor="middle"
                          fill="#FAF9F6"
                          fontSize="11"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight="700"
                        >
                          {unit.code}
                        </text>
                        <text
                          x={cx}
                          y={114}
                          textAnchor="middle"
                          fill={isSelected ? "#E84A27" : "#9CA3AF"}
                          fontSize="10"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {unit.pressure}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="grid sm:grid-cols-3 gap-3 pt-4 border-t border-white/10 font-mono text-xs">
                <div>
                  <span className="text-neutral-500 block text-[10px] uppercase">Selected Node</span>
                  <span className="text-[#FAF9F6] font-semibold">{activeUnit.name}</span>
                </div>
                <div>
                  <span className="text-neutral-500 block text-[10px] uppercase">Mass / Vol Flow</span>
                  <span className="text-primary font-semibold">{activeUnit.flow}</span>
                </div>
                <div>
                  <span className="text-neutral-500 block text-[10px] uppercase">Operating Temp</span>
                  <span className="text-[#FAF9F6] font-semibold">{activeUnit.temp}</span>
                </div>
              </div>
            </div>

            {/* Crisp Alabaster PDF Report Preview Sheet (5 cols) */}
            <div className="lg:col-span-5 bg-card text-card-foreground rounded-sm border border-white/15 shadow-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-primary">
                    REPORTLAB VECTOR OUTPUT
                  </p>
                  <p className="font-display text-base font-bold mt-0.5">
                    Equipment Audit Sheet
                  </p>
                </div>
                <span className="font-mono text-[10px] px-2 py-0.5 bg-secondary text-secondary-foreground rounded-sm">
                  A4 · PDF
                </span>
              </div>

              <div className="space-y-2 font-mono text-[11px]">
                <div className="grid grid-cols-4 bg-secondary text-secondary-foreground px-2.5 py-1.5 rounded-sm font-semibold">
                  <span>PARAM</span>
                  <span className="text-right">MEAN</span>
                  <span className="text-right">MEDIAN</span>
                  <span className="text-right">MAX</span>
                </div>
                <div className="grid grid-cols-4 px-2.5 py-1.5 border-b border-border">
                  <span className="font-medium">Flowrate</span>
                  <span className="text-right">273.6</span>
                  <span className="text-right">260.0</span>
                  <span className="text-right text-primary font-semibold">420.1</span>
                </div>
                <div className="grid grid-cols-4 px-2.5 py-1.5 border-b border-border">
                  <span className="font-medium">Pressure</span>
                  <span className="text-right">9.75</span>
                  <span className="text-right">8.60</span>
                  <span className="text-right text-primary font-semibold">18.60</span>
                </div>
                <div className="grid grid-cols-4 px-2.5 py-1.5">
                  <span className="font-medium">Temp (°C)</span>
                  <span className="text-right">104.3</span>
                  <span className="text-right">103.2</span>
                  <span className="text-right text-primary font-semibold">180.4</span>
                </div>
              </div>

              {/* Mini Vector Bar Preview */}
              <div className="pt-2">
                <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-2">
                  Embedded Mean vs Peak Vector Bars
                </p>
                <div className="flex items-end gap-2 h-14 px-2 py-2 bg-background border border-border rounded-sm">
                  {[42, 68, 55, 88, 62, 95].map((h, i) => (
                    <div key={i} className="flex-1 flex items-end gap-0.5 h-full">
                      <div className="w-1/2 bg-secondary rounded-t-[1px]" style={{ height: `${Math.round(h * 0.65)}%` }} />
                      <div className="w-1/2 bg-primary rounded-t-[1px]" style={{ height: `${h}%` }} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Protocol / Workflow */}
      <section id="protocol" className="py-20 px-6 bg-lab-grid border-b border-border">
        <div className="container mx-auto max-w-6xl">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-primary mb-2">
                OPERATING PROTOCOL
              </p>
              <h2 className="font-display text-3xl font-bold tracking-tight">
                Three steps from raw log to signed report.
              </h2>
            </div>
            <span className="font-mono text-xs text-muted-foreground">
              ZERO SETUP // BROWSER + DJANGO API
            </span>
          </div>

          <div className="grid md:grid-cols-3 gap-6 relative">
            <div className="p-6 border border-border bg-card rounded-sm space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-sm bg-secondary text-secondary-foreground font-mono text-xs font-bold">
                  01
                </span>
                <span className="font-mono text-[10px] uppercase tracking-widest text-primary">ACCESS</span>
              </div>
              <h3 className="font-display text-xl font-semibold">Guest or Verified Login</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Launch a Guest session in one click, or authenticate with your account and OTP.
              </p>
            </div>
            <div className="p-6 border border-border bg-card rounded-sm space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-sm bg-secondary text-secondary-foreground font-mono text-xs font-bold">
                  02
                </span>
                <span className="font-mono text-[10px] uppercase tracking-widest text-primary">INGEST</span>
              </div>
              <h3 className="font-display text-xl font-semibold">Upload or Load Sample</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Drop any .csv or .xlsx equipment log, or load the 15-unit chemical plant benchmark dataset.
              </p>
            </div>
            <div className="p-6 border border-border bg-card rounded-sm space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-sm bg-primary text-primary-foreground font-mono text-xs font-bold">
                  03
                </span>
                <span className="font-mono text-[10px] uppercase tracking-widest text-primary">EXPORT</span>
              </div>
              <h3 className="font-display text-xl font-semibold">Analyze &amp; Download PDF</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Switch between parameters interactively and export a vector PDF or CSV archive.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Closing Obsidian CTA Banner */}
      <section className="relative overflow-hidden bg-secondary bg-reactor-grid text-secondary-foreground py-20 px-6 border-b border-white/10">
        <div className="pointer-events-none select-none absolute inset-x-0 -bottom-6 text-center font-display text-[7rem] md:text-[11rem] font-bold tracking-tighter text-white/[0.03] leading-none">
          CHEMIZER
        </div>
        <div className="container mx-auto max-w-4xl text-center relative z-10 space-y-6">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-primary">
            READY FOR ANALYSIS
          </p>
          <h2 className="font-display text-3xl md:text-5xl font-bold tracking-tight text-[#FAF9F6]">
            Distill your next equipment batch in seconds.
          </h2>
          <p className="text-neutral-400 max-w-xl mx-auto text-sm md:text-base">
            Start immediately in Guest Mode with our 15-unit chemical plant sample, or create an account to keep a 48-hour persistent audit log.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button
              size="lg"
              onClick={handleGuestAccess}
              disabled={startingGuest}
              className="font-mono text-xs uppercase tracking-wider px-7"
            >
              <Compass className="mr-2 h-4 w-4" />
              {isAuthenticated ? "Open Workspace" : startingGuest ? "Starting..." : "Launch Guest Workspace"}
            </Button>
            {!isAuthenticated && (
              <Button
                size="lg"
                variant="outline"
                onClick={() => navigate("/auth/signup")}
                className="border-white/20 bg-transparent text-[#FAF9F6] hover:bg-white/10 font-mono text-xs uppercase tracking-wider"
              >
                Create Account
                <ArrowUpRight className="ml-1.5 h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Architectural Multi-Column Footer */}
      <footer className="bg-secondary text-neutral-400 py-12 px-6">
        <div className="container mx-auto max-w-6xl grid sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-white/10">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-sm bg-primary text-primary-foreground">
                <FlaskConical className="h-4 w-4" />
              </div>
              <span className="font-display text-base font-bold text-[#FAF9F6]">
                CHEMIZER<span className="text-primary">.</span>
              </span>
            </div>
            <p className="text-xs leading-relaxed text-neutral-400">
              Chemical equipment parameter visualizer, statistical auditor, and vector PDF reporting platform.
            </p>
          </div>

          <div className="space-y-2.5 font-mono text-xs">
            <p className="text-[#FAF9F6] uppercase tracking-wider font-semibold">Platform</p>
            <div className="flex flex-col gap-1.5">
              <a href="#architecture" className="hover:text-white transition-colors">Capabilities</a>
              <a href="#protocol" className="hover:text-white transition-colors">Operating Protocol</a>
              <button type="button" onClick={handleGuestAccess} className="text-left hover:text-white transition-colors">
                Guest Workspace
              </button>
            </div>
          </div>

          <div className="space-y-2.5 font-mono text-xs">
            <p className="text-[#FAF9F6] uppercase tracking-wider font-semibold">Access</p>
            <div className="flex flex-col gap-1.5">
              <button type="button" onClick={() => navigate("/auth/login")} className="text-left hover:text-white transition-colors">
                Sign In
              </button>
              <button type="button" onClick={() => navigate("/auth/signup")} className="text-left hover:text-white transition-colors">
                Create Account
              </button>
            </div>
          </div>

          <div className="space-y-2.5 font-mono text-xs">
            <p className="text-[#FAF9F6] uppercase tracking-wider font-semibold">System Status</p>
            <div className="inline-flex items-center gap-2 border border-white/10 bg-black/30 px-3 py-1.5 rounded-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span className="text-neutral-300">API + PDF ENGINE ONLINE</span>
            </div>
          </div>
        </div>

        <div className="container mx-auto max-w-6xl pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono text-[11px] text-neutral-500">
          <span>CHEMIZER ANALYTICS // CHEMICAL EQUIPMENT TELEMETRY</span>
          <span>SWISS INDUSTRIAL 60-30-10 EDITION</span>
        </div>
      </footer>
    </div>
  );
};

export default Home;
