"use client";

import { Checker } from "./Checker";
import { LangProvider, useLang } from "./LangContext";

function Page() {
  const { lang, setLang, t } = useLang();
  const steps = [
    { n: "1", title: t("step1Title"), text: t("step1Text") },
    { n: "2", title: t("step2Title"), text: t("step2Text") },
    { n: "3", title: t("step3Title"), text: t("step3Text") },
  ];
  return (
    <main lang={lang === "hi" ? "hi-Latn" : "en"} className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-12">
      <header className="mb-8">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-accent">TruthList</p>
          <label className="flex items-center gap-2 rounded-full border border-line bg-card py-1 pl-3 pr-1 text-sm shadow-sm transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/40 hover:border-accent">
            <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-accent">
              <circle cx="12" cy="12" r="10" />
              <path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20" />
            </svg>
            <span className="text-muted">{t("languageLabel")}</span>
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value === "hi" ? "hi" : "en")}
              className="cursor-pointer rounded-full bg-transparent py-1 pr-2 font-medium outline-none"
            >
              <option value="en">English</option>
              <option value="hi">Hinglish</option>
            </select>
          </label>
        </div>
        <h1 className="mt-2 text-3xl font-bold leading-tight sm:text-4xl">
          {t("heroA")}
          <br />
          {t("heroB")}
        </h1>
        <p className="mt-3 max-w-2xl text-base text-muted">{t("heroSub")}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a href="#samples-section" className="rounded-xl bg-accent px-5 py-3 text-base font-semibold text-white transition hover:bg-accent-dark">{t("ctaSample")} ↓</a>
          <a href="#own-section" className="rounded-xl border border-line bg-card px-5 py-3 text-base font-semibold transition hover:border-accent">{t("ctaOwn")} ↓</a>
        </div>
        <ol className="mt-6 grid gap-2 sm:grid-cols-3 sm:gap-3">
          {steps.map((s) => (
            <li key={s.n} className="flex gap-3 rounded-xl border border-line bg-card p-3 sm:block sm:p-4">
              <span className="inline-flex h-7 w-7 flex-none items-center justify-center rounded-full bg-accent text-sm font-bold text-white">{s.n}</span>
              <div>
                <h2 className="font-semibold sm:mt-2">{s.title}</h2>
                <p className="mt-0.5 text-sm text-muted sm:mt-1">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </header>
      <Checker />
      <footer className="mt-12 border-t border-line pt-6 text-sm text-muted">{t("footer")} · <a className="underline" href="/privacy">{t("privacyLink")}</a></footer>
    </main>
  );
}

export function App() {
  return (
    <LangProvider>
      <Page />
    </LangProvider>
  );
}
