"use strict";

(() => {
  const byId = (id) => document.getElementById(id);
  const engine = window.KiroScrollEngine;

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

  // Sync Scene 2 triptych videos & Scene 3 masked foreground video
  const triptychVideos = Array.from(document.querySelectorAll("[data-siv-loop]"));
  const s3BgVideo = byId("s3-bg-video");
  const s3FgVideo = byId("s3-fg-video");

  function syncLoopVideo(vid, shouldPlay) {
    if (!vid) return;
    const reduced = engine ? engine.isReduced() : false;
    const screenshotMode = new URLSearchParams(window.location.search).get("screenshot") === "1";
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

  for (const vid of [...triptychVideos, s3FgVideo]) {
    if (!vid) continue;
    vid.addEventListener("playing", () => {
      if (!engine?.isReduced()) vid.classList.add("is-playing");
      if (vid === s3FgVideo && s3BgVideo && Math.abs(s3FgVideo.currentTime - s3BgVideo.currentTime) > 0.08) {
        try { s3FgVideo.currentTime = s3BgVideo.currentTime; } catch {}
      }
    });
  }

  engine?.onProgress(({ p }) => {
    const s2Active = p >= 0.19 && p < 0.51;
    const s3Active = p >= 0.43 && p < 0.77;
    for (const v of triptychVideos) syncLoopVideo(v, s2Active);
    syncLoopVideo(s3FgVideo, s3Active);
    if (s3Active && s3FgVideo && s3BgVideo && Math.abs(s3FgVideo.currentTime - s3BgVideo.currentTime) > 0.08) {
      try { s3FgVideo.currentTime = s3BgVideo.currentTime; } catch {}
    }
  });

  // Collection Inspector
  const collection = {
    pendant: {
      name: "Fold Pendant",
      price: 145,
      unit: "each · USD Demo price",
      desc: "A diagonal ridge divides a softly rounded oval into two reflective planes on a fine cable chain.",
      productAlt: "Fold Pendant, polished silver tone",
      wornAlt: "The Fold Pendant worn on the model",
    },
    cuff: {
      name: "Fold Cuff",
      price: 185,
      unit: "each · USD Demo price",
      desc: "A broad silver-tone curve with an open back and crisp central fold.",
      productAlt: "Fold Cuff, polished silver tone",
      wornAlt: "The Fold Cuff worn on the model's wrist",
    },
    studs: {
      name: "Fold Studs",
      price: 95,
      unit: "per pair · USD Demo price",
      desc: "Two compact sculpted folds that sit close to the ear and catch side light.",
      productAlt: "Fold Studs, polished silver tone",
      wornAlt: "The Fold Studs worn on the model",
    },
  };

  let activePiece = "pendant";
  let activeAngle = "product";
  const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  const pieceTabs = Array.from(document.querySelectorAll("[data-piece-tab]"));
  const angleBtns = Array.from(document.querySelectorAll("[data-angle]"));

  function renderInspector() {
    const item = collection[activePiece];
    const worn = activeAngle === "worn";
    const photo = byId("inspector-photo");
    photo.src = `/work/sivrenne/assets/${activePiece}${worn ? "-worn" : ""}.webp`;
    photo.alt = worn ? item.wornAlt : item.productAlt;
    byId("inspector-desc").textContent = item.desc;
    byId("inspector-price").textContent = usd.format(item.price);
    byId("inspector-unit").textContent = item.unit;
    for (const tab of pieceTabs) tab.setAttribute("aria-selected", String(tab.dataset.pieceTab === activePiece));
    for (const btn of angleBtns) btn.setAttribute("aria-pressed", String(btn.dataset.angle === activeAngle));
  }

  for (const tab of pieceTabs) {
    tab.addEventListener("click", () => {
      activePiece = tab.dataset.pieceTab;
      renderInspector();
    });
  }
  for (const btn of angleBtns) {
    btn.addEventListener("click", () => {
      activeAngle = btn.dataset.angle;
      renderInspector();
    });
  }

  // Neckline Styling Guide
  const looks = {
    crew: {
      alt: "The Fold Pendant resting over a midnight indigo crew neck.",
      note: "The dark knit gives the pendant a solid backdrop and leaves its outline easy to see.",
    },
    vneck: {
      alt: "The Fold Pendant framed by the two sides of an indigo V neck.",
      note: "The V draws the eye down the chain. A little space between the pendant and the point of the neckline keeps the two shapes distinct.",
    },
    collar: {
      alt: "The Fold Pendant worn inside the open collar of a white shirt.",
      note: "The open collar makes a soft frame. Leave the pendant inside the shirt opening so the tips of the collar sit to either side.",
    },
  };

  const lookBtns = Array.from(document.querySelectorAll("[data-look]"));
  for (const btn of lookBtns) {
    btn.addEventListener("click", () => {
      const key = btn.dataset.look;
      const look = looks[key];
      if (!look) return;
      const img = byId("look-photo");
      img.src = `/work/sivrenne/assets/${key}.webp`;
      img.alt = look.alt;
      byId("look-note").textContent = look.note;
      for (const b of lookBtns) b.setAttribute("aria-checked", String(b === btn));
    });
  }

  // Campaign film sound toggle
  const film = byId("fold-film");
  byId("film-sound-btn")?.addEventListener("click", async () => {
    if (!film) return;
    film.muted = false;
    if (film.volume === 0) film.volume = 1;
    if (film.ended) film.currentTime = 0;
    try { await film.play(); } catch { film.focus(); }
  });

  // Shared localStorage Shopping Bag (compatible with subpages)
  const storageKey = "sivrenne.fold.bag.v1";
  let quantities = {};

  function loadBag() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
      quantities = {};
      for (const id of Object.keys(collection)) {
        if (Number.isSafeInteger(saved?.[id]) && saved[id] > 0) quantities[id] = saved[id];
      }
    } catch {}
  }

  function saveBag() {
    try { localStorage.setItem(storageKey, JSON.stringify(quantities)); } catch {}
  }

  function renderBag() {
    const container = byId("bag-items");
    const frag = document.createDocumentFragment();
    let totalCount = 0;
    let subtotal = 0;

    for (const [id, piece] of Object.entries(collection)) {
      const qty = quantities[id] || 0;
      if (!qty) continue;
      totalCount += qty;
      subtotal += qty * piece.price;

      const row = document.createElement("article");
      row.className = "bag-row";
      row.dataset.piece = id;

      const img = document.createElement("img");
      img.src = `/work/sivrenne/assets/${id}.webp`;
      img.alt = piece.name;
      img.width = 68;
      img.height = 76;

      const info = document.createElement("div");
      const title = document.createElement("h3");
      title.textContent = piece.name;
      const priceLine = document.createElement("p");
      priceLine.textContent = `${usd.format(piece.price)} ${id === "studs" ? "per pair" : "each"} · Line ${usd.format(qty * piece.price)}`;

      const actions = document.createElement("div");
      actions.className = "bag-row-actions";

      const qtyBox = document.createElement("div");
      qtyBox.className = "qty-box";
      qtyBox.setAttribute("role", "group");
      qtyBox.setAttribute("aria-label", `${piece.name} quantity`);

      const lessBtn = document.createElement("button");
      lessBtn.type = "button";
      lessBtn.textContent = "−";
      lessBtn.setAttribute("aria-label", `Decrease ${piece.name} quantity`);
      lessBtn.addEventListener("click", () => updateBag(id, qty - 1));

      const out = document.createElement("output");
      out.textContent = String(qty);

      const moreBtn = document.createElement("button");
      moreBtn.type = "button";
      moreBtn.textContent = "+";
      moreBtn.setAttribute("aria-label", `Increase ${piece.name} quantity`);
      moreBtn.addEventListener("click", () => updateBag(id, qty + 1));

      qtyBox.append(lessBtn, out, moreBtn);

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "text-link-btn";
      removeBtn.textContent = "Remove";
      removeBtn.addEventListener("click", () => updateBag(id, 0));

      actions.append(qtyBox, removeBtn);
      info.append(title, priceLine, actions);
      row.append(img, info);
      frag.append(row);
    }

    container.replaceChildren(frag);
    document.querySelectorAll("[data-bag-count]").forEach((el) => {
      el.textContent = String(totalCount);
    });
    byId("bag-empty").hidden = totalCount > 0;
    byId("bag-summary").hidden = totalCount === 0;
    byId("bag-subtotal").textContent = usd.format(subtotal);
  }

  function updateBag(id, nextQty) {
    loadBag();
    if (nextQty <= 0) delete quantities[id];
    else quantities[id] = nextQty;
    saveBag();
    renderBag();
    byId("bag-live").textContent = `${collection[id].name} updated. Subtotal ${byId("bag-subtotal").textContent}.`;
  }

  byId("inspector-add")?.addEventListener("click", () => {
    loadBag();
    updateBag(activePiece, (quantities[activePiece] || 0) + 1);
    engine?.closeDialog("collection-dialog");
    engine?.openDialog("bag-dialog");
  });

  // Ensure clicking "Browse collection" inside bag closes bag cleanly first
  document.querySelector('#bag-dialog [data-open-dialog="collection-dialog"]')?.addEventListener("click", () => {
    engine?.closeDialog("bag-dialog");
  });

  window.addEventListener("storage", (e) => {
    if (e.key === storageKey || e.key === null) {
      loadBag();
      renderBag();
    }
  });

  loadBag();
  renderBag();
  renderInspector();
})();
