// Colour check for the portfolio. Two parts:
// 1. static/css/site.css: no colour value outside the palette (--palette-*). Roles must point to it.
// 2. In a browser, on every page, in light and dark mode, at three widths, with hover, keyboard focus
//    and the mobile menu open: every colour actually painted (text, backgrounds, visible borders,
//    shadows, SVG fill, placeholders, selection) must be the value of a --color-* role.
// Usage: start the site (hugo server), then:  node tools/check-colors.mjs [address]
//        address defaults to http://localhost:1313/portfolio/
// Needs Node 18+ and Playwright with Chromium (npm i -D playwright && npx playwright install chromium).
// Exits with code 1 when something is wrong, and lists each problem.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const base = (process.argv[2] || "http://localhost:1313/portfolio/").replace(/\/$/, "");

// 1. Static check of site.css
const css = readFileSync(new URL("../static/css/site.css", import.meta.url), "utf8")
	.replace(/\/\*[\s\S]*?\*\//g, "")                    // comments
	.replace(/url\("data:[^"]*"\)/g, "url()");              // icon shapes drawn as masks
const literal = /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|(?<![\w-])(white|black)(?![\w-])/;
const staticProblems = [];
css.split("\n").forEach((line, i) => {
	if (!literal.test(line)) return;
	if (/^\s*--palette-[\w-]+\s*:/.test(line)) return;     // the palette itself
	staticProblems.push(`site.css line ${i + 1}: colour written outside the palette: ${line.trim()}`);
});
staticProblems.forEach((p) => console.log("PROBLEM", p));

(async()=>{const b=await chromium.launch(); let problems=0;
for (const path of ['/','/fr/','/404.html','/fr/404.html']) for (const w of [1440,1024,390]) for (const mode of ['light','dark']) {
 const p=await b.newPage({viewport:{width:w,height:900}});
 await p.addInitScript(m=>localStorage.setItem('mode',m),mode);
 await p.goto(base+path); await p.waitForTimeout(700);
 await p.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation:none!important}'});
 await p.evaluate(()=>window.scrollTo(0,400)); await p.waitForTimeout(200);
 const scan=async(tag)=>p.evaluate((tag)=>{
  const norm=v=>{const d=document.createElement('div');d.style.color=v;document.body.appendChild(d);const c=getComputedStyle(d).color;d.remove();return c};
  const rs=getComputedStyle(document.documentElement); const allowed=new Set(['rgba(0, 0, 0, 0)']);
  for (const sh of document.styleSheets) { try { for (const r of sh.cssRules) { if (!r.style) continue; for (const k of r.style) if (k.startsWith('--color-')) allowed.add(norm(rs.getPropertyValue(k).trim())); } } catch(e){} }
  // colours inside the shadow / filter variables
  for (const k of ['--shadow-header','--shadow-menu','--shadow-contact','--filter-visual','--filter-visual-outlined','--filter-visual-inverted']) (rs.getPropertyValue(k).match(/rgba?\([^)]*\)|#[0-9a-f]{3,8}/gi)||[]).forEach(c=>allowed.add(norm(c)));
  const out=new Set(); const vis=e=>{const r=e.getBoundingClientRect();const c=getComputedStyle(e);return r.width>0&&r.height>0&&c.visibility!=='hidden'&&c.display!=='none'&&parseFloat(c.opacity)>0&&!e.closest('.contact__honey,[hidden],[aria-hidden="true"] input')};
  const chk=(what,c,el)=>{ (String(c).match(/rgba?\([^)]*\)/g)||[]).forEach(x=>{ if(!allowed.has(x)) out.add(what+' '+x+' @ '+el)}); };
  const name=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className.trim()?'.'+e.className.trim().split(/\s+/).slice(0,2).join('.'):'');
  for (const e of document.querySelectorAll('body, body *')) {
   if (['SCRIPT','STYLE','NOSCRIPT','SOURCE','PATH','G','IMG','PICTURE','BR'].includes(e.tagName.toUpperCase())||!vis(e)) continue;
   for (const ps of [null,'::before','::after']) {
    const c=getComputedStyle(e,ps); if (ps&&(c.content==='none'||c.content==='normal')) continue;
    const n=name(e)+(ps||'')+' '+tag;
    const ownText=!ps&&[...e.childNodes].some(t=>t.nodeType===3&&t.textContent.trim());
    if (ownText) chk('text',c.color,n);
    if (e.tagName==='svg'||e.closest('svg')) { if(c.fill!=='none') chk('fill',c.fill,n); }
    if (c.backgroundColor!=='rgba(0, 0, 0, 0)') chk('bg',c.backgroundColor,n);
    for (const s of ['Top','Right','Bottom','Left']) if (parseFloat(c['border'+s+'Width'])>0&&c['border'+s+'Style']!=='none') chk('border',c['border'+s+'Color'],n);
    if (c.boxShadow!=='none') chk('shadow',c.boxShadow,n);
    if (c.outlineStyle!=='none'&&parseFloat(c.outlineWidth)>0) chk('outline',c.outlineColor,n);
    if (/INPUT|TEXTAREA/.test(e.tagName)) chk('placeholder',getComputedStyle(e,'::placeholder').color,n);
    if (c.filter!=='none' && !/^drop-shadow|^invert/.test(c.filter)) out.add('filter '+c.filter+' @ '+n);
   }
  }
  for (const s of ['p','h2']) { const e=document.querySelector(s); if(e) { const c=getComputedStyle(e,'::selection'); chk('selection-bg',c.backgroundColor,s); chk('selection-text',c.color,s);} }
  return [...out];
 },tag);
 let found=await scan('');
 for (const sel of ['.btn-primary','.header .nav-link','.theme-toggle','a.lang-switch__item','.footer .nav-link','span a']) {
  const h=await p.$(sel); if(!h||!(await h.isVisible())) continue;
  await h.hover({force:true}); await p.waitForTimeout(60); found=found.concat(await scan('hover '+sel));
 }
 await p.mouse.move(0,0);
 await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); found=found.concat(await scan('focus'));
 const t=await p.$('.navbar-toggler'); if(t&&await t.isVisible()){ await t.click(); await p.waitForTimeout(500); found=found.concat(await scan('menu')); }
 found=[...new Set(found)];
 if (found.length) { console.log('PROBLEMS', mode, w, path); found.slice(0,15).forEach(f=>console.log('   ',f)); } else console.log('ok', mode, w, path); problems+=found.length;
 await p.close(); }
await b.close();
problems += staticProblems.length;
console.log(problems ? `${problems} problem(s) found.` : 'All colours come from the palette and its roles.');
process.exit(problems ? 1 : 0);})();
