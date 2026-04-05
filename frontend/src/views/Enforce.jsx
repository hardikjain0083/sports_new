import { useState } from "react";
import { api } from "../api.js";

export default function Enforce({ contentId, defaultHash }) {
  const [cid, setCid] = useState(contentId || "");
  const [url, setUrl] = useState("");
  const [template, setTemplate] = useState("");
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    setLoading(true);
    setTemplate("");
    try {
      const data = await api("/api/enforce/dmca", {
        method: "POST",
        body: JSON.stringify({ content_id: cid || null, url }),
      });
      setTemplate(data.template || "");
    } catch (e) {
      setTemplate(`Error: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <section className="glass p-6">
        <h2 className="font-display text-2xl text-pitch-accent mb-2">Enforce</h2>
        <p className="text-sm text-pitch-line mb-6">
          Auto-build a DMCA-style notice with hashes and ledger references pulled from your protected
          asset record.
        </p>
        {defaultHash && (
          <p className="text-xs text-pitch-line mb-4">
            Last on-chain hash: <span className="font-mono text-pitch-accent">{defaultHash}</span>
          </p>
        )}
        <label className="block text-xs text-pitch-accent uppercase mb-1">Content ID</label>
        <input
          className="w-full bg-pitch-950 border border-pitch-line rounded-lg px-3 py-2 text-sm mb-4"
          value={cid}
          onChange={(e) => setCid(e.target.value)}
          placeholder="matches database row"
        />
        <label className="block text-xs text-pitch-accent uppercase mb-1">Infringing URL</label>
        <input
          className="w-full bg-pitch-950 border border-pitch-line rounded-lg px-3 py-2 text-sm mb-4"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.youtube.com/watch?v=..."
        />
        <button
          type="button"
          disabled={loading}
          onClick={generate}
          className="px-8 py-2 rounded-lg bg-pitch-gold text-pitch-950 font-bold disabled:opacity-40"
        >
          {loading ? "Generating…" : "Generate takedown draft"}
        </button>
      </section>

      {template && (
        <section className="glass p-6">
          <h3 className="font-display text-lg text-white mb-4">Draft notice</h3>
          <pre className="text-xs text-pitch-line whitespace-pre-wrap font-mono bg-pitch-950 p-4 rounded-lg border border-pitch-line max-h-[480px] overflow-auto">
            {template}
          </pre>
          <button
            type="button"
            className="mt-4 px-4 py-2 rounded-lg bg-pitch-800 border border-pitch-line text-sm"
            onClick={() => navigator.clipboard.writeText(template)}
          >
            Copy to clipboard
          </button>
        </section>
      )}
    </div>
  );
}
