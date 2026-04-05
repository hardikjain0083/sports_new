import { useCallback, useState } from "react";
import { api } from "../api.js";

export default function Upload({ onComplete, lastJob }) {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [meta, setMeta] = useState({
    user_id: "demo_user",
    content_id: "",
    device_fingerprint: "web-demo",
    owner: "Demo Rights Holder",
  });

  const onDrop = useCallback((e) => {
    e.preventDefault();
    const f = e.dataTransfer?.files?.[0];
    if (f) setFile(f);
  }, []);

  const onFile = (e) => {
    const f = e.target.files?.[0];
    if (f) setFile(f);
  };

  const submit = async () => {
    if (!file) {
      setError("Choose an MP4 file (≤10MB for demo).");
      return;
    }
    setError("");
    setLoading(true);
    setResult(null);
    const form = new FormData();
    form.append("video", file);
    form.append(
      "metadata",
      JSON.stringify({
        user_id: meta.user_id,
        timestamp: Math.floor(Date.now() / 1000),
        content_id: meta.content_id || undefined,
        device_fingerprint: meta.device_fingerprint,
        owner: meta.owner,
      })
    );
    try {
      const data = await api("/api/watermark", { method: "POST", body: form });
      setResult(data);
      onComplete?.({
        content_id: data.content_id,
        content_hash_on_chain: data.content_hash_on_chain,
        signature_hex: data.signature_hex,
        watermarked_filename: data.watermarked_filename,
      });
    } catch (err) {
      setError(err.message || "Watermark failed");
    } finally {
      setLoading(false);
    }
  };

  const wmUrl = result
    ? `/api/uploads/${encodeURIComponent(result.watermarked_filename)}`
    : null;

  return (
    <div className="space-y-8">
      <section className="glass p-6 shadow-glow">
        <h2 className="font-display text-2xl text-pitch-accent mb-2">Protect</h2>
        <p className="text-pitch-line text-sm mb-6 max-w-2xl">
          Drop a short MP4. Sentinel embeds a session-linked LSB + DCT payload, registers a SHA-256
          anchor on the local ledger, and samples pHashes every 2s for monitoring.
        </p>

        <div className="grid sm:grid-cols-2 gap-4 mb-6">
          <label className="block text-xs text-pitch-accent uppercase tracking-wider">
            User ID
            <input
              className="mt-1 w-full bg-pitch-950 border border-pitch-line rounded-lg px-3 py-2 text-sm"
              value={meta.user_id}
              onChange={(e) => setMeta({ ...meta, user_id: e.target.value })}
            />
          </label>
          <label className="block text-xs text-pitch-accent uppercase tracking-wider">
            Content ID (optional)
            <input
              className="mt-1 w-full bg-pitch-950 border border-pitch-line rounded-lg px-3 py-2 text-sm"
              placeholder="auto UUID if empty"
              value={meta.content_id}
              onChange={(e) => setMeta({ ...meta, content_id: e.target.value })}
            />
          </label>
          <label className="block text-xs text-pitch-accent uppercase tracking-wider sm:col-span-2">
            Rights owner label
            <input
              className="mt-1 w-full bg-pitch-950 border border-pitch-line rounded-lg px-3 py-2 text-sm"
              value={meta.owner}
              onChange={(e) => setMeta({ ...meta, owner: e.target.value })}
            />
          </label>
        </div>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={onDrop}
          className="border-2 border-dashed border-pitch-accent/40 rounded-xl p-10 text-center bg-pitch-950/50 hover:border-pitch-accent/70 transition-colors"
        >
          <input type="file" accept="video/mp4,video/quicktime,video/webm" onChange={onFile} className="hidden" id="vf" />
          <label htmlFor="vf" className="cursor-pointer text-pitch-accent font-semibold">
            Select video
          </label>
          <p className="text-sm text-pitch-line mt-2">{file ? file.name : "or drag and drop here"}</p>
        </div>

        {error && <p className="text-red-400 text-sm mt-4">{error}</p>}

        <button
          type="button"
          disabled={loading}
          onClick={submit}
          className="mt-6 w-full sm:w-auto px-8 py-3 rounded-lg bg-pitch-accent text-pitch-950 font-bold uppercase tracking-wide disabled:opacity-50"
        >
          {loading ? "Embedding watermark…" : "Generate protection"}
        </button>
        {loading && (
          <p className="text-xs text-pitch-line mt-3">
            Processing may take 30–60s on laptop CPUs for longer clips.
          </p>
        )}
      </section>

      {result && (
        <section className="grid lg:grid-cols-2 gap-6">
          <div className="glass p-6">
            <h3 className="font-display text-xl text-white mb-4">Difference heatmap</h3>
            <p className="text-xs text-pitch-line mb-4">Frame 0 — amplified residual (Jet colormap)</p>
            {result.heatmap_base64 ? (
              <img
                src={`data:image/png;base64,${result.heatmap_base64}`}
                alt="Watermark residual heatmap"
                className="w-full rounded-lg border border-pitch-line"
              />
            ) : (
              <p className="text-pitch-line text-sm">Heatmap unavailable for this resolution.</p>
            )}
          </div>
          <div className="glass p-6 space-y-3 text-sm">
            <h3 className="font-display text-xl text-pitch-accent mb-2">Extraction key</h3>
            <p className="text-pitch-line break-all">
              <span className="text-pitch-accent">signature_hex:</span> {result.signature_hex}
            </p>
            <p className="text-pitch-line break-all">
              <span className="text-pitch-accent">verification_hash:</span> {result.verification_hash}
            </p>
            <p className="text-pitch-line break-all">
              <span className="text-pitch-accent">content_id:</span> {result.content_id}
            </p>
            <p className="text-pitch-line break-all">
              <span className="text-pitch-accent">ledger block:</span> #{result.block?.index} —{" "}
              {result.block?.block_hash?.slice(0, 24)}…
            </p>
            {wmUrl && (
              <a
                href={wmUrl}
                download
                className="inline-block mt-4 px-4 py-2 rounded-lg bg-pitch-800 border border-pitch-accent text-pitch-accent font-semibold"
              >
                Download watermarked MP4
              </a>
            )}
          </div>
        </section>
      )}

      {lastJob && !result && (
        <p className="text-xs text-pitch-line">
          Last protected content: <span className="text-pitch-accent">{lastJob.content_id}</span>
        </p>
      )}
    </div>
  );
}
