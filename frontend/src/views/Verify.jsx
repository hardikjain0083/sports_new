import { useState } from "react";
import { api } from "../api.js";

export default function Verify({ defaultHash }) {
  const [hash, setHash] = useState(defaultHash || "");
  const [chain, setChain] = useState(null);
  const [cert, setCert] = useState(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const verify = async () => {
    setErr("");
    setCert(null);
    setLoading(true);
    try {
      const [v, c] = await Promise.all([
        api(`/api/verify?hash=${encodeURIComponent(hash)}`),
        api("/api/chain/verify"),
      ]);
      setChain(c);
      if (v.registered) setCert(v);
      else setErr(v.message || "Not found");
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <section className="glass p-6">
        <h2 className="font-display text-2xl text-pitch-accent mb-2">Verify</h2>
        <p className="text-sm text-pitch-line mb-6">
          Look up the watermarked file&apos;s SHA-256 content hash on the append-only JSON ledger.
          Full chain integrity is checked in under a second locally.
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            className="flex-1 bg-pitch-950 border border-pitch-line rounded-lg px-3 py-2 text-sm font-mono"
            placeholder="content SHA-256"
            value={hash}
            onChange={(e) => setHash(e.target.value)}
          />
          <button
            type="button"
            disabled={loading || !hash}
            onClick={verify}
            className="px-8 py-2 rounded-lg bg-pitch-accent text-pitch-950 font-bold disabled:opacity-40"
          >
            {loading ? "Verifying…" : "Verify authenticity"}
          </button>
        </div>
        {err && <p className="text-amber-300 text-sm mt-4">{err}</p>}
        {chain && (
          <p className="text-xs text-pitch-line mt-4">
            Chain length {chain.length} — {chain.valid ? "integrity OK" : "INVALID"} ({chain.message})
          </p>
        )}
      </section>

      {cert?.certificate && (
        <section className="glass p-8 border-2 border-pitch-accent/40 shadow-glow">
          <p className="text-pitch-accent text-xs font-bold tracking-widest uppercase mb-2">
            Ownership certificate
          </p>
          <h3 className="font-display text-3xl text-white mb-6">Verified on Sentinel Ledger</h3>
          <dl className="grid gap-3 text-sm">
            <div className="flex justify-between gap-4 border-b border-pitch-line/50 pb-2">
              <dt className="text-pitch-line">Owner</dt>
              <dd className="font-semibold text-right">{cert.certificate.owner}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-pitch-line/50 pb-2">
              <dt className="text-pitch-line">Registered (Unix)</dt>
              <dd className="font-mono text-right">{cert.certificate.timestamp}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-pitch-line/50 pb-2">
              <dt className="text-pitch-line">Block index</dt>
              <dd className="font-mono text-right">#{cert.certificate.block_index}</dd>
            </div>
            <div className="border-b border-pitch-line/50 pb-2">
              <dt className="text-pitch-line mb-1">Content hash</dt>
              <dd className="font-mono text-xs break-all text-pitch-accent">{cert.certificate.content_hash}</dd>
            </div>
            <div>
              <dt className="text-pitch-line mb-1">Block hash</dt>
              <dd className="font-mono text-xs break-all">{cert.certificate.block_hash}</dd>
            </div>
          </dl>
          <p className="text-xs text-pitch-line mt-6">
            For public GitHub anchoring, commit <code className="text-pitch-accent">ledger/chain.json</code> after
            each registration in production.
          </p>
        </section>
      )}
    </div>
  );
}
