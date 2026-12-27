// Loaded before the styles so the page never flashes the wrong theme.
(() => {
  const root = document.documentElement;
  const saved = localStorage.getItem("job-hunt:theme");
  root.dataset.theme = saved || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

  addEventListener("DOMContentLoaded", () => {
    const button = document.getElementById("theme");
    const label = () => (button.textContent = root.dataset.theme === "dark" ? "Light mode" : "Dark mode");
    button.onclick = () => {
      root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
      localStorage.setItem("job-hunt:theme", root.dataset.theme);
      label();
    };
    label();
  });
})();
