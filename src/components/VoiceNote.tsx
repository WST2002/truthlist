"use client";

import { useRef, useState } from "react";
import { whatsappLink } from "@/lib/report";
import type { VoiceResult } from "@/lib/voice";
import { WhatsAppIcon } from "./ComplaintsPanel";
import { useLang } from "./LangContext";
import { friendlyError } from "@/lib/errors";

type Heard = { result: VoiceResult; lines: string[]; cached: boolean };
const MAX_SECONDS = 60;

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(new Error("Could not read the voice note."));
    r.readAsDataURL(blob);
  });
}

export function VoiceNote({ listing, sampleId }: { listing: string; sampleId?: string }) {
  const { t, lang } = useLang();
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [heard, setHeard] = useState<Heard | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function send(blob: Blob, sample = false) {
    setBusy(true); setError(""); setHeard(null);
    setAudioUrl(URL.createObjectURL(blob));
    try {
      if (sample && sampleId) {
        const cached = await fetch(`/samples/results/${sampleId}-voice.json`);
        if (cached.ok) { const j = await cached.json(); setHeard({ result: j.result, lines: j.lines, cached: true }); return; }
      }
      if (blob.size > 2_800_000) throw new Error(t("voiceTooLong"));
      const res = await fetch("/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listing, audio: { mimeType: blob.type || "audio/ogg", data: await toBase64(blob) } }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Something went wrong.");
      setHeard({ result: j.result, lines: j.lines, cached: false });
    } catch (e) {
      setError(friendlyError(e, t("offline")));
    } finally {
      setBusy(false);
    }
  }

  async function startRecording() {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (timer.current) clearTimeout(timer.current);
        setRecording(false);
        send(new Blob(chunks, { type: rec.mimeType || "audio/webm" }));
      };
      recorder.current = rec;
      rec.start();
      setRecording(true);
      timer.current = setTimeout(() => rec.state === "recording" && rec.stop(), MAX_SECONDS * 1000);
    } catch {
      setError(t("voiceMicError"));
    }
  }

  async function trySample() {
    const res = await fetch("/samples/voice-note.mp3");
    send(await res.blob(), true);
  }

  function speak(text: string) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "hi-IN";
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  }

  const r = heard?.result;
  const line = r?.linked_line ? heard?.lines[r.linked_line - 1] : null;

  return (
    <section aria-labelledby="voice" className="rounded-2xl border border-line bg-card p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-accent">{t("afterSale")}</p>
      <h2 id="voice" className="mt-1 text-lg font-semibold">{t("voiceTitle")}</h2>
      <p className="mt-1 text-sm text-muted">{t("voiceText")}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {recording ? (
          <button type="button" onClick={() => recorder.current?.stop()} className="inline-flex items-center gap-2 rounded-xl bg-warn px-4 py-2.5 font-semibold text-white">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-white" aria-hidden /> {t("voiceStop")}
          </button>
        ) : (
          <button type="button" onClick={startRecording} disabled={busy} className="rounded-xl bg-accent px-4 py-2.5 font-semibold text-white transition hover:bg-accent-dark disabled:opacity-60">
            🎤 {t("voiceRecord")}
          </button>
        )}
        <label className="cursor-pointer rounded-xl border border-line px-4 py-2.5 font-semibold transition hover:border-accent">
          {t("voiceUpload")}
          <input type="file" accept="audio/*,.opus,.ogg,.m4a" className="sr-only" onChange={(e) => e.target.files?.[0] && send(e.target.files[0])} />
        </label>
        {sampleId && (
          <button type="button" onClick={trySample} disabled={busy || recording} className="rounded-xl border border-line px-4 py-2.5 font-semibold transition hover:border-accent disabled:opacity-60">
            {t("voiceSample")}
          </button>
        )}
      </div>
      {sampleId && <p className="mt-1 text-xs text-muted">{t("voiceSampleNote")}</p>}
      {busy && <p className="mt-3 animate-pulse text-sm" aria-live="polite">{t("voiceListening")}</p>}
      {error && <p role="alert" className="mt-3 rounded-lg bg-warn-soft p-3 text-sm text-warn">{error}</p>}
      {audioUrl && !recording && <audio controls src={audioUrl} className="mt-3 w-full" />}

      {r && (
        <div className="mt-4 space-y-2 rounded-xl border border-warn/40 bg-warn-soft/40 p-4 text-sm" aria-live="polite">
          <p><span className="font-medium">{t("voiceHeard")}:</span> <span className="italic">&ldquo;{r.transcript}&rdquo;</span></p>
          {lang === "en" && <p><span className="font-medium">{t("voiceMeaning")}:</span> {r.english}</p>}
          {line && <p>{t("linkedLine")} <mark className="rounded bg-amber-100 px-1">{line}</mark></p>}
          {r.suggested_fix && <p><span className="font-medium">{t("suggestedFix")}</span> {r.suggested_fix}</p>}
          {r.customer_reply && (
            <div className="rounded-lg border border-line bg-card p-3">
              <p className="font-medium">{t("replyOneTitle")}</p>
              <p className="mt-1 rounded-lg bg-[#e7f9ee] p-2">{r.customer_reply}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <a href={whatsappLink(r.customer_reply)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-[#1a7f43] px-3 py-1.5 font-semibold text-white transition hover:bg-[#156a37]">
                  <WhatsAppIcon /> {t("replyWhatsApp")}
                </a>
                <button type="button" onClick={() => speak(r.customer_reply)} className="rounded-lg border border-line px-3 py-1.5 font-semibold transition hover:border-accent">
                  🔊 {t("voiceListen")}
                </button>
              </div>
            </div>
          )}
          <p className="text-xs text-muted">{(heard?.cached ? t("savedSample") : t("liveNow")).replace(/^ · /, "")}</p>
        </div>
      )}
    </section>
  );
}
