#!/usr/bin/env node
// End-to-end check of the splash handoff using the real bootstrap logic from the renderer entry bundle.
// Generates a test page from the patched index.html, drives the animations via the Web Animations API,
// and reads the result back with headless Chrome --dump-dom.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const ASAR = process.argv[2] || path.join(ROOT, "dist", "app.asar");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";

function readFromAsar(p) {
  const fd = fs.openSync(ASAR, "r");
  const hb = Buffer.alloc(16); fs.readSync(fd, hb, 0, 16, 0);
  const jsonLen = hb.readUInt32LE(12); const jb = Buffer.alloc(jsonLen); fs.readSync(fd, jb, 0, jsonLen, 16);
  const base = 8 + hb.readUInt32LE(4);
  let node = JSON.parse(jb.toString("utf8"));
  for (const part of p.split("/")) node = node.files[part];
  const b = Buffer.alloc(node.size); fs.readSync(fd, b, 0, node.size, base + Number(node.offset)); fs.closeSync(fd);
  return b.toString("utf8");
}

let html = readFromAsar("out/renderer/index.html");
// drop the real module bundle + preloads; keep head (theme script + style) and body markup
html = html.replace(/\s*<script type="module"[^>]*><\/script>/, "").replace(/\s*<link rel="modulepreload"[^>]*>/g, "").replace(/\s*<link rel="stylesheet"[^>]*>/, "");
const test = `
    <div id="root" style="position:fixed;inset:0;background:#161616"></div>
    <pre id="out"></pre>
    <script>
      // --- verbatim logic from out/renderer/assets/index-DbhtNMP4.js (startup handoff) ---
      var b=document.querySelector('.startup-logo-shell'),x=document.getElementById('loading'),
          Pt=window.matchMedia('(prefers-reduced-motion: reduce)').matches,C=false,w=false,T=false,
          E=()=>{C||!w||!T||(C=true,document.body.classList.add('zcode-startup-ready'),window.setTimeout(()=>x?.remove(),500))},
          D=()=>{w=true;E()},O=()=>{T=true;E()};
      window.addEventListener('zcode-react-startup-ready',O,{once:true});
      Pt||!b?D():(b.addEventListener('animationend',D,{once:true}),window.setTimeout(D,2e3));
      window.setTimeout(O,3e3);
      // --- test driver ---
      var log=[];var t0=performance.now();
      var shell=document.querySelector('.startup-logo-shell'), rings=document.querySelector('.log-rings');
      var sa=shell.getAnimations()[0], ra=rings.getAnimations()[0];
      log.push('shell anim: '+sa.animationName+' dur='+sa.effect.getComputedTiming().endTime);
      log.push('rings anim: '+ra.animationName+' iter='+ra.effect.getComputedTiming().iterations);
      sa.pause(); ra.pause();
      window.addEventListener('animationend',e=>log.push('animationend from <'+(e.target.className.baseVal||e.target.className)+'> ('+e.animationName+') at +'+Math.round(performance.now()-t0)+'ms'),true);
      window.addEventListener('animationiteration',e=>log.push('animationiteration from <'+(e.target.className.baseVal||e.target.className)+'> ('+e.animationName+')'),true);
      var scenario=new URLSearchParams(location.hash.slice(1)).get('s');
      // fake React ready immediately
      window.dispatchEvent(new Event('zcode-react-startup-ready'));
      if(scenario==='inner'){ ra.currentTime=700; ra.currentTime=1500; }  // cross an iteration boundary of the infinite rings loop
      if(scenario==='shell'){ sa.currentTime=sa.effect.getComputedTiming().endTime; }  // finish the approach
      setTimeout(()=>{
        log.push('scenario='+scenario+' theme='+document.documentElement.getAttribute('data-splash-theme'));
        log.push('startup-ready='+document.body.classList.contains('zcode-startup-ready'));
        log.push('loading removed='+(document.getElementById('loading')===null));
        document.getElementById('out').textContent=log.join('\\n');
      },700);
    </script>
  </body>`;
html = html.replace("  </body>", test);
const out = path.join(ROOT, "dist", "_e2e-splash.html");
fs.writeFileSync(out, html);

function run(scenario, theme) {
  const url = "file:///" + out.replace(/\\/g, "/") + "?theme=" + theme + "#s=" + scenario;
  const dom = execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--window-size=690,1012", "--virtual-time-budget=1500", "--dump-dom", url], { encoding: "utf8", maxBuffer: 1 << 26 });
  const m = dom.match(/<pre id="out"[^>]*>([\s\S]*?)<\/pre>/);
  return m ? m[1].replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&") : "(no output)";
}
// the theme comes from localStorage in the real script; emulate by pre-seeding it is not possible under file:// in headless,
// so we just report the resolved attribute (falls back to zai-dark unless localStorage is set)
console.log("== scenario: inner (only the rings loop finishes; must NOT hand off) ==");
console.log(run("inner", "dark"));
console.log("== scenario: shell (approach finishes; must hand off) ==");
console.log(run("shell", "dark"));
fs.unlinkSync(out);
