// 生成一个独立的预览页「预览动画.html」：在浏览器里实时播放开机动画，不用关 ZCode、不用装。
// 页面内容和 mod/ 里的源文件保持一致，交接逻辑照搬渲染端入口脚本。无外部依赖，离线可用。
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const css = fs.readFileSync(path.join(ROOT, "mod", "splash.css"), "utf8");
const splash = fs.readFileSync(path.join(ROOT, "mod", "splash.html"), "utf8");

const page = `<!doctype html>
<html lang="zh-CN" data-splash-theme="dark">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>ZCode 滚木开机动画 · 预览</title>
    <style>
      html, body { margin: 0; width: 100%; height: 100%; }
      /* 背景全程与应用主题色保持一致（深色 #161616 / 浅色 #f8f8f8） */
      body {
        background: var(--splash-bg);
        font: 13px/1.5 system-ui, "Microsoft YaHei", sans-serif;
        overflow: hidden;
      }
      #root {
        position: fixed;
        inset: 0;
        opacity: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        color: rgba(127, 127, 127, 0.9);
        background: var(--splash-bg);
        transition: opacity 0.16s ease;
        user-select: none;
      }
      body.zcode-startup-ready #root { opacity: 1; }
      .bar {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 2147483647;
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
        padding: 10px 12px;
        background: rgba(20, 20, 20, 0.85);
        color: #eee;
      }
      .bar button {
        padding: 6px 14px;
        border: 1px solid #555;
        border-radius: 6px;
        background: #2a2a2a;
        color: #eee;
        font: inherit;
        cursor: pointer;
      }
      .bar button:hover { background: #3a3a3a; }
      .bar button[aria-pressed="true"] { background: #3b82f6; border-color: #93c5fd; }
      .bar label { display: inline-flex; align-items: center; gap: 4px; cursor: pointer; }
      .bar .t { margin-left: auto; font-variant-numeric: tabular-nums; color: #aaa; }
      .bar .note { flex-basis: 100%; color: #999; font-size: 12px; }
${css}
    </style>
  </head>
  <body>
    <div id="root"><span>← 这里是 ZCode 界面淡入的位置（预览里用纯色代替）</span></div>
    <div class="bar">
      <button id="replay">▶ 重播</button>
      <button id="theme" aria-pressed="false">切换深色 / 浅色</button>
      <label><input type="checkbox" id="slow" /> 0.25× 慢放</label>
      <label><input type="checkbox" id="loop" /> 循环</label>
      <span class="t" id="clock">0.00 s</span>
      <span class="note">背景与应用主题色一致（深色 #161616 / 浅色 #f8f8f8），按 F5 也会重播。</span>
    </div>
    <script>
      const SPLASH = ${JSON.stringify(splash)};
      let rate = 1, looping = false, loopTimer = null, clock = null;

      function start() {
        clearTimeout(loopTimer); cancelAnimationFrame(clock);
        document.body.classList.remove("zcode-startup-ready");
        document.getElementById("loading")?.remove();
        document.body.insertAdjacentHTML("afterbegin", SPLASH);

        // ---- 以下交接逻辑照搬 ZCode 渲染端入口脚本（out/renderer/assets/index-*.js），只把兜底超时按慢放倍率拉长 ----
        var b = document.querySelector(".startup-logo-shell"),
            x = document.getElementById("loading"),
            Pt = window.matchMedia("(prefers-reduced-motion: reduce)").matches,
            C = false, w = false, T = false,
            E = () => { C || !w || !T || (C = true, document.body.classList.add("zcode-startup-ready"), window.setTimeout(() => x?.remove(), 500 / rate)); },
            D = () => { w = true; E(); },
            O = () => { T = true; E(); };
        Pt || !b ? D() : (b.addEventListener("animationend", D, { once: true }), window.setTimeout(D, 2e3 / rate));
        // 真实情况下 React 挂载完成后派发 zcode-react-startup-ready；这里假设 0.4 秒就绪
        window.setTimeout(O, 400 / rate);
        // ---------------------------------------------------------------------------------------------------------

        document.getAnimations().forEach((a) => { a.playbackRate = rate; });
        // 调试用：地址后面加 #t=1000 可以定格在指定毫秒
        const seek = new URLSearchParams(location.hash.slice(1)).get("t");
        if (seek !== null) document.getAnimations().forEach((a) => { a.pause(); a.currentTime = Number(seek); });
        const t0 = performance.now();
        const tick = () => {
          const s = ((performance.now() - t0) / 1000) * rate;
          document.getElementById("clock").textContent = s.toFixed(2) + " s";
          if (s < 2.4) clock = requestAnimationFrame(tick);
        };
        tick();
        if (looping) loopTimer = setTimeout(start, 3000 / rate);
      }

      document.getElementById("replay").onclick = start;
      document.getElementById("slow").onchange = (e) => { rate = e.target.checked ? 0.25 : 1; start(); };
      document.getElementById("loop").onchange = (e) => { looping = e.target.checked; start(); };
      document.getElementById("theme").onclick = (e) => {
        const next = document.documentElement.getAttribute("data-splash-theme") === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-splash-theme", next);
        e.target.setAttribute("aria-pressed", String(next === "light"));
        e.target.textContent = next === "light" ? "当前：浅色（白色）" : "切换深色 / 浅色";
        start();
      };
      start();
    </script>
  </body>
</html>`;

const out = path.join(ROOT, "预览动画.html");
fs.writeFileSync(out, page);
console.log("wrote", out, page.length, "chars");
