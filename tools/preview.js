// 从 mod/ 目录的源文件生成开机画面预览页并截图（不碰安装目录）
// usage: node preview.js [w=690] [h=1012] [times=150,400,800,...] [theme=dark]
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const [w, h, times, theme] = ["690", "1012", "150,400,800,1000,1250,1400,1600", "dark"].map((d, i) => process.argv[2 + i] || d);
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";

const css = fs.readFileSync(path.join(ROOT, "mod", "splash.css"), "utf8");
const splash = fs.readFileSync(path.join(ROOT, "mod", "splash.html"), "utf8");
const page = `<!doctype html>
<html lang="en" data-splash-theme="${theme}">
  <head>
    <meta charset="UTF-8" />
    <title>splash preview</title>
    <style>
      html, body { margin: 0; width: 100%; height: 100%; }
      body { background: linear-gradient(135deg, #3a6073, #16222a 60%, #6b3a3a); }
      #root { position: fixed; inset: 0; opacity: 0; background: ${theme === "dark" ? "#161616" : "#f8f8f8"}; transition: opacity 0.16s ease; }
      body.zcode-startup-ready #root { opacity: 1; }
      #out { position: fixed; left: 8px; top: 8px; z-index: 9999; font: 11px monospace; color: #0f0; background: #000a; padding: 4px 6px; white-space: pre; }
${css}
    </style>
  </head>
  <body>
    <div id="root"></div>
${splash}
    <div id="out"></div>
    <script>
      const q = new URLSearchParams(location.hash.slice(1));
      if (q.has("t")) {
        document.getAnimations().forEach((a) => { a.pause(); a.currentTime = Number(q.get("t")); });
        document.getElementById("out").textContent = "t=" + q.get("t") + "ms";
      }
    </script>
  </body>
</html>`;
const file = path.join(ROOT, "art", "_preview.html");
fs.writeFileSync(file, page);
const outDir = path.join(ROOT, "preview");
fs.mkdirSync(outDir, { recursive: true });
for (const t of times.split(",")) {
  const out = path.join(outDir, `z_${theme}_${w}x${h}_${t}.png`);
  execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--window-size=${w},${h}`, `--screenshot=${out}`, "file:///" + file.replace(/\\/g, "/") + "#t=" + t], { stdio: "ignore" });
  console.log("wrote", path.relative(ROOT, out));
}
