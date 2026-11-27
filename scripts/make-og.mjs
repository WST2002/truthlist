// Builds the link preview image (public share card) from the shirt dress sample.
// usage: node scripts/make-og.mjs
import sharp from "sharp";

const W = 1200, H = 630;
const thumb = (f) => sharp(f).resize({ width: 250, height: 400, fit: "cover", position: "top" }).png().toBuffer();
const [real, ai] = await Promise.all([thumb("public/samples/FD85azMooDE-real.jpg"), thumb("public/samples/FD85azMooDE-ai.jpg")]);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="100%" height="100%" fill="#faf7f0"/>
  <text x="70" y="120" font-family="Arial, Helvetica, sans-serif" font-size="34" font-weight="700" fill="#0e7c66">TruthList</text>
  <text font-family="Arial, Helvetica, sans-serif" font-size="50" font-weight="700" fill="#1c1917">
    <tspan x="70" y="215">AI can make a listing</tspan><tspan x="70" y="280">beautiful. TruthList</tspan><tspan x="70" y="345">checks that it matches</tspan><tspan x="70" y="410">the product.</tspan>
  </text>
  <text font-family="Arial, Helvetica, sans-serif" font-size="26" fill="#6b6560"><tspan x="70" y="490">Real photo vs AI image · claims vs proof</tspan><tspan x="70" y="528">· what customers say, for small sellers</tspan></text>
  <text x="640" y="565" font-family="Arial, Helvetica, sans-serif" font-size="22" fill="#6b6560">Real photo</text>
  <text x="910" y="565" font-family="Arial, Helvetica, sans-serif" font-size="22" fill="#6b6560">AI store image</text>
  <rect x="890" y="100" width="210" height="44" rx="22" fill="#c2410c"/>
  <text x="995" y="130" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" fill="#fff">Shade changed</text>
</svg>`;
await sharp(Buffer.from(svg))
  .composite([{ input: real, left: 640, top: 140 }, { input: ai, left: 910, top: 140 }])
  .png()
  .toFile("src/app/opengraph-image.png");
console.log("wrote src/app/opengraph-image.png");
