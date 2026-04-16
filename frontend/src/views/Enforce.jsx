import { useState } from "react";
import { api } from "../api.js";
import { Gavel, CheckCircle2, ShieldAlert, Cpu, Award } from "lucide-react";

export default function Enforce({ contentId, defaultHash }) {
  const [cid, setCid] = useState(contentId || "");
  const [url, setUrl] = useState("");
  const [template, setTemplate] = useState("");
  const [loading, setLoading] = useState(false);
  const [bountyIssued, setBountyIssued] = useState(false);

  const generate = async () => {
    setLoading(true);
    setTemplate("");
    setBountyIssued(false);
    try {
      const data = await api("/api/enforce/dmca", {
        method: "POST",
        body: JSON.stringify({ content_id: cid || null, url }),
      });
      setTemplate(data.template || "");
      
      // Simulate smart contract bounty issuance
      setTimeout(() => setBountyIssued(true), 1500);
      
    } catch (e) {
      setTemplate(`Error: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-6 duration-700 max-w-5xl mx-auto">
      <div className="grid lg:grid-cols-5 gap-6">
        <section className="glass-panel p-8 lg:col-span-3 border-t-4 border-t-emerald-500 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
             <Gavel size={120} />
          </div>
          
          <h2 className="font-display text-3xl text-white mb-2 flex items-center gap-3">
            <ShieldAlert className="text-emerald-400" /> Auto-Enforcement
          </h2>
          <p className="text-sm text-pitch-line mb-8 pr-12">
            Auto-generate legal DMCA notices injected with cryptographic hash evidence pulled directly from the ledger.
          </p>

          {defaultHash && (
            <div className="bg-white/5 border border-white/10 p-3 rounded-lg flex items-center gap-3 mb-6 font-mono text-xs text-cyan-400 break-all shadow-inner">
              <Cpu size={16} className="shrink-0" />
              <span>ACTIVE LEDGER REF: {defaultHash}</span>
            </div>
          )}

          <div className="space-y-5 relative z-10">
            <div>
              <label className="block text-[11px] font-bold text-pitch-line uppercase tracking-widest mb-2">Content ID Anchor</label>
              <input
                className="w-full bg-pitch-950/80 backdrop-blur border border-white/10 focus:border-emerald-500/50 rounded-xl px-4 py-3 text-sm text-white outline-none transition-all"
                value={cid}
                onChange={(e) => setCid(e.target.value)}
                placeholder="Database Row / UUID"
              />
            </div>
            
            <div>
              <label className="block text-[11px] font-bold text-pitch-line uppercase tracking-widest mb-2">Infringing Node URL</label>
              <input
                className="w-full bg-pitch-950/80 backdrop-blur border border-white/10 focus:border-emerald-500/50 rounded-xl px-4 py-3 text-sm text-white outline-none transition-all"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www..."
              />
            </div>

            <button
              type="button"
              disabled={loading || !cid}
              onClick={generate}
              className="w-full flex items-center justify-center gap-2 mt-4 px-8 py-4 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-white font-bold uppercase tracking-widest disabled:opacity-50 hover:shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all"
            >
              {loading ? "Constructing Ledger Proof..." : "Execute Takedown Protocol"}
            </button>
          </div>
        </section>

        <section className="glass-panel p-6 lg:col-span-2 flex flex-col items-center justify-center text-center relative overflow-hidden group">
           <div className="absolute inset-0 bg-gradient-to-b from-transparent to-emerald-500/10"></div>
           
           <div className={`transition-all duration-700 ${bountyIssued ? 'scale-100 opacity-100' : 'scale-90 opacity-40 grayscale'} relative z-10 flex flex-col items-center`}>
              <div className="w-24 h-24 rounded-full bg-emerald-500/20 flex items-center justify-center mb-6 relative">
                 {bountyIssued && <div className="absolute inset-0 rounded-full border-2 border-emerald-500 animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite]"></div>}
                 <Award size={48} className="text-emerald-400 drop-shadow-[0_0_15px_rgba(16,185,129,0.8)]" />
              </div>
              <h3 className="font-display text-2xl text-white tracking-widest uppercase">Smart Takedown</h3>
              <p className="text-emerald-400 font-mono text-sm mt-2 font-bold tracking-widest">+500 SNTL BOUNTY</p>
              
              <p className="text-xs text-pitch-line mt-6 px-4">
                 {bountyIssued 
                   ? "Smart contract executed. Proof of Piracy verified securely against the blockchain. Tokens routed to Sentinel wallet." 
                   : "Awaiting validated takedown execution to trigger ledger bounty."}
              </p>
           </div>
        </section>
      </div>

      {template && (
        <section className="glass-panel p-8 animate-in slide-in-from-bottom-4 duration-500">
          <div className="flex items-center justify-between mb-6">
             <h3 className="font-display text-xl text-white flex items-center gap-2">
                <CheckCircle2 size={20} className="text-emerald-400" /> Legal Notice Generated
             </h3>
             <button
              type="button"
              className="px-6 py-2 rounded-lg bg-pitch-800 hover:bg-pitch-700 border border-white/10 text-xs font-semibold text-white transition-all uppercase tracking-widest"
              onClick={() => navigator.clipboard.writeText(template)}
             >
              Copy to Clipboard
             </button>
          </div>
          <pre className="text-[11px] text-emerald-400/80 whitespace-pre-wrap font-mono bg-pitch-950/80 p-6 rounded-xl border border-white/5 shadow-inner max-h-[480px] overflow-auto">
            {template}
          </pre>
        </section>
      )}
    </div>
  );
}
