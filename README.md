# ZCode 滚木开机动画 mod（滚了木）

把 ZCode（4.2.4）里的 GLM / Z.ai 图标换成「三根 3D 侧视滚木组成的 Z」，并加上一段丝滑的开机启动动画与「滚了木」品牌文字。

| 翻滚入场（深色） | 拼合定格（深色 `#161616`） | 拼合定格（浅色 `#f8f8f8`） | 冲刺退场（深色） |
| :---: | :---: | :---: | :---: |
| ![三根滚木翻滚入场](preview/1-logs-tumbling-in.png) | ![深色主题拼合与滚了木文字](preview/2-dark-assembled.png) | ![浅色主题拼合与滚了木文字](preview/3-light-assembled.png) | ![文字退场后 Z 加速冲向镜头](preview/4-z-approach.png) |

## 视觉与动效设计

- **统一 3D 侧视透视圆柱**：三根滚木分别对应 GLM Logo「Z」的三个笔画（顶横、斜干、底横），顶/底横直径 `38px`、斜木 `52px`（粗细比 `1.37:1`）。平切端面统一采用 `k = 0.35` 侧视椭圆，斜切口采用贴合圆柱边缘的斜切椭圆面，告别生硬的大正圆截面与梯形条。
- **3D 矩阵投影年轮自转**：年轮与裂纹置于各自投影容器中绕局部圆心匀速连续自转，转动时严格沿着真实椭圆轨道呈现透视缩短效果，无晃动、无越界、无周期断层。
- **与应用一致的纯色背景与排版**：启动画面全程采用 ZCode 原生主题纯色背景（深色 `#161616` / 浅色 `#f8f8f8`），取消中途变色圆遮罩。下方「滚了木」对齐应用 `--font-sans` 字体栈与前景色（深色 `#f5f5f5` / 浅色 `#171717`），三字等大 **`56px`**，总宽 **`236px`** 左右严格齐平 Logo 边缘，水平字距与垂直留白均为 **`34px`**（`56 / 34 ≈ 1.618` 黄金比例网格）。
- **1.6 秒四段丝滑节奏**：
  1. 三根木头错峰（`0s / 0.06s / 0.12s`）带景深缩放弧线翻滚入场，并柔和过冲阻尼回正；
  2. 合体瞬间「滚了木」轻盈上浮显现，与拼好的 Z 顺接微弹呼吸；
  3. 蓄力轻缩前，「滚了木」顺势向下微退淡出，避免与放大的 Z 发生重叠；
  4. Z 加速冲向镜头并柔滑淡出融入纯色背景，无缝交接给 React 应用界面。

## 先预览一下（不用关 ZCode）

双击 **`预览动画.html`**，用浏览器打开即可实时播放：底部有「重播」「切换深色 / 浅色」「0.25× 慢放」「循环」。
它使用和正式版完全相同的源文件与交接逻辑，节奏与真机一致。

预览页由 `node tools/make-preview-page.js` 从 `mod/` 生成，修改源文件后重新生成即可。

## 怎么装

前置条件：Windows 版 **ZCode 4.2.4** 与 **Node.js**（若仓库中不含 `dist/app.asar`，安装脚本会自动用 Node.js 现场构建）。

1. 克隆或下载本仓库到本地
2. 双击 **`安装滚木开机动画.cmd`**
3. 脚本会校验本机原版 `app.asar` 指纹；若本地尚无 `dist/app.asar`，会自动基于你的本机原版现场构建补丁并校验 SHA-256
4. 按提示**完全退出 ZCode**（缩到托盘的话也要在托盘里退出）
5. 脚本自动备份原文件为 `app.asar.orig`、换入修改版并重新打开 ZCode

> 出于版权与仓库体积考虑，本仓库不包含 `dist/`（约 380 MB）和 `orig/`（原版客户端抽取文件），仅分发原创素材、样式、动画与构建脚本。

## 怎么还原

双击 **`还原原版.cmd`**，同样按提示退出 ZCode，脚本会用备份换回原版。

也可以手动还原：退出 ZCode 后，把
`%LOCALAPPDATA%\Programs\ZCode\resources\app.asar.orig` 复制覆盖同目录下的 `app.asar`。

## 需要知道的

