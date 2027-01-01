#!/usr/bin/env node
// Verifies dist/app.asar: header parses, every stored file is intact vs. the original (except the 6 patched ones),
// patched JS still parses, and the patched asar header layout matches what Electron expects.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const DEFAULT_SRC = path.join(process.env.LOCALAPPDATA || "", "Programs", "ZCode", "resources", "app.asar");
const SRC = process.argv[2] || DEFAULT_SRC;
const OUT = process.argv[3] || path.join(ROOT, "dist", "app.asar");

function open(p) {
  const fd = fs.openSync(p, "r");
  const hb = Buffer.alloc(16);
  fs.readSync(fd, hb, 0, 16, 0);
  const headerSize = hb.readUInt32LE(4);
  const payloadSize = hb.readUInt32LE(8);
  const jsonLen = hb.readUInt32LE(12);
  const jb = Buffer.alloc(jsonLen);
  fs.readSync(fd, jb, 0, jsonLen, 16);
  return { fd, hb, headerSize, payloadSize, jsonLen, header: JSON.parse(jb.toString("utf8")), base: 8 + headerSize };
}
const read = (a, e) => { const b = Buffer.alloc(e.size); fs.readSync(a.fd, b, 0, e.size, a.base + Number(e.offset)); return b; };
const flat = (node, prefix, out) => {
  for (const n of Object.keys(node.files)) {
    const e = node.files[n]; const p = prefix ? prefix + "/" + n : n;
    if (e.files) flat(e, p, out); else out.set(p, e);
  }
  return out;
};

const a = open(SRC), b = open(OUT);
console.log("new header: size", b.headerSize, "payload", b.payloadSize, "json", b.jsonLen);
if (b.hb.readUInt32LE(0) !== 4) throw new Error("bad size pickle");
if (b.payloadSize !== b.headerSize - 4) throw new Error("payload size mismatch");
if (b.headerSize % 4 !== 0) throw new Error("header not 4-byte aligned");

const fa = flat(a.header, "", new Map()), fb = flat(b.header, "", new Map());
console.log("entries: original", fa.size, "new", fb.size);
if (fa.size !== fb.size) throw new Error("entry count differs");

const PATCHED = new Set([
  "out/renderer/index.html",
  "out/renderer/assets/index-DbhtNMP4.js",
  "out/renderer/assets/styles-B7CTpZLv.js",
  "out/main/index.js",
  "out/renderer/assets/icon-glm-for-dark-gaDfAQcT.png",
  "out/renderer/assets/icon-glm-for-light-Dsx5dwqA.png",
]);
let checked = 0, identical = 0;
const mismatches = [];
for (const [p, ea] of fa) {
  const eb = fb.get(p);
  if (!eb) throw new Error("missing in new asar: " + p);
  if (!!ea.unpacked !== !!eb.unpacked) throw new Error("unpacked flag differs: " + p);
  if (ea.unpacked) continue;
  const ca = read(a, ea), cb = read(b, eb);
  if (cb.length !== eb.size) throw new Error("size mismatch: " + p);
  if (ca.equals(cb)) identical++; else if (!PATCHED.has(p)) mismatches.push(p);
  // integrity recorded must match the content actually stored
  const crypto = require("crypto");
  const h = crypto.createHash("sha256").update(cb).digest("hex");
  if (eb.integrity && eb.integrity.hash !== h) mismatches.push(p + " (integrity hash stale)");
  checked++;
}
console.log("stored files checked:", checked, "byte-identical:", identical, "patched:", [...PATCHED].filter((p) => fa.has(p)).length);
if (mismatches.length) throw new Error("unexpected differences:\n  " + mismatches.join("\n  "));
console.log("all unpatched files identical, all integrity hashes valid");

// JS syntax check of patched bundles (ESM)
const tmp = path.join(ROOT, "dist", "_check");
fs.mkdirSync(tmp, { recursive: true });
for (const p of ["out/renderer/assets/index-DbhtNMP4.js", "out/renderer/assets/styles-B7CTpZLv.js", "out/main/index.js"]) {
  const f = path.join(tmp, path.basename(p).replace(/\.js$/, ".mjs"));
  fs.writeFileSync(f, read(b, fb.get(p)));
  execFileSync(process.execPath, ["--check", f], { stdio: "inherit" });
  fs.unlinkSync(f);
  console.log("syntax ok:", p);
}

// HTML sanity: exactly one #loading, the shell class the entry script queries, the theme script, three logs
const html = read(b, fb.get("out/renderer/index.html")).toString("utf8");
for (const s of ['id="loading"', 'class="startup-logo-shell"', "data-splash-theme", "zcode-theme", 'class="splash-flood"', "log-approach 1.6s", "log-top", "log-diag", "log-bottom"]) {
  if (!html.includes(s)) throw new Error("index.html missing: " + s);
}
if ((html.match(/<style>/g) || []).length !== 1 || (html.match(/<\/style>/g) || []).length !== 1) throw new Error("style block duplicated");

// Timing contract: the entry script hands off on the shell's animationend, and that event bubbles from
// children, so every finite child animation must end no earlier than the shell's animation.
const toMs = (t) => (t.endsWith("ms") ? parseFloat(t) : parseFloat(t) * 1000);
const shellAnim = html.match(/\.startup-logo-shell\s*\{[^}]*animation:\s*([\w-]+)\s+([\d.]+s)/);
if (!shellAnim) throw new Error("shell animation not found");
const shellEnd = toMs(shellAnim[2]);
for (const cls of ["log-top", "log-diag", "log-bottom"]) {
  const re = new RegExp("\\." + cls + "\\s*\\{[^}]*animation:\\s*([\\w-]+)\\s+([\\d.]+s)[^;]*?(?:\\s+([\\d.]+)s)?\\s+(?:both|forwards|infinite)");
  const m = html.match(re);
  if (!m) throw new Error("animation for ." + cls + " not found");
  const end = toMs(m[2]) + (m[3] ? toMs(m[3]) : 0);
  if (end < shellEnd - 0.01) throw new Error(`.${cls} animation ends at ${end}ms, before the shell (${shellEnd}ms)`);
  console.log(`  .${cls}: ${m[1]} ends at ${end}ms (shell ${shellEnd}ms) ok`);
}
const rings = html.match(/\.log-rings\s*\{[^}]*animation:[^}]*infinite/);
if (!rings) throw new Error(".log-rings must be infinite (it would otherwise fire animationend)");
console.log("index.html sanity ok, length", html.length);
fs.closeSync(a.fd); fs.closeSync(b.fd);
console.log("VERIFY OK");
