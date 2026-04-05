import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
    <div className="space-y-8">
      <section className="glass p-6">
        <h2 className="font-display text-2xl text-pitch-accent mb-2">Monitor</h2>
        <p className="text-sm text-pitch-line mb-6">
          Polling feed every 8s. YouTube search uses thumbnail pHash vs your five stored keyframe
          hashes (set <code className="text-pitch-accent">YOUTUBE_API_KEY</code> on the API).
        </p>
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <select
            className="bg-pitch-950 border border-pitch-line rounded-lg px-3 py-2 text-sm flex-1"
            value={cid}
            onChange={(e) => setCid(e.target.value)}
          >
            <option value="">Select protected content…</option>
            {content.map((row) => (
              <option key={row.content_id} value={row.content_id}>
                {row.content_id}
              </option>
            ))}
          </select>
          <input
            className="bg-pitch-950 border border-pitch-line rounded-lg px-3 py-2 text-sm flex-1"
            placeholder="Search keywords / channel"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            type="button"
            disabled={busy || !cid}
            onClick={runDetect}
            className="px-6 py-2 rounded-lg bg-pitch-accent text-pitch-950 font-bold disabled:opacity-40"
          >
            {busy ? "Scanning…" : "Run scan"}
          </button>
        </div>
        {notice && <p className="text-amber-300 text-sm mb-4">{notice}</p>}
      </section>

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="glass p-6 min-h-[320px]">
          <h3 className="font-display text-lg text-white mb-4">Match confidence</h3>
          {chartData.length === 0 ? (
            <p className="text-pitch-line text-sm">No detections yet — run a scan after protecting a clip.</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" />
                <XAxis dataKey="name" tick={{ fill: "#6b8cae", fontSize: 10 }} />
                <YAxis domain={[0, 100]} tick={{ fill: "#6b8cae", fontSize: 10 }} />
                <Tooltip
                  contentStyle={{ background: "#0f2233", border: "1px solid #1e3a5f" }}
                  labelStyle={{ color: "#00e5a0" }}
                />
                <Bar dataKey="confidence" fill="#00e5a0" radius={[4, 4, 0, 0]} name="%" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </section>

        <section className="glass p-6">
          <h3 className="font-display text-lg text-white mb-2">Piracy hotspots</h3>
          <p className="text-xs text-pitch-line mb-4">Simulated broadcast map — swap for real GeoIP later.</p>
          <div className="relative aspect-[2/1] rounded-lg bg-pitch-950 border border-pitch-line overflow-hidden">
            <svg viewBox="0 0 360 180" className="w-full h-full opacity-90">
              <defs>
                <linearGradient id="ocean" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0a1620" />
                  <stop offset="100%" stopColor="#050a0e" />
                </linearGradient>
              </defs>
              <rect width="360" height="180" fill="url(#ocean)" />
              <path
                d="M40 90 Q90 70 140 85 T240 80 T320 95"
                fill="none"
                stroke="#1e3a5f"
                strokeWidth="0.8"
                opacity="0.5"
              />
              {hotspots.map((p, i) => {
                const x = ((p.lng + 180) / 360) * 360;
                const y = ((90 - p.lat) / 180) * 180;
                const r = 4 + p.intensity * 8;
                return (
                  <g key={i}>
                    <circle cx={x} cy={y} r={r} fill="#00e5a0" opacity={0.15 * p.intensity} />
                    <circle cx={x} cy={y} r={3} fill="#f5c518" opacity={0.9} />
                  </g>
                );
              })}
            </svg>
          </div>
        </section>
      </div>

      <section className="glass p-6 overflow-x-auto">
        <h3 className="font-display text-lg text-white mb-4">Detection feed</h3>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-pitch-accent border-b border-pitch-line">
              <th className="py-2 pr-4">Time</th>
              <th className="py-2 pr-4">Platform</th>
              <th className="py-2 pr-4">Title</th>
              <th className="py-2 pr-4">Confidence</th>
              <th className="py-2">Hamming</th>
            </tr>
          </thead>
          <tbody>
            {detections.length === 0 && (
              <tr>
                <td colSpan={5} className="py-6 text-pitch-line">
                  No rows — high-confidence matches log here (≥85%).
                </td>
              </tr>
            )}
            {detections.map((row) => (
              <tr key={row.id} className="border-b border-pitch-line/40">
                <td className="py-2 pr-4 text-pitch-line whitespace-nowrap">
                  {new Date((row.created_at || 0) * 1000).toLocaleString()}
                </td>
                <td className="py-2 pr-4">{row.platform}</td>
                <td className="py-2 pr-4 max-w-xs truncate">
                  <a href={row.url} className="text-pitch-accent hover:underline" target="_blank" rel="noreferrer">
                    {row.title}
                  </a>
                </td>
                <td className="py-2 pr-4">{row.confidence?.toFixed?.(1) ?? row.confidence}%</td>
                <td className="py-2">{row.hamming_min}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
