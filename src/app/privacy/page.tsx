import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy policy · TruthList" };

export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 text-base leading-relaxed">
      <h1 className="text-2xl font-semibold">Privacy policy</h1>
      <p className="mt-1 text-sm text-muted">Last updated 29 November 2026</p>

      <h2 className="mt-6 text-lg font-semibold">What TruthList does with your data</h2>
      <p className="mt-2">TruthList checks a product listing against the seller&apos;s real photo, and helps answer customer messages. We only use what you give us, only to do that check, and we keep no account of you.</p>

      <h2 className="mt-6 text-lg font-semibold">Website</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>The photos, caption and facts you add are sent to Google&apos;s Gemini API to run the check, and the result is sent back to your browser. We do not store them on our servers.</li>
        <li>Customer messages and voice notes you paste or upload are sent to the Gemini API in the same way, only to group them and suggest a fix and a reply.</li>
        <li>Your recent checks are saved only in your own browser (local storage). You can remove them with the Clear button.</li>
      </ul>

      <h2 className="mt-6 text-lg font-semibold">Telegram and WhatsApp bots</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>Messages and voice notes you send to the bot are sent to the Gemini API to understand them and write a reply.</li>
        <li>On Telegram, your current listing is kept in the chat&apos;s pinned message. On WhatsApp, it is kept in the server&apos;s memory only until the server restarts.</li>
        <li>We do not sell or share your messages, and we do not use them for advertising.</li>
      </ul>

      <h2 className="mt-6 text-lg font-semibold">Third parties</h2>
      <p className="mt-2">The app runs on Vercel. AI checks use the Google Gemini API. The bots use the Telegram Bot API and the WhatsApp Cloud API by Meta. Each handles data under its own privacy policy.</p>

      <h2 className="mt-6 text-lg font-semibold">Deleting your data</h2>
      <p className="mt-2">We keep no copy of your photos or messages. To remove recent checks, use Clear on the website. To stop the bot, delete the chat. For any question, email <a className="underline" href="mailto:tripathiwageesha2002@gmail.com">tripathiwageesha2002@gmail.com</a>.</p>
    </main>
  );
}
