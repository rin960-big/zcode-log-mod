#!/usr/bin/env node
// Minimal asar reader/writer for the ZCode mod. No external deps.
// Usage:
//   node asar-tool.js ls <asar> [regex]          list files matching regex
//   node asar-tool.js cat <asar> <path>          print a file to stdout
//   node asar-tool.js extract <asar> <path> <out>
//   node asar-tool.js extract-all <asar> <dir>   (slow, for full backup/inspect)
const fs = require("fs");
const path = require("path");

function readHeader(asarPath) {
  const fd = fs.openSync(asarPath, "r");
  const hb = Buffer.alloc(16);
  fs.readSync(fd, hb, 0, 16, 0);
  const headerSize = hb.readUInt32LE(4);
  const jsonLen = hb.readUInt32LE(12);
  const jb = Buffer.alloc(jsonLen);
  fs.readSync(fd, jb, 0, jsonLen, 16);
  // Pickle layout: [4]=4, [4]=headerSize, [4]=headerSize-4, [4]=jsonLen, json, padding. Files start at 8+headerSize.
  return { fd, headerSize, jsonLen, header: JSON.parse(jb.toString("utf8")), base: 8 + headerSize };
}

function walk(node, prefix, out) {
  if (!node.files) return;
  for (const n of Object.keys(node.files)) {
    const e = node.files[n];
    const p = prefix ? prefix + "/" + n : n;
    if (e.files) walk(e, p, out);
    else out.push({ path: p, ...e });
  }
}

function readFile(h, entry) {
  if (entry.unpacked) return null;
  const b = Buffer.alloc(entry.size);
  fs.readSync(h.fd, b, 0, entry.size, h.base + Number(entry.offset));
  return b;
}

const [cmd, asarPath, a1, a2] = process.argv.slice(2);
if (!cmd || !asarPath) {
  console.error("usage: ls|cat|extract|extract-all <asar> ...");
  process.exit(1);
}
const h = readHeader(asarPath);
const all = [];
walk(h.header, "", all);

if (cmd === "ls") {
  const re = a1 ? new RegExp(a1) : null;
  for (const e of all) if (!re || re.test(e.path)) console.log(`${e.path}\t${e.size}${e.unpacked ? "\tunpacked" : ""}${e.link ? "\t-> " + e.link : ""}`);
} else if (cmd === "grep") {
  // grep <asar> <text> [pathRegex] [context=120]  — literal search across stored files
  const needle = Buffer.from(a1, "utf8");
  const pre = a2 ? new RegExp(a2) : null;
  const ctx = Number(process.argv[6] || 120);
  let hits = 0;
  for (const e of all) {
    if (e.unpacked || e.link) continue;
    if (pre && !pre.test(e.path)) continue;
    const b = readFile(h, e);
    let from = 0, i;
    while ((i = b.indexOf(needle, from)) !== -1) {
      hits++;
      if (hits <= 60) {
        const s = b.subarray(Math.max(0, i - ctx), Math.min(b.length, i + needle.length + ctx)).toString("utf8").replace(/\s+/g, " ");
        console.log(`--- ${e.path} @${i}\n${s}`);
      }
      from = i + needle.length;
    }
  }
  console.log(`\n${hits} hit(s)`);
} else if (cmd === "cat") {
  const e = all.find((x) => x.path === a1);
  if (!e) { console.error("not found: " + a1); process.exit(2); }
  const b = readFile(h, e);
  if (!b) { console.error("unpacked file"); process.exit(2); }
  process.stdout.write(b);
} else if (cmd === "extract") {
  const e = all.find((x) => x.path === a1);
  if (!e) { console.error("not found: " + a1); process.exit(2); }
  const b = readFile(h, e);
  if (!b) { console.error("unpacked file"); process.exit(2); }
  fs.mkdirSync(path.dirname(a2), { recursive: true });
  fs.writeFileSync(a2, b);
  console.log(`wrote ${a2} (${b.length} bytes)`);
} else if (cmd === "extract-all") {
  let n = 0;
  for (const e of all) {
    if (e.unpacked) continue;
    const out = path.join(a1, e.path);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, readFile(h, e));
    n++;
  }
  console.log(`extracted ${n} files to ${a1}`);
}
