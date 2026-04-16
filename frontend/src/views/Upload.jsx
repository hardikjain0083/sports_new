import { useCallback, useState } from "react";
import { UploadCloud, CheckCircle2, AlertCircle, Play, FileVideo, Activity, ShieldCheck } from "lucide-react";
import { api } from "../api.js";
import { LineChart, Line, ResponsiveContainer, YAxis } from "recharts";

export default function Upload({ onComplete, lastJob }) {
  const [file, setFile] = useState(null);
  const [textMode, setTextMode] = useState(false);
  const [textContent, setTextContent] = useState("");
  const [mediaType, setMediaType] = useState("video"); // video, image, text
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

  const submit = async () => {
    if (mediaType !== "text" && !file) {
      setError("Choose a file to protect.");
      return;
    }
    if (mediaType === "text" && !textContent.trim()) {
      setError("Enter text content to protect.");
      return;
    }
    setError("");
    setLoading(true);
    setResult(null);
    const form = new FormData();
    form.append("type", mediaType);
    
    if (mediaType === "text") {
        form.append("text_content", textContent);
    } else if (mediaType === "image") {
        form.append("image", file);
    } else {
        form.append("video", file);
    }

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
      const data = await api("/api/protect", { method: "POST", body: form });
      setResult(data);
      onComplete?.(data);
    } catch (err) {
      setError(err.message || "Protection failed");
    } finally {
      setLoading(false);
    }
  };

  const chartData = result?.motion_curve?.map((v, i) => ({ frame: i, motion: v })) || [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <section className="glass p-8 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-400 to-cyan-500"></div>
        <div className="flex items-center gap-4 mb-6">
          <div className="p-3 bg-white/5 rounded-xl border border-white/10">
            <ShieldCheck size={28} className="text-emerald-400" />
          </div>
          <div>
            <h2 className="font-display text-3xl text-white">Protect Asset</h2>
            <p className="text-pitch-line text-sm mt-1">
              Upload footage. Sentinel injects DCT layer and calculates Action-Aware AI Keyframes.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-6 mb-8">
          <label className="block text-xs font-semibold text-pitch-line uppercase tracking-wider">
            User ID
            <input
              className="mt-2 w-full bg-pitch-950/50 backdrop-blur border border-white/10 focus:border-emerald-500/50 rounded-xl px-4 py-3 text-sm text-white outline-none transition-all"
              value={meta.user_id}
              onChange={(e) => setMeta({ ...meta, user_id: e.target.value })}
            />
          </label>
          <label className="block text-xs font-semibold text-pitch-line uppercase tracking-wider">
            Content ID <span className="opacity-50 lowercase">(optional)</span>
            <input
              className="mt-2 w-full bg-pitch-950/50 backdrop-blur border border-white/10 focus:border-emerald-500/50 rounded-xl px-4 py-3 text-sm text-white outline-none transition-all"
              placeholder="Auto-generated UUID"
              value={meta.content_id}
              onChange={(e) => setMeta({ ...meta, content_id: e.target.value })}
            />
          </label>
          <label className="block text-xs font-semibold text-pitch-line uppercase tracking-wider sm:col-span-2">
            Asset Owner Label
            <input
              className="mt-2 w-full bg-pitch-950/50 backdrop-blur border border-white/10 focus:border-emerald-500/50 rounded-xl px-4 py-3 text-sm text-white outline-none transition-all"
              value={meta.owner}
              onChange={(e) => setMeta({ ...meta, owner: e.target.value })}
            />
          </label>
        </div>

        {/* Tab Selection */}
        <div className="flex gap-4 mb-4">
          <button onClick={() => setMediaType("video")} className={`px-4 py-2 rounded-lg font-bold text-xs uppercase ${mediaType === 'video' ? 'bg-emerald-500 text-white' : 'bg-white/10 text-pitch-line hover:bg-white/20'}`}>Video Asset</button>
          <button onClick={() => setMediaType("image")} className={`px-4 py-2 rounded-lg font-bold text-xs uppercase ${mediaType === 'image' ? 'bg-emerald-500 text-white' : 'bg-white/10 text-pitch-line hover:bg-white/20'}`}>Image Asset</button>
          <button onClick={() => setMediaType("text")} className={`px-4 py-2 rounded-lg font-bold text-xs uppercase ${mediaType === 'text' ? 'bg-emerald-500 text-white' : 'bg-white/10 text-pitch-line hover:bg-white/20'}`}>Article / Text</button>
        </div>

        {mediaType === "text" ? (
          <textarea
            className="w-full h-48 bg-pitch-950/50 backdrop-blur border border-white/10 focus:border-emerald-500/50 rounded-2xl p-6 text-white outline-none transition-all resize-none"
            placeholder="Paste your original sports journalism article, blog post, or social media text here..."
            value={textContent}
            onChange={(e) => setTextContent(e.target.value)}
          />
        ) : (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={onDrop}
            className={`border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-300 ${
              file ? "border-emerald-500/50 bg-emerald-500/5" : "border-white/10 bg-white/5 hover:border-emerald-500/30 hover:bg-white/10"
            }`}
          >
            <input type="file" accept={mediaType === "video" ? "video/mp4" : "image/jpeg, image/png"} onChange={(e) => setFile(e.target.files?.[0])} className="hidden" id="vf" />
            <label htmlFor="vf" className="cursor-pointer flex flex-col items-center gap-4">
              {file ? (
                <FileVideo size={48} className="text-emerald-400 animate-pulse-slow" />
              ) : (
                <UploadCloud size={48} className="text-pitch-line" />
              )}
              <div>
                <span className="text-white font-semibold text-lg">{file ? file.name : "Select media file"}</span>
                <p className="text-sm text-pitch-line mt-1">{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB ready to process` : `Drag and drop ${mediaType === "video" ? "MP4" : "Image"} here`}</p>
              </div>
            </label>
          </div>
        )}

        {error && (
          <div className="mt-6 flex items-center gap-2 text-red-400 bg-red-400/10 p-4 rounded-xl border border-red-400/20">
            <AlertCircle size={18} />
            <span className="text-sm font-medium">{error}</span>
          </div>
        )}

        <button
          type="button"
          disabled={loading || (mediaType !== "text" && !file) || (mediaType === "text" && !textContent.trim())}
          onClick={submit}
          className="mt-8 w-full group relative overflow-hidden rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-8 py-4 text-white font-bold uppercase tracking-widest disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:shadow-[0_0_40px_rgba(16,185,129,0.3)]"
        >
          <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
          <span className="relative flex items-center justify-center gap-3">
            {loading ? (
              <><Activity className="animate-spin" size={20} /> ANALYZING ACTION & EMBEDDING WATERMARK...</>
            ) : (
              <><Play size={20} /> GENERATE PROTECTION</>
            )}
          </span>
        </button>
      </section>

      {result && (
        <section className="grid lg:grid-cols-2 gap-6 animate-in slide-in-from-bottom-8 duration-700">
          <div className="glass-panel p-6">
            <div className="flex items-center gap-3 mb-4">
              <Activity className="text-cyan-400" size={20} />
              <h3 className="font-display text-xl text-white">AI Neural Embeddings</h3>
            </div>
            <p className="text-xs text-pitch-line mb-6">
              Extracted Deep Learning 384D Vector (MiniLM / MobileNetV2) mapping.
            </p>
            <div className="h-48 w-full bg-pitch-950/30 rounded-xl border border-white/5 p-4 relative overflow-hidden flex items-center justify-center">
             <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
              {result.ai_vector_preview ? (
                  <div className="flex gap-2 flex-wrap text-emerald-400 font-mono text-xs opacity-70">
                      [{result.ai_vector_preview.map((v, i) => <span key={i}>{v.toFixed(4)},</span>)} ...]
                  </div>
              ) : (
                  <span className="text-white">Video Mode (Legacy) Preserved</span>
              )}
            </div>
          </div>

          <div className="glass-panel p-6 flex flex-col justify-between">
            <div>
               <div className="flex items-center gap-3 mb-2">
                 <CheckCircle2 className="text-emerald-400" size={20} />
                 <h3 className="font-display text-xl text-emerald-400">Web3 Registration Proof</h3>
               </div>
               
               <div className="bg-pitch-950/80 rounded-lg p-5 font-mono text-xs text-pitch-line break-all border border-white/5 shadow-inner mt-4 overflow-y-auto max-h-48">
                 <div className="mb-3"><span className="text-cyan-400 font-bold">CONTENT_HASH:</span> <br/>{result.content_hash}</div>
                 <div className="mb-3"><span className="text-emerald-400 font-bold">WEB3_ROUTER_SIGNATURE:</span> <br/>{result.web3_receipt?.web3_signature}</div>
                 <div><span className="text-emerald-400 font-bold">L2_STATE_PAYLOAD:</span> <br/>{result.web3_receipt?.payload}</div>
               </div>
            </div>

            {mediaType === "video" && result.watermarked_filename && (
              <a
                href={`/api/uploads/${encodeURIComponent(result.watermarked_filename)}`}
                download
                className="mt-6 flex items-center justify-center gap-2 w-full px-4 py-4 rounded-xl bg-pitch-800 hover:bg-pitch-700 border border-white/10 text-white font-semibold transition-all group"
              >
                <UploadCloud size={18} className="group-hover:-translate-y-1 transition-transform" /> Download Protected Asset
              </a>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
