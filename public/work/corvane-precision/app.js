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

  // Tolerance & RFQ Configurator
  const form = document.getElementById("quote-form");
  const part = document.getElementById("part");
  const revision = document.getElementById("revision");
  const quantity = document.getElementById("quantity");
  const material = document.getElementById("material");
  const tolerance = document.getElementById("tolerance");
  const finish = document.getElementById("finish");
  const file = document.getElementById("drawing");
  const clearFile = document.getElementById("clear-file");
  const sample = document.getElementById("sample");
  const notes = document.getElementById("notes");
  const formStatus = document.getElementById("form-status");
  const result = document.getElementById("result");
  const lines = document.getElementById("brief-lines");
  const downloadBtn = document.getElementById("download");
  const editBtn = document.getElementById("edit");
  const downloadStatus = document.getElementById("download-status");

  const outLead = document.getElementById("out-lead");
  const outInspect = document.getElementById("out-inspect");
  const outCert = document.getElementById("out-cert");

  const TOLERANCE_META = {
    '±0.005" Standard Mill': { lead: "5 business days", inspect: "First-article + sample", cert: "Material mill cert" },
    '±0.001" Precision Bore': { lead: "7 business days", inspect: "100% critical bores", cert: "Dimensional sheet" },
    '±0.0005" Aerospace CMM': { lead: "10 business days", inspect: "100% CMM granite scan", cert: "AS9102 FAIR + trace" },
  };

  let reviewed = [];

  function updateSpecReadout() {
    const meta = TOLERANCE_META[tolerance?.value] || TOLERANCE_META['±0.001" Precision Bore'];
    const qty = Number(quantity?.value) || 24;
    const batchBonus = qty >= 100 ? " (+2d batch)" : "";
    if (outLead) outLead.textContent = meta.lead + batchBonus;
    if (outInspect) outInspect.textContent = meta.inspect;
    if (outCert) outCert.textContent = meta.cert;
  }

  function refreshForm() {
    if (!part || !clearFile || !sample || !form) return;
    part.setCustomValidity(part.value && !part.value.trim() ? "Enter a part name or drawing number." : "");
    clearFile.hidden = !file.files.length;
    sample.hidden = [part, revision, notes].some((f) => f && f.value.trim());
    updateSpecReadout();
  }

  form?.addEventListener("input", () => {
    if (formStatus) formStatus.textContent = "";
    refreshForm();
  });
  form?.addEventListener("change", refreshForm);

  clearFile?.addEventListener("click", () => {
    file.value = "";
    refreshForm();
    file.focus();
  });

  sample?.addEventListener("click", () => {
    part.value = "Mounting bracket BRK-204";
    revision.value = "B";
    quantity.value = "24";
    material.value = "6061-T6 Aluminum";
    tolerance.value = '±0.001" Precision Bore';
    finish.value = "Bead Blast + Clear Anodize";
    notes.value = "Include mounting hole spacing and clevis bore concentricity in the batch CMM report.";
    refreshForm();
    if (formStatus) formStatus.textContent = "Sample bracket loaded. Adjust any tolerance or quantity field.";
    part.focus();
  });

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    refreshForm();
    if (!form.reportValidity()) return;
    reviewed = [
      ["Part reference", part.value.trim()],
      ["Revision", revision.value.trim()],
      ["Quantity", String(quantity.valueAsNumber)],
      ["Material", material.value],
      ["Tolerance class", tolerance.value],
      ["Finish", finish.value],
      ["Drawing file", file.files[0]?.name || ""],
      ["Notes", notes.value.trim()],
    ].filter(([, value]) => value);

    lines.replaceChildren(
      ...reviewed.map(([label, value]) => {
        const row = document.createElement("div");
        const dt = document.createElement("dt");
        const dd = document.createElement("dd");
        dt.textContent = label;
        dd.textContent = value;
        row.append(dt, dd);
        return row;
      })
    );
    if (downloadStatus) downloadStatus.textContent = "";
    form.hidden = true;
    result.hidden = false;
    document.getElementById("result-title")?.focus();
  });

  editBtn?.addEventListener("click", () => {
    result.hidden = true;
    form.hidden = false;
    part?.focus();
  });

  downloadBtn?.addEventListener("click", () => {
    if (!reviewed.length) return;
    const body = [
      "CORVANE PRECISION",
      "Tolerance & Drawing Brief",
      "",
      ...reviewed.map(([label, value]) => `${label}: ${value}`),
      "",
      "Attach your STEP/PDF drawing separately when sending to manufacturing.",
      "Fictional portfolio project. No quote request has been transmitted.",
    ];
    window.SiteFile?.save("Corvane-Precision-Drawing-Brief.txt", body.join("\n"));
    if (downloadStatus) downloadStatus.textContent = "Brief downloaded as Corvane-Precision-Drawing-Brief.txt.";
  });

  refreshForm();

  // Shop Stage Switcher + Format Switcher in Film Modal
  const stageTabs = [...document.querySelectorAll("[data-corvane-stage]")];
  const stageImg = document.getElementById("corvane-stage-img");
  const stageCaption = document.getElementById("corvane-stage-caption");
  const STAGES = {
    mill: {
      src: "/work/corvane-precision/assets/mill.webp",
      alt: "A spiral CNC end mill cutting a pocket in an aluminum block.",
      caption: "Machine to print: 5-axis toolpaths follow drawing geometry and material callout.",
    },
    inspection: {
      src: "/work/corvane-precision/assets/inspection.webp",
      alt: "Plant manager holding the finished aluminum bracket at the CMM inspection bench.",
      caption: "Inspect each batch: critical bores and datums are verified on granite.",
    },
    tray: {
      src: "/work/corvane-precision/assets/tray.webp",
      alt: "Finished aluminum brackets arranged in a protective foam shipping tray.",
      caption: "Ship with the report: serialized lot traveler accompanies the foam tray.",
    },
  };

  stageTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const cfg = STAGES[tab.dataset.corvaneStage];
      if (!cfg || !stageImg || !stageCaption) return;
      stageTabs.forEach((t) => t.setAttribute("aria-pressed", String(t === tab)));
      stageImg.src = cfg.src;
      stageImg.alt = cfg.alt;
      stageCaption.textContent = cfg.caption;
    });
  });

  const film = document.getElementById("campaign");
  const formatButtons = [...document.querySelectorAll("[data-corvane-format]")];
  const FILM_FORMATS = {
    portrait: {
      src: "/work/corvane-precision/assets/corvane_v1.mp4",
      poster: "/work/corvane-precision/assets/presenter.webp",
    },
    square: {
      src: "/work/corvane-precision/assets/corvane_v1_1x1.mp4",
      poster: "/work/corvane-precision/assets/presenter-square.webp",
    },
  };

  formatButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const cfg = FILM_FORMATS[btn.dataset.corvaneFormat];
      if (!cfg || !film) return;
      formatButtons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      const wasPlaying = !film.paused && !film.ended;
      const t = film.currentTime || 0;
      film.pause();
      film.poster = cfg.poster;
      film.src = cfg.src;
      film.addEventListener(
        "loadedmetadata",
        () => {
          if (t > 0 && t < film.duration) film.currentTime = t;
          if (wasPlaying) film.play().catch(() => {});
        },
        { once: true }
      );
      film.load();
    });
  });
})();
