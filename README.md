# TruthList

**AI can make a listing beautiful. TruthList checks that it matches the product.**

Live: **[truthlist.vercel.app](https://truthlist.vercel.app)** (no login; tap a sample listing to see it work in seconds)

Demo video (2:55): **[youtu.be/joF88nJgiTU](https://youtu.be/joF88nJgiTU)**

Built in the Code to Cart buildathon: first commit 28 Nov 2026, 00:01 IST.

## How to use it (2 minutes)

**Try a sample first (instant)**
1. Open https://truthlist.vercel.app on your phone or laptop.
2. Under **Try a sample listing**, tap **Shirt dress**.
3. Read the result: the shade changed (real grey-green vs AI dusty blue, fabric shown side by side) and "Pure cotton" / "True to size" have no proof yet.
4. For each point, tap **Fix it**, **I'll edit** or **Keep as is**, then tap **Approve listing**.
5. Tap **Copy**, **Share on WhatsApp**, or **Write Instagram caption** and **Make post image**.
6. Scroll to **What are customers telling you?** and tap **Group the messages**, then try **Try a sample voice note**.
7. Switch to **Hinglish** from the Language menu at the top right.

**Check your own listing**
1. Tap **Check my listing**.
2. Add the **real photo** you took and the **AI store image**, type the **caption**, and add any facts you can prove (fabric label, size chart).
3. Tap **Check this listing** and wait up to a minute.
4. Decide on each point, approve, and share.

**Use the Telegram bot**
1. Open **https://t.me/TruthListCheck_Bot** and tap **Start**.
2. Send your listing: `/listing Pure cotton kurti, true to size, sky blue with white flowers`
3. Forward a customer's message or voice note, for example "Didi kurti bahut tight hai".
4. The bot replies with what the customer said, the listing words it points to, a fix and a reply to send.
5. Tap **Apply this fix to my listing** to update your pinned listing.

## The problem

Small Instagram and WhatsApp sellers now turn a plain phone photo into a polished store image with AI. The image looks great, but it does not always show the product they will ship: the shade drifts, prints get redrawn, and parts the real photo never showed (a hem, the full length, the back) get invented. Captions add claims like "pure cotton" or "true to size" that nobody checked.

Then the messages arrive: *"rang photo jaisa nahi"*, *"bahut tight hai"*. Parcels come back, and the seller has no idea which line of the listing caused it.

- Poor product data costs Indian e-commerce about ₹5,000 crore a year, with about ₹1,900 crore in return-related costs (GS1 India and Kanvic, Feb 2026).
- In my own test, 19 real product photos turned into AI store images with the instruction "keep it the same product" came back changed in **8 of 19** cases (7 redrawn prints, 4 invented parts, 3 shade shifts; some had more than one).

## What TruthList does

TruthList is the check step after any AI listing tool: the tool creates the store image and caption, TruthList verifies them against the real product, and the seller approves what goes live.

**Before the sale: verify**
1. The seller adds the real phone photo, the AI store image and the caption (plus any facts they can prove, such as the fabric label or a size chart).
2. Gemini describes the product in each image and lists only the differences a buyer would notice. Anything the AI image shows that the real photo cannot (a cropped hem, a hidden back) is marked *not in the real photo*.
3. A colour check measures the product's main colours in both images (CIEDE2000 in Lab) and flags a shade change, with fabric crops side by side as evidence.
4. Every caption claim is sorted into *visible* (colour, print, sleeves) or *needs proof* (fabric, fit). Claims without proof are marked *claim without evidence*, never "false".
5. TruthList writes corrected listing text using only what the real photo shows and the facts given, with the real shade named (for example "grey-green", not the AI image's "blue"). The seller decides on each item (Fix it / I'll edit / Keep as is) and approves the final text. *Keep* never turns a problem into a pass.
6. After approval, a re-check shows which flagged claims are gone and which the seller chose to keep. The listing can be shared on WhatsApp in one tap, and TruthList writes an Instagram caption from the approved text only and makes a square post image with the real photo, a "Real photo" badge and the true shade.

**After the sale: learn**
7. Paste customer DMs in Hinglish, Hindi or English. TruthList groups them, shows an original quote for each group and the listing words they most likely point to ("5 of 15 messages: runs small, likely linked to *True to size*"), suggests a fix to accept, and writes a short reply in the customers' own language that opens in WhatsApp with one tap. Delivery problems and praise are kept apart.
8. Got a voice note? Record it in the browser or upload the WhatsApp voice note. TruthList listens, tells you what the customer said and which listing words it points to, suggests a fix and a reply (WhatsApp or read aloud).

**On Telegram**
9. Sellers forward a customer's voice note or message to the TruthList bot. It replies with what the customer said, the issue, the listing line it most likely points to and a fix. On Telegram (@TruthListCheck_Bot) the current listing is kept in the chat's pinned message (`/listing your caption`), so the bot needs no database. Each answer with a fix has an *Apply this fix to my listing* button: TruthList rewrites the pinned listing with only that fix and shows before and after. The same message flow is also built for WhatsApp on the Cloud API (webhook route `/api/whatsapp`); it goes live there once Meta approves the business account.

**What could this save you?**
10. A small calculator turns the seller's own orders, return rate and cost per return (about Rs 561 per returned COD order, Razorpay) into a monthly estimate, clearly labelled as a worked example.

## Honest by design

TruthList is about listings that tell the truth, so its own answers follow the same rule:
- It does not make up details. When a fix needs a detail the seller has not given (a strap length, a chest size), the new listing gets a placeholder like **[add strap length]** and the seller is asked to fill it.
- A claim without proof is called "no proof yet", never false, and a complaint is "likely linked" to a listing line, never "caused by" it.
- A typed customer message is shown exactly as written. A message that is not about the product (a greeting, a test) gets a plain "this does not look like a customer message" instead of a made-up complaint.
- Replies to customers offer an exchange or refund as per the shop policy, never a promise the seller has not made.
- The seller decides every change: Fix it, I'll edit or Keep as is.

## Why two checks

In my test, image comparison by a vision model alone missed shade changes under warm shop lighting; a colour measurement on the product pixels flagged them. Calibrated on my test set with Gemini product boxes: changed shades measured 9 to 16, unchanged ones 3 to 5, so TruthList asks the seller to confirm the shade from 8 upwards.

## How it is built

| Part | Choice |
|---|---|
| App | Next.js (App Router), TypeScript, Tailwind, on Vercel |
| AI | Gemini via `@google/genai`, one request per check with a fixed JSON schema (validated with zod); model chain 3.8 Flash → 3.7 Flash → 3.6 Flash → 3.5 Flash → 3.5 Flash-Lite with a time limit per model |
| Colour check | In the browser with culori: product box from Gemini, skin-like pixels removed, k-means (k = 3) in Lab, matched clusters, weighted CIEDE2000 |
| Photos | Resized in the browser (EXIF rotation applied) so uploads stay small |
| Telegram | Webhook route that checks Telegram's secret header, answers at once and does the AI work after the response; voice notes (OGG/Opus) go straight to Gemini as audio |
| Samples | Real product photos (Unsplash licence) with the AI store images made from them, and saved real check results so the demo works even when the AI is busy; the customer messages in the samples are written for the demo |

## Run it locally

```bash
npm install
echo "GEMINI_API_KEY=your-key" > .env.local
npm run dev
```

Tests:

```bash
npm test                   # unit + saved-sample regression tests
npm run e2e                # end-to-end + accessibility tests (desktop and phone) against the live site
LIVE=1 npm run test:live   # calls Gemini on sample listings and a Hinglish message
```

---

Made by **Wageesha Tripathi** · [LinkedIn](https://www.linkedin.com/in/wst2002/) · [Email](mailto:tripathiwageesha2002@gmail.com) · [GitHub](https://github.com/WST2002)
