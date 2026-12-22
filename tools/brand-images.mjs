// Remakes the images that carry the site's colours, from the palette in static/css/site.css:
//   static/favicon.svg          coral M (tab icon), drawn from assets/logo-m.svg like the footer logo
//   static/favicon.ico          coral M, 16/32/48 px, transparent background (older browsers)
//   static/apple-touch-icon.png coral M on the warm black, 180 x 180 (iPhone home screen)
//   static/img/og-image.png     coral M on the warm black, 1200 x 630 (link previews)
// Run it after changing --palette-coral or --palette-ink:  node tools/brand-images.mjs
// Needs Node 18+ and Playwright with Chromium (npm i -D playwright && npx playwright install chromium).
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const root = new URL("..", import.meta.url).pathname;
const css = readFileSync(root + "static/css/site.css", "utf8");
const palette = (name) => {
	const m = css.match(new RegExp(`--palette-${name}:\\s*(#[0-9a-fA-F]{6})`));
	if (!m) throw new Error(`--palette-${name} not found in static/css/site.css`);
	return m[1].toLowerCase();
};
const coral = palette("coral");
const ink = palette("ink");

// 1. favicon.svg, from the footer logo (assets/logo-m.svg): square, coral, with a thick outline
//    so the M stays readable at 16 px
const logo = readFileSync(root + "assets/logo-m.svg", "utf8");
const paths = logo.slice(logo.indexOf("<path"), logo.lastIndexOf("</g>"));
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-320 0 2256 2256">
<g transform="translate(0,2256) scale(0.1,-0.1)" fill="${coral}" stroke="${coral}" stroke-width="500" stroke-linejoin="round">
${paths.trim()}
</g>
</svg>
`;
writeFileSync(root + "static/favicon.svg", svg);
// Large images use the footer logo as drawn (no outline), in coral
const plain = logo.replace(/currentColor/g, coral);

// 2. Raster versions, drawn by Chromium from the same SVG
const OG_H = 429, ICON_H = 137;   // image heights of the drawing (its viewBox has a little air around the M)
const browser = await chromium.launch();
const page = await browser.newPage();
const shot = async (w, h, logoH, bg, drawing = svg) => {
	await page.setViewportSize({ width: w, height: h });
	await page.setContent(`<!doctype html><html><body style="margin:0;width:${w}px;height:${h}px;display:flex;align-items:center;justify-content:center;background:${bg}">
		<img src="data:image/svg+xml;base64,${Buffer.from(drawing).toString("base64")}" style="height:${logoH}px;width:auto;display:block"></body></html>`);
	await page.evaluate(() => document.querySelector("img").decode());
	return page.screenshot({ omitBackground: bg === "transparent", type: "png" });
};
// Share image: M about 350 px high, centred. Touch icon: M about 112 px high, centred.
writeFileSync(root + "static/img/og-image.png", await shot(1200, 630, OG_H, ink, plain));
writeFileSync(root + "static/apple-touch-icon.png", await shot(180, 180, ICON_H, ink, plain));
const icons = [];
for (const s of [16, 32, 48]) icons.push([s, await shot(s, s, s, "transparent")]);
await browser.close();

// 3. favicon.ico: an ICO file holding the three PNGs
const header = Buffer.alloc(6 + 16 * icons.length);
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(icons.length, 4);
let offset = header.length;
icons.forEach(([s, png], i) => {
	const e = 6 + 16 * i;
	header.writeUInt8(s, e); header.writeUInt8(s, e + 1); header.writeUInt8(0, e + 2); header.writeUInt8(0, e + 3);
	header.writeUInt16LE(1, e + 4); header.writeUInt16LE(32, e + 6);
	header.writeUInt32LE(png.length, e + 8); header.writeUInt32LE(offset, e + 12);
	offset += png.length;
});
writeFileSync(root + "static/favicon.ico", Buffer.concat([header, ...icons.map(([, png]) => png)]));
// Smaller files if pngquant is installed (optional)
const q = spawnSync("pngquant", ["--force", "--quality", "85-98", "--ext", ".png", root + "static/img/og-image.png", root + "static/apple-touch-icon.png"]);
if (q.error) console.log("pngquant not found: PNG files left uncompressed.");
console.log(`Images remade with coral ${coral} on ${ink}.`);
