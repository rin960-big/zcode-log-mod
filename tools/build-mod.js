#!/usr/bin/env node
// Builds the 滚木-modded app.asar from the original, without touching the installed file.
// Usage: node build-mod.js [srcAsar] [outAsar]
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.resolve(__dirname, "..");
const DEFAULT_SRC = path.join(process.env.LOCALAPPDATA || "", "Programs", "ZCode", "resources", "app.asar");
const SRC = process.argv[2] || DEFAULT_SRC;
const OUT = process.argv[3] || path.join(ROOT, "dist", "app.asar");
const BLOCK_SIZE = 4194304;

function readHeader(asarPath) {
  const fd = fs.openSync(asarPath, "r");
  const hb = Buffer.alloc(16);
  fs.readSync(fd, hb, 0, 16, 0);
  const headerSize = hb.readUInt32LE(4);
  const jsonLen = hb.readUInt32LE(12);
  const jb = Buffer.alloc(jsonLen);
  fs.readSync(fd, jb, 0, jsonLen, 16);
  return { fd, header: JSON.parse(jb.toString("utf8")), base: 8 + headerSize };
}

function readEntry(h, entry) {
  if (entry.unpacked) return null;
  const b = Buffer.alloc(entry.size);
  fs.readSync(h.fd, b, 0, entry.size, h.base + Number(entry.offset));
  return b;
}

function entryAt(h, p) {
  let node = h.header;
  for (const part of p.split("/")) node = node.files[part];
  return node;
}

function integrity(buf) {
  const blocks = [];
  for (let i = 0; i < buf.length; i += BLOCK_SIZE) {
    blocks.push(crypto.createHash("sha256").update(buf.subarray(i, i + BLOCK_SIZE)).digest("hex"));
  }
  return {
    algorithm: "SHA256",
    hash: crypto.createHash("sha256").update(buf).digest("hex"),
    blockSize: BLOCK_SIZE,
    blocks,
  };
}

function assert(cond, msg) {
  if (!cond) throw new Error("build-mod: " + msg);
}

// ---------- individual patches ----------

// 单色「三根滚木组成的 Z」：三段笔画各是一根木头，圆头端面用一条留白分割线勾出来。viewBox 与原 logo 一致。
const Z_LOGS_D =
  "M22.4 0A16 16 0 0 0 22.4 32Z" + // 顶横：左端面
  "M25.4 0H134.4L104 32H25.4Z" + // 顶横：木身
  "M214.9 58.5A42 42 0 0 0 146.3 10.1Z" + // 斜的那根：右上端面
  "M213.2 61L102.4 217.7H0L144.6 12.5Z" + // 斜的那根：木身
  "M233.6 185.7A16 16 0 0 1 233.6 217.7Z" + // 底横：右端面
  "M230.6 185.7H152L121.6 217.7H230.6Z"; // 底横：木身

const MONO_Z_JSX = "(0,$.jsx)(`path`,{fill:`currentColor`,d:`" + Z_LOGS_D + "`})";

const OLD_LOGO_PATHS =
  "(0,$.jsx)(`path`,{fill:`currentColor`,d:`M134.4 0.130152L116.48 25.6022C113.665 29.5699 109.054 32.0019 104.064 32.0019H6.3999V0C6.3999 0.130149 134.4 0.130152 134.4 0.130152Z`})," +
  "(0,$.jsx)(`path`,{fill:`currentColor`,d:`M256 0.130127L102.401 217.732H0L153.599 0.130127H256Z`})," +
  "(0,$.jsx)(`path`,{fill:`currentColor`,d:`M121.601 217.732L139.65 192.134C142.465 188.166 147.076 185.734 152.067 185.734H249.604V217.736H121.601V217.732Z`})";

function countOccurrences(hay, needle) {
  let n = 0, i = 0;
  while ((i = hay.indexOf(needle, i)) !== -1) { n++; i += needle.length; }
  return n;
}

function patchIndexHtml(src) {
  let html = src.toString("utf8");
  const themeScript = fs.readFileSync(path.join(ROOT, "mod", "theme-script.html"), "utf8").replace(/\r\n/g, "\n");
  const css = fs.readFileSync(path.join(ROOT, "mod", "splash.css"), "utf8").replace(/\r\n/g, "\n");
  const splash = fs.readFileSync(path.join(ROOT, "mod", "splash.html"), "utf8").replace(/\r\n/g, "\n");

  const titleAnchor = "<title>ZCode</title>\n    <style>";
  assert(html.includes(titleAnchor), "index.html: title/style anchor not found");
  html = html.replace(titleAnchor, "<title>ZCode</title>\n" + themeScript + "    <style>");

  const styleOpen = "<style>\n";
  const styleStart = html.indexOf(styleOpen) + styleOpen.length;
  const styleEnd = html.indexOf("    </style>", styleStart);
  assert(styleStart >= styleOpen.length && styleEnd > styleStart, "index.html: style block not found");
  html = html.slice(0, styleStart) + css + html.slice(styleEnd);

  const loadStart = html.indexOf('    <div id="loading"');
  const loadEnd = html.indexOf("  </body>", loadStart);
  assert(loadStart > 0 && loadEnd > loadStart, "index.html: #loading block not found");
  assert(html.slice(loadEnd - 7, loadEnd).trim() === "</div>", "index.html: unexpected #loading end");
  html = html.slice(0, loadStart) + splash + html.slice(loadEnd);
  return Buffer.from(html, "utf8");
}

