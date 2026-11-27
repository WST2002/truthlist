import { Checker } from "@/components/Checker";

const STEPS = [
  { n: "1", title: "Verify before you post", text: "Real photo vs AI image: shade, print and invented parts. Caption claims like “pure cotton” need proof." },
  { n: "2", title: "Fix with one tap", text: "Accept, edit or keep each point. Corrected text uses only what your real photo shows." },
  { n: "3", title: "Learn from customers", text: "Paste DMs in Hinglish. See which listing line they point to, and fix the next listing." },
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-12">
      <header className="mb-8">
        <p className="text-sm font-semibold text-accent">TruthList</p>
        <h1 className="mt-2 text-3xl font-bold leading-tight sm:text-4xl">
          AI can make a listing beautiful.
          <br />
          TruthList checks that it matches the product.
        </h1>
        <p className="mt-3 max-w-2xl text-base text-muted">
          For small Instagram and WhatsApp sellers who make store images with AI. Catch what changed before buyers do:
          fewer &ldquo;rang photo jaisa nahi&rdquo; messages, fewer returns.
        </p>
        <ol className="mt-6 grid gap-3 sm:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="rounded-xl border border-line bg-card p-4">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-accent text-sm font-bold text-white">{s.n}</span>
              <h2 className="mt-2 font-semibold">{s.title}</h2>
              <p className="mt-1 text-sm text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </header>
      <Checker />
      <footer className="mt-12 border-t border-line pt-6 text-sm text-muted">
        Sample photos: real products (Unsplash licence) and the AI store images made from them. Customer messages in the samples are written for the demo.
      </footer>
    </main>
  );
}
