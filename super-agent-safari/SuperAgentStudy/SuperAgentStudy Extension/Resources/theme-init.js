/* theme-init.js — 尽早应用主题，避免首屏闪烁。
 * 独立成外部文件是因为 MV3 扩展 CSP 禁止内联 <script>（script-src 'self'）。
 * 在 study.html 的 <head> 中同步加载，先于 CSS 设置 <html data-theme>。 */
(function () {
  try {
    var t = localStorage.getItem("sa2_theme_v1") || "warm";
    if (/^(cold|warm|dark)$/.test(t)) document.documentElement.setAttribute("data-theme", t);
  } catch (e) {}
})();