- **只对应 ZCode 4.2.4。** 脚本会校验当前 `app.asar` 的 SHA-256 指纹，版本不一致会拒绝安装，避免把程序弄坏。
- **ZCode 自动更新后 mod 会失效**（更新会整个覆盖安装目录）。切勿在更新后强行装回旧版 `app.asar`，需要对新版重新制作。
- 系统开启「减少动态效果」时会跳过动画，直接显示静态拼好的滚木 Z 与「滚了木」。
- 动画总长 `1.6s`，比原版 `0.72s` logo 弹出多约 `0.9s`。若 React 在动画结束前尚未就绪，会停在同底色画面等待（与原版逻辑一致，最长 3 秒兜底）。

## 改了什么

| 位置 | 改动 |
|---|---|
| `out/renderer/index.html` | 启动画面换成三根 3D 侧视滚木 + 「滚了木」文字 + 1.6s 动画；新增同步读主题的内联脚本 |
| `out/renderer/assets/index-DbhtNMP4.js` | 动画兜底超时 `1e3` → `2e3`，给 `1.6s` 动画留足时间 |
| `out/renderer/assets/styles-B7CTpZLv.js` | 标题栏 / 对话框里的两个内联 logo 组件换成单色「三木 Z」 |
| `out/main/index.js` | 「关于」窗口的 logo 换成单色「三木 Z」 |
| `out/renderer/assets/icon-glm-for-dark-*.png` / `-light-*.png` | 换成彩色三木 Z（代码里未引用，顺手替换） |

单色版在 `13px`（标题栏）下是清晰的 Z，放大后能看到三个端面的分割线。未改动任务栏 / exe 图标、模型列表里的 Z.ai 服务商图标及 `zai-logo-*.png`。

## 一个必须守住的时间约束

入口脚本监听 `.startup-logo-shell` 的 `animationend` 事件来交接给 React，该事件会从子元素冒泡上来。
因此**所有子元素的有限动画都必须在不早于外壳动画结束（`1.6s`）的时刻结束**（三根木头入场动画均以 `1.6s` 起步带延迟收尾；年轮旋转是 `infinite`，不会触发；`.splash-title` 位于 `.startup-logo-shell` 同级，不会冒泡到外壳）。`tools/verify-mod.js` 会校验这一点。

## 目录结构

- `mod/` — 开机画面的 HTML / CSS / 主题脚本源文件
- `art/` — 1024px 合成图标 `glm-z-1024.png` 及草稿预览页
- `preview/` — 动画关键帧展示图与单色版预览图
- `预览动画.html` — 单文件实时预览页（双击浏览器打开）
- `安装滚木开机动画.cmd` / `apply-mod.ps1` — 一键自动构建、备份与安装脚本
- `还原原版.cmd` / `restore-mod.ps1` — 一键还原原版脚本
- `tools/`
  - `asar-tool.js` — 无依赖 asar 读取/解包工具
  - `build-mod.js` — 从本机原版 `app.asar` 生成修改版（重算 offset 与 SHA-256）
  - `verify-mod.js` — 校验未改文件逐字节一致、三个 JS 包语法与动画时序约束
  - `e2e-splash.js` — 使用真实入口交接逻辑做无头 Chrome 端到端测试
  - `preview.js` — 截取指定毫秒数的动画关键帧
  - `make-preview-page.js` — 从 `mod/` 生成 `预览动画.html`
  - `render-png.js` — 从 `mod/splash.html` 合成并渲染 `art/glm-z-1024.png`

## 二次开发命令

```powershell
# 重渲图标、重生成预览页、构建并校验（若已安装 mod，请传入原版备份 app.asar.orig 路径）
node tools/render-png.js
node tools/make-preview-page.js
node tools/build-mod.js "$env:LOCALAPPDATA\Programs\ZCode\resources\app.asar.orig"
node tools/verify-mod.js "$env:LOCALAPPDATA\Programs\ZCode\resources\app.asar.orig"
node tools/e2e-splash.js
```

修改后计算新的 `dist\app.asar` SHA-256，并同步更新到 `apply-mod.ps1` 与 `restore-mod.ps1` 的 `$modHash`（注意保持两个 `.ps1` 文件为 UTF-8 with BOM 编码）。
