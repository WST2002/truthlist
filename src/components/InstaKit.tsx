"use client";

import { useState } from "react";
import type { PreparedImage } from "@/lib/image-client";
import { hashtagsLine, type InstaPost } from "@/lib/insta";
import { drawPostCard } from "@/lib/post-card";
import { useLang } from "./LangContext";
import { friendlyError } from "@/lib/errors";

export function InstaKit({ text, photo, shade }: { text: string; photo: PreparedImage; shade: { name: string; hex: string } | null }) {
  const { t, lang } = useLang();
  const [post, setPost] = useState<InstaPost | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [card, setCard] = useState<string | null>(null);

  async function writeCaption() {
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/insta", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ approved: text, lang }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Something went wrong.");
      setPost(j.post);
    } catch (e) {
      setError(friendlyError(e, t("offline")));
    } finally {
      setBusy(false);
    }
  }

  const full = post ? `${post.caption}\n\n${hashtagsLine(post.hashtags)}` : "";

  async function copy() {
    try {
      await navigator.clipboard.writeText(full);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  function makeCard() {
    setCard(drawPostCard({ photo, text, shade, badge: t("postBadge"), footer: t("postFooter") }));
  }

  return (
    <div className="rounded-lg border border-line bg-card p-3">
      <p className="font-semibold">{t("instaTitle")}</p>
      <p className="mt-0.5 text-xs text-muted">{t("instaText")}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={writeCaption} disabled={busy} className="rounded-lg bg-gradient-to-r from-[#b4237a] to-[#d4561c] px-3 py-1.5 font-semibold text-white disabled:opacity-60">
          {busy ? t("instaWriting") : t("instaCaptionBtn")}
        </button>
        <button type="button" onClick={makeCard} className="rounded-lg border border-line px-3 py-1.5 font-semibold transition hover:border-accent">
          {t("postCardBtn")}
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-warn">{error}</p>}
      {post && (
        <div className="mt-3">
          <p className="whitespace-pre-line rounded-lg bg-paper p-3 text-sm">{full}</p>
          <button type="button" onClick={copy} className="mt-2 rounded-lg border border-line px-3 py-1.5 text-sm font-semibold hover:border-accent">
            {copied ? t("copied") : t("instaCopy")}
          </button>
        </div>
      )}
      {card && (
        <div className="mt-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={card} alt={t("postCardAlt")} className="w-full max-w-xs rounded-lg border border-line" />
          <a href={card} download="truthlist-post.png" className="mt-2 inline-block rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-white">
            {t("postDownload")}
          </a>
        </div>
      )}
    </div>
  );
}
