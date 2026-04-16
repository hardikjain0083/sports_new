import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Cell
} from "recharts";
import { Search, Loader2, Radar, ShieldAlert, Globe2 } from "lucide-react";
import { api } from "../api.js";

export default function Monitor() {
  const [detections, setDetections] = useState([]);
  const [hotspots, setHotspots] = useState([]);
  const [content, setContent] = useState([]);
  const [query, setQuery] = useState("");
  const [cid, setCid] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const poll = async () => {
    try {
      const [d, h, c] = await Promise.all([
        api("/api/monitor/detections"),
        api("/api/monitor/hotspots"),
        api("/api/monitor/content"),
      ]);
      setDetections(d.items || []);
      setHotspots(h.points || []);
      setContent(c.items || []);
    } catch {
      /* offline */
    }
  };

  useEffect(() => {
    poll();
    const t = setInterval(poll, 8000);
    return () => clearInterval(t);
  }, []);

  const runDetect = async () => {
    if (!cid) return;
    setBusy(true);
    setNotice("");
    try {
      const data = await api("/api/detect", {
        method: "POST",
        body: JSON.stringify({ content_id: cid, query: query || cid }),
      });
      if (data.notice) setNotice(data.notice);
      await poll();
    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  };

  const chartData = detections.slice(0, 12).map((x) => ({
    name: (x.title || x.video_id || "?").slice(0, 18),
    confidence: Math.min(100, x.confidence || 0),
    flag: x.confidence >= 85 ? 1 : 0,
  }));

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-6 duration-700">
      <section className="glass-panel p-8 py-6 flex flex-col md:flex-row md:items-center justify-between gap-6 border-l-4 border-l-cyan-500">
        <div>
           <div className="flex items-center gap-3 mb-1">
             <Radar className="text-cyan-400 animate-[spin_4s_linear_infinite]" size={28} />
             <h2 className="font-display text-3xl text-white">Global Command Center</h2>
           </div>
           <p className="text-sm text-pitch-line">Live autonomous scanning of distributed media segments.</p>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <select
            className="w-full md:w-48 bg-pitch-950/80 backdrop-blur border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-cyan-500 outline-none transition-all"
            value={cid}
            onChange={(e) => setCid(e.target.value)}
          >
            <option value="">Protected content…</option>
            {content.map((row) => (
              <option key={row.content_id} value={row.content_id}>
                {row.content_id.slice(0,18)}...
              </option>
            ))}
          </select>
          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-3.5 text-pitch-line" size={16} />
            <input
              className="w-full bg-pitch-950/80 backdrop-blur border border-white/10 rounded-xl pl-9 pr-4 py-3 text-sm text-white focus:border-cyan-500 outline-none transition-all"
              placeholder="Target channel / keywords"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button
            type="button"
            disabled={busy || !cid}
            onClick={runDetect}
            className="flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-bold disabled:opacity-40 transition-all hover:shadow-[0_0_20px_rgba(6,182,212,0.4)]"
          >
            {busy ? <Loader2 className="animate-spin" size={18} /> : "INITIATE SCAN"}
          </button>
        </div>
      </section>

      {notice && <div className="text-amber-400 text-sm bg-amber-400/10 border border-amber-400/20 p-4 rounded-xl">{notice}</div>}

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="glass p-6 min-h-[320px] relative overflow-hidden group">
          <div className="absolute -right-20 -top-20 w-64 h-64 bg-emerald-500/10 rounded-full blur-[80px] group-hover:bg-emerald-500/20 transition-all"></div>
          <div className="flex items-center justify-between mb-6 relative z-10">
             <h3 className="font-display text-xl text-white flex items-center gap-2">
                <ShieldAlert size={20} className="text-emerald-400" /> Match Confidence Array
             </h3>
          </div>
          
          {chartData.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 border border-dashed border-white/10 rounded-xl bg-white/5">
              <Radar className="text-pitch-line" size={40} />
              <p className="text-pitch-line text-sm mt-3">Awaiting scan telemetry...</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff15" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: "#6b8cae", fontSize: 10 }} axisLine={false} tickLine={false} dy={10} />
                <YAxis domain={[0, 100]} tick={{ fill: "#6b8cae", fontSize: 10 }} axisLine={false} tickLine={false} dx={-10} />
                <Tooltip
                  cursor={{fill: '#ffffff0a'}}
                  contentStyle={{ background: "#050a0e", border: "1px solid #1e3a5f", borderRadius: '8px' }}
                  labelStyle={{ color: "#00e5a0", marginBottom: '4px' }}
                />
                <Bar dataKey="confidence" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell fill={entry.confidence >= 85 ? '#ef4444' : '#00e5a0'} key={`cell-${index}`} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </section>

        <section className="glass p-6 relative overflow-hidden">
          <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] opacity-20"></div>
          <div className="flex items-center justify-between mb-4 relative z-10">
             <h3 className="font-display text-xl text-white flex items-center gap-2">
                <Globe2 size={20} className="text-cyan-400" /> Threat Heatmap
             </h3>
             <span className="text-[10px] uppercase font-bold tracking-widest text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded-md border border-emerald-400/20">Live</span>
          </div>
          <div className="relative aspect-[2/1] rounded-xl bg-pitch-950/80 border border-white/10 overflow-hidden shadow-inner">
            <svg viewBox="0 0 360 180" className="w-full h-full opacity-90 relative z-10">
              <defs>
                <linearGradient id="ocean" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0a162000" />
                  <stop offset="100%" stopColor="#050a0e" />
                </linearGradient>
              </defs>
              <rect width="360" height="180" fill="url(#ocean)" />
              <path
                d="M40 90 Q90 70 140 85 T240 80 T320 95"
                fill="none"
                stroke="#1e3a5f"
                strokeWidth="1.5"
                strokeDasharray="4 4"
                opacity="0.6"
              />
              <path d="M100 0 L100 180 M200 0 L200 180 M300 0 L300 180" stroke="#ffffff0a" strokeWidth="1" />
              <path d="M0 60 L360 60 M0 120 L360 120" stroke="#ffffff0a" strokeWidth="1" />
              {hotspots.map((p, i) => {
                const x = ((p.lng + 180) / 360) * 360;
                const y = ((90 - p.lat) / 180) * 180;
                const r = 4 + p.intensity * 8;
                return (
                  <g key={i}>
                    <circle cx={x} cy={y} r={r} fill="#06b6d4" opacity={0.25 * p.intensity} className="animate-ping" style={{animationDuration: `${2+p.intensity}s`}} />
                    <circle cx={x} cy={y} r={3} fill="#00e5a0" opacity={0.9} />
                  </g>
                );
              })}
            </svg>
          </div>
        </section>
      </div>

      <section className="glass overflow-x-auto border-t-4 border-t-pitch-800">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-pitch-line border-b border-white/5 bg-white/5 text-xs uppercase tracking-widest font-semibold">
              <th className="py-4 pl-6 pr-4 rounded-tl-xl text-white">Timestamp</th>
              <th className="py-4 pr-4">Platform</th>
              <th className="py-4 pr-4">Content Vector</th>
              <th className="py-4 pr-4">Similarity</th>
              <th className="py-4 pr-6 rounded-tr-xl">HDist</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 bg-pitch-900/20">
            {detections.length === 0 && (
              <tr>
                <td colSpan={5} className="py-12 text-center text-pitch-line">
                  Monitoring streams active. No infractions detected.
                </td>
              </tr>
            )}
            {detections.map((row) => (
              <tr key={row.id} className="hover:bg-white/5 transition-colors group">
                <td className="py-4 pl-6 pr-4 text-pitch-line whitespace-nowrap font-mono text-xs">
                  {new Date((row.created_at || 0) * 1000).toLocaleString()}
                </td>
                <td className="py-4 pr-4 capitalize text-emerald-400">{row.platform}</td>
                <td className="py-4 pr-4 max-w-xs truncate">
                  <a href={row.url} className="text-white hover:text-cyan-400 transition-colors" target="_blank" rel="noreferrer">
                    {row.title}
                  </a>
                </td>
                <td className="py-4 pr-4">
                  <div className="flex items-center gap-2">
                    <div className="w-16 h-1.5 bg-pitch-950 rounded-full overflow-hidden">
                       <div className={`h-full ${row.confidence >= 85 ? 'bg-red-500' : 'bg-emerald-500'}`} style={{width: `${row.confidence}%`}}></div>
                    </div>
                    <span className={`font-mono text-xs ${row.confidence >= 85 ? 'text-red-400' : 'text-emerald-400'}`}>{row.confidence?.toFixed?.(1) ?? row.confidence}%</span>
                  </div>
                </td>
                <td className="py-4 pr-6 font-mono text-pitch-line text-xs">{row.hamming_min}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
