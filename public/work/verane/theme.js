"use strict";

(() => {
  const COLORS = {
    cognac: { label: "Cognac", desc: "Cognac Pebbled Leather" },
    ink: { label: "Ink Black", desc: "Ink Black Pebbled Leather" },
    oxblood: { label: "Oxblood", desc: "Oxblood Pebbled Leather" },
    ivory: { label: "Ivory", desc: "Ivory Pebbled Leather" },
  };

  const VIEWS = {
    front: { file: "front.webp", caption: "Front silhouette · Cream silk scarf" },
    lock: { file: "turn-lock.webp", caption: "Brushed gold turn lock & VERANE stamp" },
    carried: { file: "carried.webp", caption: "Carried on the forearm" },
  };

  const UNIT_PRICE = 245;
  const BAG_KEY = "verane.cara.colors.v2";
  const currency = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });

  let currentColor = "cognac";
  let currentView = "front";
  const bag = { cognac: 0, ink: 0, oxblood: 0, ivory: 0 };

  function assetPath(viewKey, colorKey) {
    const suffix = colorKey === "cognac" ? "" : "-" + colorKey;
    return "/work/verane/assets/" + VIEWS[viewKey].file.replace(".webp", suffix + ".webp");
  }

  function loadBag() {
    try {
      const saved = localStorage.getItem(BAG_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved);
      Object.keys(COLORS).forEach((k) => {
        const n = Number(parsed?.[k]);
        bag[k] = Number.isSafeInteger(n) && n >= 0 ? n : 0;
      });
    } catch {
      /* ignore storage errors */
    }
  }

  function saveBag() {
    try {
      localStorage.setItem(BAG_KEY, JSON.stringify(bag));
    } catch {
      /* ignore storage errors */
    }
  }

  const previewImg = document.getElementById("cara-preview-img");
  const shadeHeading = document.getElementById("cara-shade-heading");
  const viewCaption = document.getElementById("cara-view-caption");
  const addShadeLabel = document.getElementById("add-shade-label");
  const bagContents = document.getElementById("bag-contents");
  const subtotalRow = document.getElementById("bag-subtotal-row");
  const subtotalVal = document.getElementById("bag-subtotal-val");
  const bagLiveStatus = document.getElementById("bag-live-status");

  function renderPreview() {
    if (previewImg) {
      previewImg.src = assetPath(currentView, currentColor);
      previewImg.alt = `${VIEWS[currentView].caption} in ${COLORS[currentColor].label}`;
    }
    if (shadeHeading) shadeHeading.textContent = COLORS[currentColor].desc;
    if (viewCaption) viewCaption.textContent = VIEWS[currentView].caption;
    if (addShadeLabel) addShadeLabel.textContent = COLORS[currentColor].label;

    document.querySelectorAll(".swatch-btn[data-color]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.color === currentColor));
    });
    document.querySelectorAll(".view-tab[data-view]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.view === currentView));
    });
  }

  function renderBag() {
    const totalCount = Object.values(bag).reduce((a, b) => a + b, 0);
    document.querySelectorAll("[data-bag-count]").forEach((el) => {
      el.textContent = String(totalCount);
    });

    if (!bagContents || !subtotalRow || !subtotalVal) return;

    if (totalCount === 0) {
      bagContents.hidden = true;
      bagContents.replaceChildren();
      subtotalRow.hidden = true;
      return;
    }

    const frag = document.createDocumentFragment();
    Object.entries(COLORS).forEach(([key, info]) => {
      const qty = bag[key];
      if (!qty) return;
      const row = document.createElement("div");
      row.className = "bag-row-item";

      const meta = document.createElement("div");
      meta.className = "bag-row-meta";
      const title = document.createElement("strong");
      title.textContent = `The Cara · ${info.label}`;
      const lineCost = document.createElement("span");
      lineCost.textContent = `${qty} × ${currency.format(UNIT_PRICE)} = ${currency.format(qty * UNIT_PRICE)}`;
      meta.append(title, lineCost);

      const controls = document.createElement("div");
      controls.className = "bag-qty-controls";
      const dec = document.createElement("button");
      dec.type = "button";
      dec.className = "bag-qty-btn";
      dec.textContent = "−";
      dec.setAttribute("aria-label", `Decrease ${info.label} quantity`);
      dec.addEventListener("click", () => {
        bag[key] = Math.max(0, bag[key] - 1);
        saveBag();
        renderBag();
      });

      const inc = document.createElement("button");
      inc.type = "button";
      inc.className = "bag-qty-btn";
      inc.textContent = "+";
      inc.setAttribute("aria-label", `Increase ${info.label} quantity`);
      inc.addEventListener("click", () => {
        bag[key] += 1;
        saveBag();
        renderBag();
      });

      controls.append(dec, inc);
      row.append(meta, controls);
      frag.append(row);
    });

    bagContents.replaceChildren(frag);
    bagContents.hidden = false;
    subtotalRow.hidden = false;
    subtotalVal.textContent = currency.format(totalCount * UNIT_PRICE);
  }

  document.querySelectorAll(".swatch-btn[data-color]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentColor = btn.dataset.color;
      renderPreview();
    });
  });

  document.querySelectorAll(".view-tab[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentView = btn.dataset.view;
      renderPreview();
    });
  });

  document.getElementById("add-to-bag-btn")?.addEventListener("click", () => {
    bag[currentColor] += 1;
    saveBag();
    renderBag();
    if (bagLiveStatus) {
      bagLiveStatus.textContent = `Added The Cara in ${COLORS[currentColor].label} to your portfolio bag.`;
      bagLiveStatus.hidden = false;
    }
  });

  // Salon booking form
  const salonForm = document.getElementById("salon-form");
  const salonStatus = document.getElementById("salon-status");
  salonForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(salonForm);
    const salon = data.get("salon");
    const shade = data.get("shade");
    const date = data.get("date");
    if (salonStatus) {
      salonStatus.textContent = `Demo salon request noted for ${salon} (${shade}) on ${date}. No live reservation was booked.`;
      salonStatus.hidden = false;
    }
  });

  // Film switcher inside film-dialog
  const modalVideo = document.getElementById("verane-modal-video");
  const FILMS = {
    campaign: {
      src: "/work/verane/assets/fashion_v2-voice-v2.mp4",
      poster: "/work/verane/assets/film-poster.webp",
    },
    comparison: {
      src: "/work/verane/assets/verane-cara-color-comparison-voice-v2.mp4",
      poster: "/work/verane/assets/cara-four-colors.webp",
    },
  };
  document.querySelectorAll(".view-tab[data-film]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const film = FILMS[btn.dataset.film];
      if (!film || !modalVideo) return;
      document.querySelectorAll(".view-tab[data-film]").forEach((b) => {
        b.setAttribute("aria-pressed", String(b === btn));
      });
      modalVideo.pause();
      modalVideo.poster = film.poster;
      modalVideo.src = film.src;
      modalVideo.load();
      modalVideo.play().catch(() => {});
    });
  });

  loadBag();
  renderPreview();
  renderBag();
})();
