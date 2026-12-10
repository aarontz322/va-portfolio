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

  // Sync Scene 2 diptych portrait Flow videos
  const diptychVideos = Array.from(document.querySelectorAll("[data-iso-loop]"));

  function syncLoop(vid, shouldPlay) {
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

  for (const v of diptychVideos) {
    v.addEventListener("playing", () => {
      if (!engine?.isReduced()) v.classList.add("is-playing");
    });
  }

  engine?.onProgress(({ p }) => {
    const s2Active = p >= 0.19 && p < 0.51;
    for (const v of diptychVideos) syncLoop(v, s2Active);
  });

  // Day-by-day itinerary explorer + brief builder
  const stays = { 3: "Three nights", 5: "Five nights", 7: "Seven nights" };
  const parties = { solo: "Solo traveler", two: "Two travelers", group: "Family or friends" };
  const priorities = { water: "Time by the water", food: "Local food", drives: "Coastal drives" };
  const partyNotes = {
    solo: "Ask for flexible pickup times so you can set your own pace.",
    two: "Choose one dinner together before planning the rest of the stay.",
    group: "Agree on a meeting time for dinner so everyone can spend the afternoon their own way.",
  };
  const dayVideos = {
    "villa.webp": "/work/isolara/assets/video/villa-loop.mp4",
    "coast-hero.webp": "/work/isolara/assets/video/coast-hero-loop.mp4",
    "harbor.webp": "/work/isolara/assets/video/harbor-loop.mp4",
    "sunset.webp": "/work/isolara/assets/video/sunset-loop.mp4",
  };

  let routeNights = "3";
  let routePriority = "water";
  let savedBrief = null;

  const itineraryDialog = byId("itinerary-dialog");
  const dayPhoto = byId("day-photo");
  const dayVideo = byId("day-video");
  const dayCaption = byId("day-caption");
  const dayList = byId("day-list");
  const stayBtns = Array.from(document.querySelectorAll(".stay-btn"));
  const prioritySelect = byId("route-priority");

  function showDayMedia(day) {
    dayPhoto.src = "/work/isolara/assets/" + day.image;
    dayPhoto.alt = day.alt;
    dayCaption.textContent = day.caption;
    const videoSrc = dayVideos[day.image];
    const reduced = engine ? engine.isReduced() : false;
    if (!videoSrc || reduced || !itineraryDialog?.open) {
      if (dayVideo && !dayVideo.paused) dayVideo.pause();
      dayVideo?.classList.remove("is-playing");
      return;
    }
    if (dayVideo.dataset.loadedSrc !== videoSrc) {
      dayVideo.classList.remove("is-playing");
      dayVideo.dataset.loadedSrc = videoSrc;
      dayVideo.src = videoSrc;
    }
    dayVideo.play().catch(() => {});
  }

  dayVideo?.addEventListener("playing", () => {
    if (!engine?.isReduced()) dayVideo.classList.add("is-playing");
  });

  function getCoastalDays(nights, priority) {
    return typeof coastalDays === "function" ? coastalDays(nights, priority) : [];
  }

  function renderItinerary() {
    const days = getCoastalDays(routeNights, routePriority);
    byId("route-length-text").textContent = stays[routeNights] || "Three nights";
    for (const btn of stayBtns) {
      btn.setAttribute("aria-pressed", String(btn.dataset.nights === routeNights));
    }
    if (prioritySelect) prioritySelect.value = routePriority;

    const frag = document.createDocumentFragment();
    days.forEach((day, idx) => {
      const details = document.createElement("details");
      details.setAttribute("name", "itinerary-day");
      const summary = document.createElement("summary");
      const tag = document.createElement("span");
      tag.className = "day-tag";
      tag.textContent = `Day ${idx + 1}`;
      const title = document.createElement("span");
      title.textContent = day.title;
      summary.append(tag, title);
      const p = document.createElement("p");
      p.textContent = day.plan;
      details.append(summary, p);
      if (idx === 0) details.open = true;
      details.addEventListener("toggle", () => {
        if (!details.open) return;
        for (const other of dayList.querySelectorAll("details[open]")) {
          if (other !== details) other.open = false;
        }
        showDayMedia(day);
      });
      frag.append(details);
    });
    dayList.replaceChildren(frag);
    if (days[0]) showDayMedia(days[0]);
  }

  for (const btn of stayBtns) {
    btn.addEventListener("click", () => {
      routeNights = btn.dataset.nights;
      renderItinerary();
    });
  }
  prioritySelect?.addEventListener("change", () => {
    routePriority = prioritySelect.value;
    renderItinerary();
  });

  const briefForm = byId("brief-form");
  const briefResult = byId("brief-result");

  byId("use-this-route")?.addEventListener("click", () => {
    if (briefForm) {
      briefForm.elements.nights.value = routeNights;
      briefForm.elements.priority.value = routePriority;
      briefForm.hidden = false;
      briefResult.hidden = true;
    }
    engine?.closeDialog("itinerary-dialog");
    engine?.openDialog("brief-dialog");
  });

  const obsItinerary = new MutationObserver(() => {
    if (itineraryDialog?.open) {
      renderItinerary();
    } else if (dayVideo && !dayVideo.paused) {
      dayVideo.pause();
    }
  });
  if (itineraryDialog) obsItinerary.observe(itineraryDialog, { attributes: true, attributeFilter: ["open"] });

  briefForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const { nights, party, priority } = briefForm.elements;
    const days = getCoastalDays(nights.value, priority.value);
    savedBrief = {
      summary: [stays[nights.value], parties[party.value], priorities[priority.value]].join(" · "),
      partyNote: partyNotes[party.value],
      days,
    };
    byId("result-summary").textContent = savedBrief.summary;
    byId("result-plan").textContent = savedBrief.partyNote;

    const list = byId("result-days");
    const items = days.map((day, i) => {
      const li = document.createElement("li");
      const strong = document.createElement("strong");
      strong.textContent = `Day ${i + 1} · ${day.title}`;
      const span = document.createElement("span");
      span.textContent = day.plan;
      li.append(strong, span);
      return li;
    });
    list.replaceChildren(...items);
    briefForm.hidden = true;
    briefResult.hidden = false;
    byId("result-title").focus();
  });

  byId("edit-brief")?.addEventListener("click", () => {
    savedBrief = null;
    briefResult.hidden = true;
    briefForm.hidden = false;
    briefForm.elements.nights.focus();
  });

  byId("print-brief")?.addEventListener("click", () => window.print());

  byId("download-brief")?.addEventListener("click", () => {
    if (!savedBrief) return;
    const body = [
      "ISOLARA PRIVATE JOURNEYS",
      savedBrief.summary,
      savedBrief.partyNote,
      ...savedBrief.days.map((d, i) => `Day ${i + 1} | ${d.title}\r\n${d.plan}`),
      "Sample itinerary for a fictional travel studio.",
    ].join("\r\n\r\n");
    const url = URL.createObjectURL(new Blob([body], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "ISOLARA-Journey-Brief.txt";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  // Advisor campaign film sound button
  const film = byId("campaign-film");
  byId("sound-button")?.addEventListener("click", async () => {
    if (!film) return;
    film.muted = false;
    if (film.volume === 0) film.volume = 1;
    if (film.ended) film.currentTime = 0;
    try { await film.play(); } catch { film.focus(); }
  });

  renderItinerary();
})();
