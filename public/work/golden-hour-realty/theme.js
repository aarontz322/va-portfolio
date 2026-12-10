"use strict";

(() => {
  const HOMES = {
    "glass-house": {
      name: "The Glass House",
      specs: "Featured Showcase · 4 beds · 3 baths · Sunset balcony",
      img: "/work/golden-hour-realty/assets/nb-s1-exterior.webp",
      alt: "The Glass House exterior illuminated at golden hour",
    },
    "maple-porch-bungalow": {
      name: "Maple Porch Bungalow",
      specs: "Durham, NC · $385,000 · 2 beds · 1 bath · 1,180 sq ft",
      img: "/work/golden-hour-realty/assets/porch.webp",
      alt: "Shaded porch and green door of Maple Porch Bungalow",
    },
    "grove-brick-ranch": {
      name: "Grove Brick Ranch",
      specs: "Raleigh, NC · $449,000 · 3 beds · 2 baths · 1,560 sq ft",
      img: "/work/golden-hour-realty/assets/brick-house.webp",
      alt: "Single-story red-brick ranch beneath oak trees",
    },
    "bluebird-townhouse": {
      name: "Bluebird Townhouse",
      specs: "Hillsborough, NC · $415,000 · 3 beds · 2.5 baths · 1,430 sq ft",
      img: "/work/golden-hour-realty/assets/blue-house.webp",
      alt: "Two-story blue clapboard townhouse from the sidewalk",
    },
  };

  const tourHome = document.getElementById("tour-home");
  const tourPreviewImg = document.getElementById("tour-preview-img");
  const tourPreviewTitle = document.getElementById("tour-preview-title");
  const tourPreviewSpecs = document.getElementById("tour-preview-specs");
  const tourForm = document.getElementById("tour-form");
  const tourStatus = document.getElementById("tour-status");
  const tourSummaryText = document.getElementById("tour-summary-text");
  const downloadTourBtn = document.getElementById("download-tour-btn");

  function syncHomePreview() {
    if (!tourHome) return;
    const item = HOMES[tourHome.value] || HOMES["glass-house"];
    if (tourPreviewImg) {
      tourPreviewImg.src = item.img;
      tourPreviewImg.alt = item.alt;
    }
    if (tourPreviewTitle) tourPreviewTitle.textContent = item.name;
    if (tourPreviewSpecs) tourPreviewSpecs.textContent = item.specs;
    if (tourStatus) tourStatus.hidden = true;
  }

  const requested = new URLSearchParams(window.location.search).get("home");
  if (tourHome && requested && Object.hasOwn(HOMES, requested)) {
    tourHome.value = requested;
  }
  syncHomePreview();
  tourHome?.addEventListener("change", syncHomePreview);

  let lastBrief = "";
  tourForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(tourForm);
    const home = HOMES[data.get("home")] || HOMES["glass-house"];
    const lines = [
      home.name,
      `${data.get("day")} · ${data.get("time")}`,
    ];
    const q = String(data.get("question") || "").trim();
    if (q) lines.push(`Question: ${q}`);
    lastBrief = lines.join("\n");
    if (tourSummaryText) tourSummaryText.textContent = lastBrief;
    if (tourStatus) tourStatus.hidden = false;
  });

  downloadTourBtn?.addEventListener("click", () => {
    if (!lastBrief) return;
    const text = `GOLDEN HOUR REALTY / TOUR BRIEF\n\n${lastBrief}\n\nDemo brief prepared locally on this device.`;
    if (window.SiteFile?.save) {
      window.SiteFile.save("golden-hour-realty-tour-brief.txt", text);
    }
  });

  // Home Valuation Brief estimator
  const AREA_RATES = {
    durham: { label: "Durham", rate: 295 },
    raleigh: { label: "Raleigh", rate: 315 },
    "chapel-hill": { label: "Chapel Hill", rate: 345 },
    hillsborough: { label: "Hillsborough", rate: 275 },
  };
  const currency = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });

  const valForm = document.getElementById("valuation-form");
  const valOutput = document.getElementById("valuation-output");
  const valRange = document.getElementById("valuation-range");
  const valNote = document.getElementById("valuation-note");

  valForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(valForm);
    const area = AREA_RATES[data.get("area")] || AREA_RATES.durham;
    const sqft = Math.max(750, Math.min(6500, Number(data.get("sqft")) || 1850));
    const beds = Number(data.get("beds")) || 3;
    const tier = Number(data.get("tier")) || 1.0;

    const bedBonus = beds >= 4 ? 1.06 : beds === 3 ? 1.02 : 0.97;
    const mid = Math.round((sqft * area.rate * tier * bedBonus) / 1000) * 1000;
    const low = Math.round((mid * 0.95) / 1000) * 1000;
    const high = Math.round((mid * 1.05) / 1000) * 1000;

    if (valRange) valRange.textContent = `${currency.format(low)} – ${currency.format(high)}`;
    if (valNote) {
      valNote.textContent = `${area.label} · ${sqft.toLocaleString()} sq ft · ${beds} bedrooms. Includes golden-hour architectural photography and pre-listing light walk-through.`;
    }
    if (valOutput) valOutput.hidden = false;
  });
})();
