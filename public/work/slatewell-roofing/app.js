"use strict";

(() => {
  // Light-dismiss fallback for browsers without <dialog closedby="any">
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener("pointerdown", (e) => {
        pressedOutside = outside(e, dialog);
      });
      dialog.addEventListener("pointerup", (e) => {
        if (pressedOutside && outside(e, dialog)) dialog.close();
      });
    }
  }

  // Modal tabs: Pitch & Material Estimator vs Inspection Brief
  const tabs = [...document.querySelectorAll("[data-est-tab]")];
  const panels = {
    pitch: document.getElementById("panel-pitch"),
    inspection: document.getElementById("panel-inspection"),
  };
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const key = tab.dataset.estTab;
      tabs.forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
      Object.entries(panels).forEach(([k, panel]) => {
        if (panel) panel.hidden = k !== key;
      });
    });
  });

  // Roof Pitch & Material Estimator
  const footprintEl = document.getElementById("roof-footprint");
  const pitchEl = document.getElementById("roof-pitch");
  const materialEl = document.getElementById("roof-material");
  const outArea = document.getElementById("out-area");
  const outSquares = document.getElementById("out-squares");
  const outCost = document.getElementById("out-cost");
  const estSummaryBtn = document.getElementById("download-estimate-btn");
  const estStatus = document.getElementById("estimator-status");

  const RATES = {
    "Architectural Charcoal Shingle": [5.4, 7.1],
    "Class-4 Impact Shingle": [6.8, 8.9],
    "Standing Seam Metal": [11.5, 15.2],
    "Quarried Natural Slate": [21.0, 29.0],
  };

  function computeEstimate() {
    if (!footprintEl || !pitchEl || !materialEl) return null;
    const footprint = Math.max(600, Math.min(12000, Number(footprintEl.value) || 1800));
    const rise = Number(pitchEl.value) || 6;
    const slopeFactor = Math.sqrt(1 + (rise / 12) ** 2);
    const pitchSurcharge = rise >= 9 ? 1.14 : rise >= 7 ? 1.07 : 1.0;
    const area = Math.round(footprint * slopeFactor * 1.1);
    const squares = (area / 100).toFixed(1);
    const material = materialEl.value;
    const [lowRate, highRate] = RATES[material] || [6.0, 8.0];
    const low = Math.round((area * lowRate * pitchSurcharge) / 100) * 100;
    const high = Math.round((area * highRate * pitchSurcharge) / 100) * 100;

    if (outArea) outArea.textContent = `${area.toLocaleString()} sq ft`;
    if (outSquares) outSquares.textContent = `${squares} sq`;
    if (outCost) outCost.textContent = `$${low.toLocaleString()} – $${high.toLocaleString()}`;

    return { footprint, rise, material, area, squares, low, high };
  }

  [footprintEl, pitchEl, materialEl].forEach((el) => {
    el?.addEventListener("input", computeEstimate);
    el?.addEventListener("change", computeEstimate);
  });
  computeEstimate();

  estSummaryBtn?.addEventListener("click", () => {
    const res = computeEstimate();
    if (!res) return;
    const text = [
      "SLATEWELL ROOFING / ROOF PITCH & MATERIAL ESTIMATE",
      "",
      `Footprint area: ${res.footprint.toLocaleString()} sq ft`,
      `Roof pitch: ${res.rise}/12`,
      `Material tier: ${res.material}`,
      `Estimated roof surface (incl. 10% waste): ${res.area.toLocaleString()} sq ft (${res.squares} squares)`,
      `Installed ballpark range: $${res.low.toLocaleString()} – $${res.high.toLocaleString()}`,
      "",
      "Prepared locally for demonstration. Schedule an on-roof deck inspection for exact measurements.",
    ].join("\n");
    window.SiteFile?.save("slatewell-roof-estimate.txt", text);
    if (estStatus) {
      estStatus.hidden = false;
      estStatus.textContent = `Downloaded slatewell-roof-estimate.txt (${res.squares} squares, ${res.rise}/12 pitch).`;
    }
  });

  // Inspection Brief Form (preserved from estimate.html / site.js)
  const inspForm = document.getElementById("inspection-form");
  const leakDetails = document.getElementById("leak-details");
  const leakReason = document.getElementById("reason-leak");
  const inspResult = document.getElementById("inspection-result");
  const inspCopy = document.getElementById("inspection-copy");
  const downloadInspBtn = document.getElementById("download-inspection-btn");

  function syncLeakDetails() {
    if (!leakDetails || !leakReason || !inspForm) return;
    const isLeak = leakReason.checked;
    leakDetails.hidden = !isLeak;
    leakDetails.disabled = !isLeak;
    if (!isLeak) {
      inspForm.elements.location.value = "";
      inspForm.elements.weather.value = "";
    }
  }

  inspForm?.addEventListener("change", (e) => {
    if (e.target.name === "reason") syncLeakDetails();
  });
  syncLeakDetails();

  inspForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const info = new FormData(inspForm);
    const lines = ["Reason for inspection: " + info.get("reason")];
    if (info.has("location") && info.get("location")) {
      lines.push("Observed at: " + info.get("location"), "Weather pattern: " + info.get("weather"));
    }
    lines.push(
      "Roof covering: " + info.get("covering"),
      "Preferred visit window: " + info.get("window")
    );
    const details = String(info.get("details") || "").trim();
    if (details) lines.push("Additional details: " + details);
    if (inspCopy) inspCopy.textContent = lines.join("\n");
    if (inspResult) inspResult.hidden = false;
  });

  downloadInspBtn?.addEventListener("click", () => {
    if (!inspCopy) return;
    window.SiteFile?.save(
      "slatewell-inspection-request.txt",
      "SLATEWELL ROOFING / DEMO INSPECTION REQUEST\n\n" +
        inspCopy.textContent +
        "\n\nPrepared locally. A contractor has not received this request."
    );
  });

  // Film switcher inside Comparison & Film Modal
  const filmButtons = [...document.querySelectorAll("[data-roof-film]")];
  const modalVideo = document.getElementById("slatewell-modal-video");
  const modalTrack = document.getElementById("slatewell-modal-track");
  const FILMS = {
    main: {
      src: "/work/slatewell-roofing/assets/roofing_v2c_slatewell.mp4",
      poster: "/work/slatewell-roofing/assets/film-poster.webp",
      track: "",
    },
    stain: {
      src: "/work/slatewell-roofing/assets/slatewell-ceiling-stain.mp4",
      poster: "/work/slatewell-roofing/assets/ceiling-stain-poster.webp",
      track: "/work/slatewell-roofing/assets/ceiling-stain-captions.vtt",
    },
  };
  filmButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.roofFilm;
      const cfg = FILMS[key];
      if (!cfg || !modalVideo) return;
      filmButtons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      modalVideo.pause();
      modalVideo.poster = cfg.poster;
      modalVideo.src = cfg.src;
      if (modalTrack) modalTrack.src = cfg.track;
      modalVideo.load();
    });
  });
})();
