import { useCallback, useState } from "react";
import Upload from "./views/Upload.jsx";
import Monitor from "./views/Monitor.jsx";
import Verify from "./views/Verify.jsx";
import Enforce from "./views/Enforce.jsx";

const TABS = [
  { id: "upload", label: "Upload" },
  { id: "monitor", label: "Monitor" },
  { id: "verify", label: "Verify" },
  { id: "enforce", label: "Enforce" },
];

export default function App() {
  const [tab, setTab] = useState("upload");
  const [lastJob, setLastJob] = useState(null);

  const onWatermarked = useCallback((job) => {
    setLastJob(job);
  }, []);

  return (
    <div className="min-h-screen stripes">
      <header className="border-b border-pitch-line/50 bg-pitch-900/90 backdrop-blur sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-pitch-accent text-xs font-semibold tracking-[0.2em] uppercase">
              Sports Media Protection
            </p>
            <h1 className="font-display text-4xl sm:text-5xl tracking-wide text-white">
              SENTINEL
            </h1>
          </div>
          <nav className="flex flex-wrap gap-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                  tab === t.id
                    ? "bg-pitch-accent text-pitch-950 shadow-glow"
                    : "bg-pitch-800 text-pitch-accent/90 hover:bg-pitch-700 border border-pitch-line"
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {tab === "upload" && <Upload onComplete={onWatermarked} lastJob={lastJob} />}
        {tab === "monitor" && <Monitor />}
        {tab === "verify" && <Verify defaultHash={lastJob?.content_hash_on_chain} />}
        {tab === "enforce" && (
          <Enforce contentId={lastJob?.content_id} defaultHash={lastJob?.content_hash_on_chain} />
        )}
      </main>

      <footer className="max-w-6xl mx-auto px-4 pb-8 text-center text-pitch-line text-xs">
        MVP demo — LSB + DCT watermark · pHash · Git ledger · YouTube Data API (optional)
      </footer>
    </div>
  );
}
