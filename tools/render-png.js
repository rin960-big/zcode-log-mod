// 把 mod/splash.html 里的三根滚木合成一个 SVG，渲染成 1024×1024 的 PNG（黑底），供替换 icon-glm-*.png。
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const splash = fs.readFileSync(path.join(ROOT, "mod", "splash.html"), "utf8");

// take the inner markup of every <svg class="startup-logo ..."> in the splash and stack them in one svg
const inners = [...splash.matchAll(/<svg\s+class="startup-logo[^"]*"[^>]*>([\s\S]*?)<\/svg>/g)].map((m) => m[1]);
if (inners.length !== 3) throw new Error("expected 3 log svgs in splash.html, got " + inners.length);

const page = `<!doctype html>
<html>
  <head>
    <meta charset="UTF-8" />
    <style>
      html, body { margin: 0; width: 1024px; height: 1024px; background: #000; overflow: hidden; }
      .box { width: 1024px; height: 1024px; display: flex; align-items: center; justify-content: center; }
      svg { width: 880px; height: auto; display: block; overflow: visible; }
    </style>
  </head>
  <body>
    <div class="box">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 218">${inners.join("\n")}</svg>
    </div>
  </body>
</html>`;
const html = path.join(ROOT, "art", "_render-glm.html");
const png = path.join(ROOT, "art", "glm-z-1024.png");
fs.writeFileSync(html, page);
execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--window-size=1024,1024", "--default-background-color=000000", `--screenshot=${png}`, "file:///" + html.replace(/\\/g, "/")], { stdio: "ignore" });
fs.unlinkSync(html);
const b = fs.readFileSync(png);
if (b.readUInt32BE(16) !== 1024 || b.readUInt32BE(20) !== 1024) throw new Error("png size mismatch");
console.log("wrote", path.relative(ROOT, png), b.length, "bytes");
