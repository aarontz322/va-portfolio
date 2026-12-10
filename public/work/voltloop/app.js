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

  const get = (id) => document.getElementById(id);

  // Interval Session Timer (preserved from training.js)
  const fields = [get("work"), get("rest"), get("rounds")];
  const clock = get("clock");
  const label = get("clock-label");
  const control = get("main-timer");
  const reset = get("reset-timer");
  const timerForm = get("timer-form");
  let mode = "idle";
  let phases = [];
  let phaseIndex = 0;
  let end = 0;
  let remaining = 0;
  let tickId;

  function display(seconds) {
    const value = Math.max(0, Math.ceil(seconds));
    const minutes = String(Math.floor(value / 60)).padStart(2, "0");
    if (clock) clock.textContent = minutes + ":" + String(value % 60).padStart(2, "0");
  }

  function prepare() {
    clearInterval(tickId);
    mode = "idle";
    phaseIndex = 0;
    phases = [];
    if (!fields[0] || !fields[1] || !fields[2]) return;
    const [work, rest, rounds] = fields.map((field) => Number(field.value));
    for (let round = 1; round <= rounds; round += 1) {
      phases.push({ name: "Work", seconds: work, round });
      if (round < rounds) phases.push({ name: "Rest", seconds: rest, round });
    }
    for (const field of fields) field.disabled = false;
    if (label) label.textContent = "Total session time";
    if (control) control.textContent = "Start timer";
    if (reset) reset.hidden = true;
    display(work * rounds + rest * (rounds - 1));
  }

  function phaseLabel() {
    const phase = phases[phaseIndex];
    return `${phase.name} · Round ${phase.round} of ${get("rounds").value}`;
  }

  function refresh() {
    if (mode !== "running") return;
    const now = Date.now();
    while (now >= end) {
      phaseIndex += 1;
      if (phaseIndex === phases.length) {
        clearInterval(tickId);
        mode = "finished";
        if (label) label.textContent = "Session complete";
        if (control) control.textContent = "Start again";
        display(0);
        return;
      }
      end += phases[phaseIndex].seconds * 1000;
      if (label) label.textContent = phaseLabel();
    }
    display((end - now) / 1000);
  }

  function start(milliseconds) {
    mode = "running";
    end = Date.now() + milliseconds;
    if (label) label.textContent = phaseLabel();
    if (control) control.textContent = "Pause";
    for (const field of fields) field.disabled = true;
    if (reset) reset.hidden = false;
    refresh();
    tickId = setInterval(refresh, 160);
  }

  timerForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    if (mode === "running") {
      refresh();
      if (mode === "finished") return;
      remaining = Math.max(0, end - Date.now());
      clearInterval(tickId);
      mode = "paused";
      if (label) label.textContent = "Paused · " + phaseLabel();
      if (control) control.textContent = "Resume";
      return;
    }
    if (mode === "finished") prepare();
    start(mode === "paused" ? remaining : phases[0].seconds * 1000);
  });

  for (const field of fields) field?.addEventListener("change", prepare);
  reset?.addEventListener("click", () => {
    prepare();
    control?.focus();
  });
  document.addEventListener("visibilitychange", refresh);
  prepare();

  // Kit Photography & Campaign Film / Walkthrough Controls
  const photo = get("set-image");
  const photos = {
    set: ["/work/voltloop/assets/band-set.webp", "Black, electric blue and volt yellow fabric bands stacked beside the VOLTLOOP pouch"],
    training: ["/work/voltloop/assets/training.webp", "A coach stretching the blue VOLTLOOP band between both hands"],
  };
  const photoTabs = [...document.querySelectorAll("[data-photo]")];
  photoTabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      const cfg = photos[btn.dataset.photo];
      if (!cfg || !photo) return;
      photoTabs.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      photo.src = cfg[0];
      photo.alt = cfg[1];
    });
  });

  const player = get("campaign-film");
  const videoTabs = [...document.querySelectorAll("[data-volt-video]")];
  const VIDEOS = {
    campaign: {
      src: "/work/voltloop/assets/fitness_v1b-voice-v2.mp4",
      poster: "/work/voltloop/assets/film-poster.webp",
    },
    walkthrough: {
      src: "/work/voltloop/assets/voltloop-two-minute-timer-voice-v2.mp4",
      poster: "/work/voltloop/assets/timer-walkthrough-poster.webp",
    },
  };

  videoTabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      const cfg = VIDEOS[btn.dataset.voltVideo];
      if (!cfg || !player) return;
      videoTabs.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      player.pause();
      player.poster = cfg.poster;
      player.src = cfg.src;
      player.load();
    });
  });

  document.querySelectorAll("[data-time]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!player) return;
      if (!player.getAttribute("src")?.includes("fitness_v1b")) {
        videoTabs.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.voltVideo === "campaign")));
        player.poster = VIDEOS.campaign.poster;
        player.src = VIDEOS.campaign.src;
      }
      const sec = Number(btn.dataset.time) || 0;
      const seekAndPlay = () => {
        player.currentTime = sec;
        player.play().catch(() => {});
      };
      if (player.readyState >= HTMLMediaElement.HAVE_METADATA) seekAndPlay();
      else player.addEventListener("loadedmetadata", seekAndPlay, { once: true });
    });
  });
})();
