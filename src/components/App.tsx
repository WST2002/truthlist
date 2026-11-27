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
          <button
            type="button"
            onClick={() => setLang(lang === "en" ? "hi" : "en")}
            aria-label={t("langToggleLabel")}
            className="rounded-full border border-line bg-card px-3 py-1 text-sm font-medium transition hover:border-accent"
          >
            {t("langToggle")}
          </button>
        </div>
        <h1 className="mt-2 text-3xl font-bold leading-tight sm:text-4xl">
          {t("heroA")}
          <br />
          {t("heroB")}
        </h1>
        <p className="mt-3 max-w-2xl text-base text-muted">{t("heroSub")}</p>
        <ol className="mt-6 grid gap-3 sm:grid-cols-3">
          {steps.map((s) => (
            <li key={s.n} className="rounded-xl border border-line bg-card p-4">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-accent text-sm font-bold text-white">{s.n}</span>
              <h2 className="mt-2 font-semibold">{s.title}</h2>
              <p className="mt-1 text-sm text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </header>
      <Checker />
      <footer className="mt-12 border-t border-line pt-6 text-sm text-muted">{t("footer")}</footer>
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
