import { useCallback, useState } from "react";
import { Activity, Upload as UploadIcon, ShieldCheck, Gavel, Cpu } from "lucide-react";
import Upload from "./views/Upload.jsx";
import Monitor from "./views/Monitor.jsx";
import Verify from "./views/Verify.jsx";
import Enforce from "./views/Enforce.jsx";

const TABS = [
  { id: "upload", label: "Upload", icon: UploadIcon },
  { id: "monitor", label: "Monitor", icon: Activity },
  { id: "verify", label: "Verify", icon: ShieldCheck },
  { id: "enforce", label: "Enforce", icon: Gavel },
];

export default function App() {
  const [tab, setTab] = useState("upload");
  const [lastJob, setLastJob] = useState(null);

  const onWatermarked = useCallback((job) => {
    setLastJob(job);
  }, []);

  return (
    <div className="min-h-screen bg-mesh font-sans">
      <header className="border-b border-white/5 bg-pitch-950/50 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-emerald-500 to-cyan-500 p-[1px]">
              <div className="w-full h-full bg-pitch-950 rounded-xl flex items-center justify-center">
                <Cpu className="text-emerald-400" size={24} />
              </div>
            </div>
            <div>
              <p className="text-emerald-400 text-[10px] font-bold tracking-[0.3em] uppercase">
                Sports Media Protection
              </p>
              <h1 className="font-display text-4xl tracking-wider text-white drop-shadow-md">
                SENTINEL
              </h1>
            </div>
          </div>
          <nav className="flex flex-wrap gap-2 p-1 bg-white/5 rounded-2xl backdrop-blur-md border border-white/10">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-300 ${
                    active
                      ? "bg-gradient-to-r from-emerald-400/20 to-cyan-400/20 text-emerald-400 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)] border border-white/10"
                      : "text-pitch-line hover:text-white hover:bg-white/5 border border-transparent"
                  }`}
                >
                  <Icon size={16} className={active ? "text-emerald-400" : "text-pitch-line"} />
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-10">
        {tab === "upload" && <Upload onComplete={onWatermarked} lastJob={lastJob} />}
        {tab === "monitor" && <Monitor />}
        {tab === "verify" && <Verify defaultHash={lastJob?.content_hash_on_chain} />}
        {tab === "enforce" && (
          <Enforce contentId={lastJob?.content_id} defaultHash={lastJob?.content_hash_on_chain} />
        )}
      </main>

      <footer className="max-w-7xl mx-auto px-6 pb-12 pt-6 flex items-center justify-between border-t border-white/5 text-pitch-line text-xs">
        <p>MVP Showcase — AI Action-Aware Keyframing · Git Ledger · DCT Watermarking</p>
        <div className="flex gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          System Online
        </div>
      </footer>
    </div>
  );
}