function patchEntryJs(src) {
  let js = src.toString("utf8");
  assert(countOccurrences(js, "window.setTimeout(D,1e3)") === 1, "entry: D timeout anchor not found once");
  js = js.replace("window.setTimeout(D,1e3)", "window.setTimeout(D,2e3)"); // 滚木动画 1.5s，兜底超时相应放宽
  return Buffer.from(js, "utf8");
}

function patchStylesJs(src) {
  const js = src.toString("utf8");
  assert(countOccurrences(js, OLD_LOGO_PATHS) === 2, "styles: expected the logo paths exactly twice");
  return Buffer.from(js.split(OLD_LOGO_PATHS).join(MONO_Z_JSX), "utf8");
}

function patchMainJs(src) {
  const js = src.toString("utf8");
  const re = /(<svg\s+xmlns="http:\/\/www\.w3\.org\/2000\/svg"\s+width="118"\s+height="100"\s+fill="none"\s+viewBox="0 0 256 218"\s+class="app-logo"\s+focusable="false"\s*>)([\s\S]*?)(<\/svg>)/g;
  let n = 0;
  const out = js.replace(re, (m, open, inner, close) => {
    n++;
    assert(inner.includes("M256 0.130127"), "main: about logo inner mismatch");
    return open + "\n              <path fill=\"currentColor\" d=\"" + Z_LOGS_D + "\" />\n            " + close;
  });
  assert(n === 1, "main: expected exactly one app-logo svg, got " + n);
  return Buffer.from(out, "utf8");
}

// ---------- asar assembly ----------

function build() {
  const h = readHeader(SRC);
  const png = fs.readFileSync(path.join(ROOT, "art", "glm-z-1024.png")); // 由 tools/render-png.js 从 splash.html 生成
  assert(png.length > 1000 && png.readUInt32BE(16) === 1024, "glm png missing or wrong size");

  const mods = new Map();
  const put = (p, buf) => {
    const e = entryAt(h, p);
    assert(e && !e.files && !e.unpacked, "missing file in asar: " + p);
    mods.set(p, buf);
  };
  put("out/renderer/index.html", patchIndexHtml(readEntry(h, entryAt(h, "out/renderer/index.html"))));
  put("out/renderer/assets/index-DbhtNMP4.js", patchEntryJs(readEntry(h, entryAt(h, "out/renderer/assets/index-DbhtNMP4.js"))));
  put("out/renderer/assets/styles-B7CTpZLv.js", patchStylesJs(readEntry(h, entryAt(h, "out/renderer/assets/styles-B7CTpZLv.js"))));
  put("out/main/index.js", patchMainJs(readEntry(h, entryAt(h, "out/main/index.js"))));
  put("out/renderer/assets/icon-glm-for-dark-gaDfAQcT.png", png);
  put("out/renderer/assets/icon-glm-for-light-Dsx5dwqA.png", png);

  const outHeader = { files: {} };
  const chunks = [];
  let offset = 0, fileCount = 0;
  // walk the original tree in order, swapping in patched files and recomputing offsets/integrity
  const walk = (srcNode, prefix, dstNode) => {
    dstNode.files = {};
    for (const name of Object.keys(srcNode.files)) {
      const e = srcNode.files[name];
      const p = prefix ? prefix + "/" + name : name;
      if (e.files) { const child = {}; dstNode.files[name] = child; walk(e, p, child); continue; }
      if (e.unpacked) { dstNode.files[name] = { ...e }; continue; }
      const content = mods.get(p) ?? readEntry(h, e);
      dstNode.files[name] = {
        size: content.length,
        offset: String(offset),
        integrity: mods.has(p) ? integrity(content) : e.integrity,
      };
      chunks.push(content);
      offset += content.length;
      fileCount++;
    }
  };
  walk(h.header, "", outHeader);

  // pickle: [u32 payloadSize=4][u32 headerSize][payload: u32 jsonLen + json + pad to 4]
  const json = Buffer.from(JSON.stringify(outHeader), "utf8");
  const pad = (4 - (json.length % 4)) % 4;
  const headerBuf = Buffer.alloc(8 + json.length + pad);
  headerBuf.writeUInt32LE(4 + json.length + pad, 0);
  headerBuf.writeUInt32LE(json.length, 4);
  json.copy(headerBuf, 8);
  const sizeBuf = Buffer.alloc(8);
  sizeBuf.writeUInt32LE(4, 0);
  sizeBuf.writeUInt32LE(headerBuf.length, 4);

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const fd = fs.openSync(OUT, "w");
  fs.writeSync(fd, sizeBuf);
  fs.writeSync(fd, headerBuf);
  for (const c of chunks) fs.writeSync(fd, c);
  fs.closeSync(fd);
  fs.closeSync(h.fd);

  console.log(`wrote ${OUT}`);
  console.log(`files: ${fileCount}, data: ${offset} bytes, modified: ${mods.size}`);
  for (const [p, b] of mods) console.log(`  ${p}  (${b.length} bytes)`);
}

build();
