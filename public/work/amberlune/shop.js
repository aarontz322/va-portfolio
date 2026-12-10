"use strict";

(() => {
  const byId = (id) => document.getElementById(id);
  const engine = window.KiroScrollEngine;

  // Light-dismiss fallback for browsers without native dialog closedby support
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const isOutside = (e, dlg) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dlg of document.querySelectorAll('dialog[closedby="any"]')) {
      let downOutside = false;
      dlg.addEventListener("pointerdown", (e) => { downOutside = isOutside(e, dlg); });
      dlg.addEventListener("pointerup", (e) => { if (downOutside && isOutside(e, dlg)) dlg.close(); });
    }
  }

  // Sync Scene 2 & Scene 3 framed portrait Flow loop videos with scroll state
  const s2Video = byId("scene2-texture-video");
  const s3Video = byId("scene3-bottle-video");

  function syncFramedVideo(vid, shouldPlay) {
    if (!vid) return;
    const reduced = engine ? engine.isReduced() : window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const params = new URLSearchParams(window.location.search);
    const screenshotMode = params.get("screenshot") === "1";
    const anyModal = Boolean(document.querySelector("dialog[open]"));
    if (reduced || screenshotMode || document.hidden || anyModal || !shouldPlay) {
      if (!vid.paused) vid.pause();
      if (reduced || screenshotMode) vid.classList.remove("is-playing");
      return;
    }
    if (!vid.getAttribute("src") && vid.dataset.src) {
      vid.preload = "auto";
      vid.src = vid.dataset.src;
    }
    if (vid.paused) vid.play().catch(() => {});
  }

  for (const vid of [s2Video, s3Video]) {
    if (!vid) continue;
    vid.addEventListener("playing", () => {
      const reduced = engine ? engine.isReduced() : false;
      if (!reduced) vid.classList.add("is-playing");
    });
  }

  if (engine && typeof engine.onProgress === "function") {
    engine.onProgress(({ p }) => {
      syncFramedVideo(s2Video, p >= 0.19 && p < 0.51);
      syncFramedVideo(s3Video, p >= 0.43 && p < 0.77);
    });
  }

  // Bottle specs 3-view switcher inside #specs-dialog
  const views = {
    bottle: {
      img: "/work/amberlune/assets/bottle.webp",
      video: "/work/amberlune/assets/video/bottle-loop.mp4",
      alt: "Golden Drop Serum in a labeled amber glass bottle on travertine, framed by palm shadows",
      caption: "The bottle — 30 mL amber glass on sunlit travertine.",
    },
    texture: {
      img: "/work/amberlune/assets/texture.webp",
      video: "/work/amberlune/assets/video/texture-loop.mp4",
      alt: "Golden serum spread on a glass plate beside the AMBERLUNE bottle",
      caption: "The texture — lightweight golden oil that sinks in cleanly.",
    },
    "in-hand": {
      img: "/work/amberlune/assets/in-hand.webp",
      video: "/work/amberlune/assets/video/in-hand-loop.mp4",
      alt: "The campaign presenter holding the AMBERLUNE bottle and lifting the glass dropper",
      caption: "In hand — compact 30 mL proportion for nightly vanity use.",
    },
  };

  const specsDialog = byId("specs-dialog");
  const specImg = byId("spec-image");
  const specVid = byId("spec-video");
  const specCaption = byId("spec-caption");
  const viewButtons = Array.from(document.querySelectorAll(".view-chip"));
  let activeView = "bottle";

  function playSpecVideo(src) {
    if (!specVid) return;
    const reduced = engine ? engine.isReduced() : false;
    if (reduced || !specsDialog?.open) {
      if (!specVid.paused) specVid.pause();
      specVid.classList.remove("is-playing");
      return;
    }
    if (specVid.dataset.loadedSrc !== src) {
      specVid.classList.remove("is-playing");
      specVid.dataset.loadedSrc = src;
      specVid.src = src;
    }
    specVid.play().catch(() => {});
  }

  specVid?.addEventListener("playing", () => {
    if (!engine?.isReduced()) specVid.classList.add("is-playing");
  });

  for (const btn of viewButtons) {
    btn.addEventListener("click", () => {
      activeView = btn.dataset.view;
      const item = views[activeView];
      if (!item) return;
      specImg.src = item.img;
      specImg.alt = item.alt;
      specCaption.textContent = item.caption;
      for (const other of viewButtons) {
        other.setAttribute("aria-pressed", String(other === btn));
      }
      playSpecVideo(item.video);
    });
  }

  const obsSpecs = new MutationObserver(() => {
    if (specsDialog?.open) {
      playSpecVideo(views[activeView].video);
    } else if (specVid && !specVid.paused) {
      specVid.pause();
    }
  });
  if (specsDialog) obsSpecs.observe(specsDialog, { attributes: true, attributeFilter: ["open"] });

  // Routine film chapters
  const player = byId("campaign");
  const chapters = Array.from(document.querySelectorAll(".chapter-btn"));
  let requestedTime = null;

  function seekToRequest() {
    if (requestedTime === null || !player) return;
    player.currentTime = requestedTime;
    requestedTime = null;
  }

  function markChapter() {
    if (!player) return;
    let active;
    if (!player.paused && !player.ended) {
      active = chapters.filter((b) => Number(b.dataset.time) <= player.currentTime).pop();
    }
    for (const b of chapters) b.toggleAttribute("data-active", b === active);
  }

  player?.addEventListener("loadedmetadata", seekToRequest);
  for (const ev of ["timeupdate", "play", "pause", "ended"]) {
    player?.addEventListener(ev, markChapter);
  }
  for (const btn of chapters) {
    btn.addEventListener("click", () => {
      if (!player) return;
      requestedTime = Number(btn.dataset.time);
      if (player.readyState >= HTMLMediaElement.HAVE_METADATA) seekToRequest();
      player.play().catch(() => {});
    });
  }

  // Interactive Shopping Bag
  const cartKey = "amberlune:golden-drop:bag:v1";
  const unitPrice = 38;
  const maximum = 99;
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
  let quantity = 1;

  function readCount(raw) {
    const n = Number(raw);
    return Number.isInteger(n) && n >= 0 && n <= maximum ? n : 0;
  }
  function storedCount() {
    try { return readCount(localStorage.getItem(cartKey)); }
    catch { return 0; }
  }
  let count = storedCount();

  function renderBag() {
    const available = maximum - count;
    quantity = Math.min(quantity, Math.max(1, available));
    byId("qty").textContent = String(quantity);
    byId("qty-less").disabled = quantity <= 1 || !available;
    byId("qty-more").disabled = quantity >= available;
    byId("add-bag").disabled = !available;
    byId("nav-bag-count").textContent = String(count);
    byId("finale-bag-count").textContent = String(count);
    byId("bag-qty").textContent = String(count);
    byId("bag-more").disabled = count >= maximum;
    byId("empty-bag").hidden = count !== 0;
    byId("filled-bag").hidden = count === 0;
    byId("line-total").textContent = money.format(unitPrice * count);
    byId("subtotal").textContent = money.format(unitPrice * count);
  }

  function setCount(next) {
    count = Math.min(maximum, Math.max(0, next));
    byId("order-preview").hidden = true;
    byId("save-status").textContent = "";
    renderBag();
    try { localStorage.setItem(cartKey, String(count)); } catch {}
  }

  byId("qty-less")?.addEventListener("click", () => { quantity = Math.max(1, quantity - 1); renderBag(); });
  byId("qty-more")?.addEventListener("click", () => { quantity += 1; renderBag(); });
  byId("add-bag")?.addEventListener("click", () => {
    const added = quantity;
    quantity = 1;
    setCount(count + added);
  });
  byId("quick-add-btn")?.addEventListener("click", () => {
    setCount(count + 1);
    engine?.openDialog("bag-dialog");
  });
  byId("bag-less")?.addEventListener("click", () => setCount(count - 1));
  byId("bag-more")?.addEventListener("click", () => setCount(count + 1));
  byId("remove")?.addEventListener("click", () => setCount(0));

  function summaryText() {
    const bottles = count === 1 ? "bottle" : "bottles";
    return `${count} ${bottles} of AMBERLUNE Golden Drop Serum, 30 mL each. Merchandise subtotal: ${money.format(count * unitPrice)} USD.`;
  }

  byId("preview-order")?.addEventListener("click", () => {
    byId("order-text").textContent = summaryText();
    byId("order-preview").hidden = false;
    byId("save-order").focus();
  });

  byId("save-order")?.addEventListener("click", () => {
    const body = [
      "AMBERLUNE | Demo order preview",
      "",
      summaryText(),
      "",
      "Illustrative portfolio order. No order was placed or payment taken.",
    ].join("\n");
    const url = URL.createObjectURL(new Blob([body], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.download = "amberlune-demo-order.txt";
    link.href = url;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    byId("save-status").textContent = "Summary prepared for download.";
  });

  window.addEventListener("storage", (e) => {
    if (e.key === cartKey || e.key === null) {
      count = readCount(e.newValue);
      renderBag();
    }
  });

  renderBag();
})();
