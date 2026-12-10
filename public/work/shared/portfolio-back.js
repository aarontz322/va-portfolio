/* Lightweight defensive helper for portfolio back links & standalone modal controls */
(() => {
  if (window.__KIRO_ENGINE_ACTIVE__) return;

  const prefersReduced = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.querySelectorAll("[data-scroll-top]").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: prefersReduced() ? "instant" : "smooth" });
    });
  });

  document.querySelectorAll("[data-open-dialog]").forEach((trigger) => {
    trigger.addEventListener("click", (e) => {
      const id = trigger.getAttribute("data-open-dialog");
      const dlg = id ? document.getElementById(id) : null;
      if (dlg && typeof dlg.showModal === "function") {
        e.preventDefault();
        if (!dlg.open) dlg.showModal();
      }
    });
  });

  document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-close-dialog");
      const dlg = id ? document.getElementById(id) : null;
      if (dlg && dlg.open && typeof dlg.close === "function") dlg.close();
    });
  });
})();
