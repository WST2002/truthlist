import { Checker } from "@/components/Checker";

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
          Put your real product photo next to the AI store image and your caption. See what changed, which claims
          need proof, and approve corrected text before buyers see it. Fewer &ldquo;rang photo jaisa nahi&rdquo; messages,
          fewer returns.
        </p>
      </header>
      <Checker />
    </main>
  );
}
