/* Everything around the scene: the outreach story, the ribbon and wall labels, and each section's behaviour. */
(function () {
  "use strict";

  var $ = function (q, el) { return (el || document).querySelector(q); };
  var $$ = function (q, el) { return Array.prototype.slice.call((el || document).querySelectorAll(q)); };
  var clamp = function (n, a, b) { return n < a ? a : n > b ? b : n; };
  var seg = function (n, a, b) { return clamp((n - a) / (b - a), 0, 1); };
  var smooth = function (t) { return t * t * (3 - 2 * t); };
  var make = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  var root = document.documentElement, still = matchMedia("(prefers-reduced-motion: reduce)").matches, canHover = matchMedia("(hover: hover)").matches;
  var SITE = "https://portfolio.kotsaaron.com";
  window.siteRunning = true; root.className = "js";

  /* ---- content that repeats ------------------------------------------------ */
  var WORKS = [
    ["kiro-thermal-house", "KIRO Thermal House", "Hospitality & architecture", "Scroll through five 4K multi-plane 2.5D parallax scenes of a Pacific cedar bathhouse, complete with physical wipe transitions and an interactive soaking reservation dialog.", "#8fa3ad", "KIRO Thermal House 2.5D parallax cover showing the monumental KIRO title tucked behind volcanic basalt stone above a mist-framed charred-cedar bathhouse"],
    ["amberlune", "AMBERLUNE", "Beauty & skincare", "See how Golden Drop Serum looks on skin, compare the 30 mL bottle to a lip balm, and try the demo shopping bag.", "#e0a64f", "Amberlune homepage with a golden serum drop suspended from a glass pipette beside the evening skincare headline"],
    ["golden-hour-realty", "Golden Hour Realty", "Real estate", "Walk through four 2K architectural rooms of The Glass House with sliding entry doors, a private tour brief, valuation range, and a seven-slide buyer guide.", "#d99a74", "Golden Hour Realty architectural cover showing the Golden Hour title behind the flat roofline of The Glass House above a twilight reflecting pool"],
    ["sivrenne", "SIVRENNE", "Jewelry", "See how the Fold pendant sits with three necklines, take a closer look at the cuff and studs, and build a sample jewelry order.", "#4a4fc4", "SIVRENNE storefront introducing the Fold collection of silver jewelry"],
    ["isolara", "ISOLARA Private Journeys", "Luxury travel", "Plan a coastal stay around local food, time on the water, or scenic drives. Download the day-by-day itinerary to share with a travel advisor.", "#3a9bb5", "ISOLARA travel studio homepage showing a white villa above a turquoise bay"],
    ["slatewell-roofing", "Slatewell Roofing", "Construction & roofing", "Compare one home's roof before and after replacement, watch the project film, and build a sample inspection request.", "#c8693f", "Slatewell Roofing homepage with the roof inspection film beside the headline"],
    ["verane", "VERANE", "Fashion & accessories", "I kept all four Cara colors on one product page so shoppers can compare finishes and check their selection in the bag.", "#b4552d", "VERANE storefront showing the cognac Cara handbag on a marble café table"],
    ["voltloop", "VOLTLOOP", "Fitness", "Watch the resistance bands in action, preview a two-minute workout, and set your own work and rest intervals.", "#b9e021", "VOLTLOOP storefront showing three fabric resistance bands and their black carry pouch"],
    ["quiet-harbor-therapy", "Quiet Harbor Therapy", "Mental health & wellness", "Explore what to ask before a first therapy visit, watch the illustrated harbor film, and save a personal list of questions for an introductory call.", "#d8a873", "Quiet Harbor Therapy homepage with a watercolor boat, dock, and distant lighthouse"],
    ["corvane-precision", "CORVANE PRECISION", "B2B manufacturing", "I put the machining film beside a sample quote brief so buyers can see how the part is made before describing their own.", "#7d8894", "CORVANE PRECISION homepage showing an end mill cutting an aluminum part"],
    ["sales-pro-impact", "Sales Pro Impact", "Client website makeover", "Explore the Territory Reset workbook and watch Tom Hagen coach equipment sales teams through territory planning and account prioritization.", "#4f8a4a", "Sales Pro Impact homepage showing the “Your number needs a plan” headline beside a territory planning worksheet"],
    ["equilibrium-debt-recovery", "Equilibrium Debt Recovery", "Suggested website redesign", "Explore an independent website concept that helps businesses find the right recovery service for an unpaid invoice or rent arrears.", "#2f7568", "Equilibrium homepage concept with an unpaid-invoice enquiry and Alan Mills’s signed portrait"]
  ].map(function (w) {
    return { slug: w[0], title: w[1], kind: w[2], desc: w[3], accent: w[4], alt: w[5], url: SITE + "/work/" + w[0], image: "assets/works/" + w[0] + ".webp", video: "assets/works/" + w[0] + ".mp4" };
  });

  // Fictional companies and messages, labelled as such on the page.
  var STORIES = [
    { signal: "Rillmere is hiring dispatchers", line: "Saw your dispatch team is growing.", reply: "Can you send a sample list?", log: "Replied. Sample list due Tuesday" },
    { signal: "Mossquill opened a new office", line: "How is the new office settling in?", reply: "Our local manager handles that.", log: "Right contact added" },
    { signal: "Fernquarry added a service", line: "I saw the new service on your site.", reply: "Let's talk on Thursday.", log: "Call set for Thursday" },
    { signal: "Brindle Bay is fully booked", line: "Busy season came early this year?", reply: "It did. What can you take over?", log: "Replied. Follow-up set" },
    { signal: "Thistlewick is moving shops", line: "Is the new shop open yet?", reply: "Not yet. Ask me in March.", log: "Reminder set for March" }
  ];

  var stage = $("[data-stage]"), track = $("[data-take]"), wall = $("[data-wall]"), wallGrid = $("[data-wall-grid]"), hero = $("[data-hero]"), reel = $("[data-reel]"), talk = $("[data-talk]");
  var take = null, live = false, pos = 0, phase = "hero";

  /* ---- wall: ten websites, with two makeovers beside them -------------------- */
  var cards = $$(".wall-list li", wall).map(function (li, i) { // the lists are in index.html, in the same order as WORKS
    var w = WORKS[i], a = $("a", li), shot = $(".shot", li), v = null, card = { shot: shot, on: false };
    card.play = function () { // every clip opens and closes on the picture already showing
      if (!v) { v = make("video"); v.muted = true; v.loop = true; v.playsInline = true; v.src = w.video; v.setAttribute("aria-hidden", "true"); shot.append(v); } else v.currentTime = 0;
      card.on = true;
      v.play().then(function () { if (card.on) shot.classList.add("is-playing"); }).catch(function () {});
    };
    card.stop = function () { card.on = false; if (v) { v.pause(); shot.classList.remove("is-playing"); } };
    if (canHover && !still) { a.addEventListener("pointerenter", card.play); a.addEventListener("pointerleave", card.stop); a.addEventListener("focus", function () { if (!card.on) card.play(); }); a.addEventListener("blur", card.stop); }
    return card;
  });
  // Touch screens have no hover, so the clips on screen take turns.
  if (!canHover && !still && !(navigator.connection && navigator.connection.saveData)) {
    var turn = -1, left = 0;
    setInterval(function () {
      var ready = $("[data-pause]").getAttribute("aria-pressed") !== "true" && !document.hidden && (root.classList.contains("calm") || stage.classList.contains("is-dealt")), now = cards[turn];
      var seen = !ready ? [] : cards.filter(function (c) { var r = c.shot.getBoundingClientRect(); return r.height && r.top > -r.height * 0.3 && r.bottom < innerHeight + r.height * 0.3; });
      if (now && seen.indexOf(now) < 0) { now.stop(); now = null; }
      if (!seen.length || (now && (left -= 500) > 0)) return;
      if (now) now.stop();
      now = seen.filter(function (c) { return cards.indexOf(c) > turn; })[0] || seen[0];
      turn = cards.indexOf(now); left = 5500; now.play();
    }, 500);
  }
  function layoutWall() { // biggest 16:10 frames that fit, heading and makeover label included
    var W = wallGrid.clientWidth, H = wallGrid.clientHeight, st = wallGrid.style, stack = W < 620, side = stack ? 0 : 20, g = stack ? 9 : 14;
    var cap = $(".wall-cap", wallGrid), capH = cap && cap.offsetHeight ? cap.offsetHeight + 2 : 0, best = { w: 40, c: 2, r: 6 }, fixed = 0;
    wallGrid.classList.toggle("is-stack", stack); wallGrid.classList.toggle("is-short", !stack && H < 400);
    if (stack) { st.setProperty("--sw", (W - g) / 2 + "px"); fixed = $(".wall-head", wall).offsetHeight + $(".wall-label", wall).offsetHeight + 2 * g; }
    (stack ? [2] : [2, 3, 4]).forEach(function (c) {
      var r = stack ? 6 : 12 / c, all = stack ? c : c + 1, w = Math.floor(Math.min((W - side - g * (all - 1)) / all, ((H - fixed - g * (r - 1)) / r - capH) * 1.6));
      if (w * (c === 4 ? 1.12 : 1) > best.w) best = { w: w, c: c, r: r, all: all }; // four across leaves no empty cells
    });
    var sh = Math.round(best.w / 1.6), gaps = best.r - 1 + (stack ? 2 : 0), spare = H - (fixed ? fixed - 2 * g : 0) - best.r * (sh + capH);
    st.setProperty("--cols", best.c); st.setProperty("--sw", best.w + "px"); st.setProperty("--sh", sh + "px"); st.setProperty("--cap", capH + "px");
    st.setProperty("--gx", clamp((W - side - best.w * best.all) / (best.all - 1), g, 52).toFixed(1) + "px"); st.setProperty("--gy", clamp(spare / gaps, g * 0.6, 46).toFixed(1) + "px");
  }
  function wallRects() {
    layoutWall();
    var b = stage.getBoundingClientRect();
    return { radius: 12, rects: $$(".shot", wallGrid).map(function (s) { var r = s.getBoundingClientRect(); return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height }; }) };
  }

  /* ---- ribbon labels -------------------------------------------------------- */
  var ticks = $("[data-reel-ticks]"), reelTitle = $(".reel-title");
  WORKS.forEach(function (w, i) {
    var b = make("button"); b.type = "button"; b.dataset.n = i + 1; b.setAttribute("aria-label", w.title);
    b.addEventListener("click", function () { if (take) travel(take.scrollForPanel(i), 700); });
    ticks.append(b);
  });
  function showWork(i) {
    var w = WORKS[i], h = $("[data-reel-name]");
    $("[data-reel-kind]").textContent = w.kind; $("[data-reel-desc]").textContent = w.desc; $("[data-reel-link]").href = w.url;
    h.replaceChildren(make("span", "", w.title)); h.style.setProperty("--len", w.title.length);
    reelTitle.classList.remove("is-new"); void reelTitle.offsetWidth; reelTitle.classList.add("is-new");
    $$("button", ticks).forEach(function (b, n) { if (n === i) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
  }
  showWork(0);

  /* ---- moving through the take ------------------------------------------------ */
  var trip = 0;
  function travel(to, ms) {
    cancelAnimationFrame(trip);
    var from = window.scrollY, t0 = performance.now();
    if (still || !live) { window.scrollTo({ top: to, behavior: "instant" }); return; }
    (function go(now) {
      var t = clamp((now - t0) / ms, 0, 1), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      window.scrollTo({ top: from + (to - from) * e, behavior: "instant" });
      if (t < 1) trip = requestAnimationFrame(go);
    })(t0);
  }
  ["wheel", "touchstart", "keydown"].forEach(function (n) { window.addEventListener(n, function () { cancelAnimationFrame(trip); }, { passive: true }); });
  function wallTop() { return live ? take.scrollFor(take.T.end - 4) : wall.getBoundingClientRect().top + window.scrollY; }

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute("href").slice(1), el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    var menu = $("#menu"); if (menu.open) menu.close();
    if (id === "works") {
      if (live && pos < take.T.end - 6 && window.scrollY < take.scrollFor(take.T.end)) travel(wallTop(), 1700); else window.scrollTo({ top: wallTop(), behavior: "instant" });
      var first = $(".wall-list a", wallGrid); if (first && e.detail === 0) first.focus({ preventScroll: true });
    } else {
      window.scrollTo({ top: id === "top" ? 0 : el.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(el).scrollMarginTop), behavior: "instant" });
      if (e.detail === 0) { el.tabIndex = -1; el.focus({ preventScroll: true }); }
    }
    history.replaceState(null, "", id === "top" ? location.pathname + location.search : "#" + id);
  });
  // Keyboard focus can land on a part of the take that is not on screen yet. Bring the camera there.
  hero.addEventListener("focusin", function () { if (live && pos > 20) window.scrollTo({ top: 0, behavior: "instant" }); });
  wall.addEventListener("focusin", function () { if (live && pos < take.T.deal[1]) window.scrollTo({ top: wallTop(), behavior: "instant" }); });
  window.addEventListener("keydown", function (e) {
    if (!live || phase !== "reel" || e.altKey || e.ctrlKey || e.metaKey || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
    var i = clamp(Math.round((pos - take.T.browse[0]) / 17) + (e.key === "ArrowRight" ? 1 : -1), 0, 11);
    e.preventDefault(); travel(take.scrollForPanel(i), 600);
  });

  /* ---- the outreach story ------------------------------------------------------ */
  var heroFoot = $(".hero-foot"), composer = $("[data-composer]"), composerText = $("[data-composer-text]"), bubbles = $$("[data-bubble]");
  var threads = [], storyNo = 0, rest = 1.6, said = "";
  function say(state, text) { var key = state + text; if (key === said) return; said = key; composer.dataset.state = state; composerText.textContent = text; }
  function isClear(p, people, f) {
    var h = take.head(p), narrow = f.W / f.H < 0.8;
    if (p.alpha < 0.95 || p.want || h.x < f.W * 0.09 || h.x > f.W * 0.91 || h.y > f.H * 0.86) return false;
    if (h.w < 2.7 || h.w > 7) return false;
    if (!narrow && Math.abs(h.x - f.W / 2) < Math.min(f.W * 0.17, 330)) return false;
    if (h.y - h.r * 1.3 - 60 < (narrow ? take.door().y + 26 : heroFloor)) return false;
    for (var i = 0; i < people.length; i++) {
      var q = people[i]; if (q === p || q.z >= p.z) continue;
      var k = take.head(q); if (Math.abs(k.x - h.x) < (k.r + h.r) * 0.95 && k.y - k.r < h.y + h.r) return false;
    }
    return true;
  }
  var heroFloor = 0;
  function startThread(p, quick) {
    var used = threads.map(function (t) { return t.el; }), el = bubbles.find(function (b) { return used.indexOf(b) < 0; });
    if (!el) { endThread(threads[0]); el = threads.length < 3 ? bubbles.find(function (b) { return threads.every(function (t) { return t.el !== b; }); }) : null; }
    if (!el) return;
    var t = { p: p, story: STORIES[storyNo++ % STORIES.length], t: 0, quick: quick, el: el, step: "", bend: 0.8 + Math.random() * 0.4 };
    p.want = 1; threads.push(t);
  }
  function endThread(t) { t.p.want = 0; t.el.style.opacity = 0; threads.splice(threads.indexOf(t), 1); }

  function curveAt(a, b, c, t) { var u = 1 - t; return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y }; }
  function envelope(pen, x, y, size, angle) {
    pen.save(); pen.translate(x, y); pen.rotate(angle);
    var w = size, h = size * 0.68;
    pen.shadowColor = "rgba(3,12,30,.55)"; pen.shadowBlur = size * 0.4; pen.shadowOffsetY = size * 0.18;
    pen.fillStyle = "#fff"; pen.beginPath(); pen.roundRect(-w / 2, -h / 2, w, h, size * 0.1); pen.fill();
    pen.shadowColor = "transparent"; pen.strokeStyle = "#2e6fd8"; pen.lineWidth = Math.max(1.6, size * 0.06); pen.lineJoin = pen.lineCap = "round";
    pen.beginPath(); pen.moveTo(-w * 0.4, -h * 0.3); pen.lineTo(0, h * 0.12); pen.lineTo(w * 0.4, -h * 0.3); pen.stroke();
    pen.fillStyle = "#ffb866"; pen.beginPath(); pen.arc(0, h * 0.14, size * 0.1, 0, 7); pen.fill();
    pen.restore();
  }
  function tellStory(f) {
    var show = 1 - seg(f.s, 10, 30);
    talk.style.opacity = show;
    if (!show) { if (threads.length) threads.slice().forEach(endThread); say("idle", "Tap someone in the crowd"); rest = 0.6; return; }
    var door = take.door(), base = { x: door.x, y: door.y }, half = composer.offsetWidth / 2;
    composer.style.transform = "translate(" + (clamp(base.x, half + 10, f.W - half - 10) - half).toFixed(1) + "px," + Math.max(base.y - composer.offsetHeight - 12, heroFoot.offsetTop + heroFoot.offsetHeight + 12).toFixed(1) + "px)";

    var autos = threads.filter(function (t) { return !t.quick; });
    if (!threads.length) { rest -= f.dt; if (rest < 0.7 && f.dt) say("idle", "Tap someone in the crowd"); }
    if (!autos.length && !threads.length && rest <= 0 && f.dt) {
      var people = take.people(), pool = people.filter(function (p) { return isClear(p, people, f); });
      if (pool.length) { startThread(pool[Math.floor(Math.random() * pool.length)], false); rest = 1.5; } else rest = 0.4;
    }

    threads.slice().forEach(function (t) {
      t.t += f.dt;
      var s = t.story, h = take.head(t.p), owner = threads[threads.length - 1] === t;
      var spot = t.quick ? 0 : 1.5, type = s.line.length / (t.quick ? 95 : 30), send = spot + type + (t.quick ? 0.12 : 0.45), land = send + 1.05, talkAt = land + 0.8, home = talkAt + 0.75, end = home + (t.quick ? 2.0 : 2.7);
      var from = { x: base.x, y: base.y + f.H * 0.07 }, to = { x: h.x, y: h.y - h.r * 0.2 };
      var ctl = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - f.H * 0.2 * t.bend };
      if (owner) {
        if (t.t < spot) say("spot", s.signal);
        else if (t.t < send) say("write", s.line.slice(0, Math.ceil((t.t - spot) / type * s.line.length)));
        else if (t.t < home) say("sent", "Sent");
        else say("done", s.log);
      }
      if (t.t > send && t.t < home + 0.25) {
        var k = smooth(seg(t.t, send, land)), pen = f.pen, fade = 1 - seg(t.t, home - 0.1, home + 0.25);
        pen.save(); pen.globalAlpha = fade * 0.95; pen.strokeStyle = "#cfe2ff"; pen.lineWidth = 2.5; pen.lineCap = "round"; pen.setLineDash([0.1, 9]);
        pen.beginPath();
        for (var i = 0; i <= 40; i++) { var q = curveAt(from, to, ctl, k * i / 40); if (i) pen.lineTo(q.x, q.y); else pen.moveTo(q.x, q.y); }
        pen.stroke(); pen.restore();
        if (t.t < land + 0.12) {
          var a = curveAt(from, to, ctl, k), b = curveAt(from, to, ctl, Math.min(1, k + 0.02)), side = to.x < from.x ? -1 : 1;
          var size = (24 + 26 * Math.min(1, k * 2.4)) * clamp(5 / h.w, 0.8, 1.35) * (1 - seg(t.t, land, land + 0.12));
          if (size > 1) envelope(pen, a.x, a.y, size, Math.atan2(b.y - a.y, Math.abs(b.x - a.x)) * 0.55 * side);
        } else if (t.t > talkAt) {
          var r = 1 - smooth(seg(t.t, talkAt + 0.05, home)), l = curveAt(from, to, ctl, r), g = pen.createRadialGradient(l.x, l.y, 0, l.x, l.y, 26);
          g.addColorStop(0, "rgba(255,236,205,1)"); g.addColorStop(0.25, "rgba(255,184,102,.85)"); g.addColorStop(1, "rgba(255,160,60,0)");
          pen.save(); pen.globalAlpha = fade; pen.fillStyle = g; pen.beginPath(); pen.arc(l.x, l.y, 26, 0, 7); pen.fill(); pen.restore();
        }
      }
      if (t.t > land && t.step === "") { t.step = "typing"; t.p.hop = 1; t.el.innerHTML = "<b><i></i><i></i><i></i></b>"; }
      if (t.t > talkAt && t.step === "typing") { t.step = "said"; t.el.textContent = s.reply; }
      if (t.t > home && t.step === "said") { t.step = "home"; take.pulse(); t.p.done = 1; }
      if (t.step) {
        var pop = seg(t.t, land, land + 0.3), out = seg(t.t, end - 0.3, end), ease = 1 - Math.pow(1 - pop, 3), bw = t.el.offsetWidth / 2, bx = clamp(h.x, bw + 12, f.W - bw - 12);
        t.el.style.opacity = Math.min(1, pop * 2) * (1 - out);
        t.el.style.setProperty("--tail-x", clamp(h.x - bx + bw, 22, bw * 2 - 22).toFixed(1) + "px");
        t.el.style.transform = "translate(" + (bx - bw).toFixed(1) + "px," + (h.y - h.r * 1.32 - t.el.offsetHeight - 10 + (1 - ease) * 18).toFixed(1) + "px) scale(" + (0.6 + 0.4 * ease).toFixed(3) + ")";
      }
      if (t.t > end) { endThread(t); rest = 1.1; }
    });
  }

  /* ---- per-frame labels ------------------------------------------------------- */
  var seen = {};
  function set(el, key, prop, value) { if (seen[key] !== value) { seen[key] = value; if (prop.charAt(0) === "-") el.style.setProperty(prop, value); else el.style[prop] = value; } }
  function frame(f) {
    var T = take.T; pos = f.s;
    var next = f.s < 34 ? "hero" : f.s < T.browse[0] - 14 ? "walk" : f.s < T.unroll[0] + 6 ? "reel" : "wall";
    if (next !== phase) { phase = next; stage.dataset.phase = next; }
    var out = smooth(seg(f.s, 3, 34));
    set(hero, "ho", "opacity", (1 - out).toFixed(3)); set(hero, "ht", "transform", "translateY(" + (-out * 5).toFixed(2) + "svh) scale(" + (1 + out * 0.42).toFixed(4) + ")"); set(hero, "hv", "visibility", out === 1 ? "hidden" : "visible");
    set($("[data-hero-note]"), "no", "opacity", (1 - seg(f.s, 4, 22)).toFixed(2)); set($("[data-hero-note]"), "nv", "visibility", f.s > 22 ? "hidden" : "visible");
    set(reel, "ro", "opacity", (seg(f.s, T.browse[0] - 14, T.browse[0]) * (1 - seg(f.s, T.unroll[0] - 5, T.unroll[0] + 5))).toFixed(2));
    set(stage, "de", "--deal", seg(f.s, T.deal[1] - 26, T.deal[1] - 4).toFixed(2));
    var dealt = f.s >= T.deal[1] - 0.1; if (dealt !== seen.dealt) { seen.dealt = dealt; stage.classList.toggle("is-dealt", dealt); }
    labelPointer();
    set($("[data-hero-cue]"), "cu", "opacity", (1 - seg(f.s, 1, 12)).toFixed(2));
    set(talk, "tv", "visibility", f.s > 32 ? "hidden" : "visible");
    if (f.s < 150 || threads.length) tellStory(f);
  }

  var overScene = false, tipText = "";
  /* ---- pointer label ------------------------------------------------------------ */
  var tip = make("div", "tip"); tip.setAttribute("aria-hidden", "true"); document.body.append(tip);
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    stage.addEventListener("pointermove", function (e) {
      tip.style.transform = "translate(" + Math.min(e.clientX + 18, innerWidth - tip.offsetWidth - 8) + "px," + (e.clientY + 20) + "px)";
      overScene = e.target.classList.contains("scene");
    });
    stage.addEventListener("pointerleave", function () { overScene = false; labelPointer(); });
  }
  function labelPointer() { // runs every frame, because people and panels move under a still pointer
    var c = overScene ? stage.dataset.cursor : "", text = c === "person" ? "Email them" : c ? (take.hot() === take.index() ? "Open live demo" : "Bring to front") : "";
    if (text === tipText) return;
    tipText = text; if (text) tip.textContent = text; tip.classList.toggle("is-on", !!text);
  }

  /* ---- start the scene ----------------------------------------------------------- */
  function options(extra) {
    var o = {
      stage: stage, track: track, canvas: $("[data-scene]"), overlay: $("[data-ink]"), works: WORKS, rects: wallRects,
      on: {
        frame: frame, index: showWork, lost: calm, held: openingShows,
        works: function () { stage.classList.add("has-works"); },
        populate: function () { threads.slice().forEach(endThread); heroFloor = hero.offsetHeight; },
        person: function (p) { if (threads.some(function (t) { return t.p === p; })) return; startThread(p, true); },
        panel: function (i, front) { if (front) window.open(WORKS[i].url, "_blank", "noopener"); else travel(take.scrollForPanel(i), 800); }
      }
    };
    for (var k in extra) o[k] = extra[k];
    return o;
  }
  function peep(n) { return "assets/people/peep-" + (n < 10 ? "0" : "") + n + ".webp"; }

  function calm(quick) { // the same story in still pictures; quick keeps the ones that ship with the page
    live = false; if (take) take.stop();
    root.classList.add("calm"); stage.classList.remove("is-live", "is-dealt"); [hero, reel, stage].forEach(function (e) { e.removeAttribute("style"); }); seen = {};
    wallGrid.removeAttribute("style"); wallGrid.classList.remove("is-stack", "is-short");
    layOut(true); if (quick === true) return;
    // redraw both stills at this screen's exact shape
    var box = make("div"); box.style.cssText = "position:fixed;inset:0;height:100svh;visibility:hidden;pointer-events:none;z-index:-1";
    var c1 = make("canvas"), c2 = make("canvas"); c1.style.cssText = "width:100%;height:100%"; box.append(c1, c2); document.body.append(box);
    try {
      var t = new window.Take(options({ stage: box, track: box, canvas: c1, overlay: c2, rects: null, on: {} }));
      t.ready.then(function () { return t.room; }).then(function () { return t.still(0); }).then(function (url) {
        if (url) hero.style.backgroundImage = "url(" + url + ")";
        return t.still(108);
      }).then(function (url) {
        t.stop(); box.remove(); if (url) $("[data-studio-still]").src = url;
      }).catch(function () { box.remove(); });
    } catch (err) { box.remove(); }
  }

  /* The long page below is laid out one section at a time once the opening is up, or all at once if someone heads there. */
  var below = $$(".take ~ section"), later = [];
  function afterLayout(fn) { if (root.hasAttribute("data-early")) later.push(fn); else fn(); }
  function layOut(all) {
    if (!root.hasAttribute("data-early")) return;
    if (all !== true && below.length > 1) { below.shift().setAttribute("data-out", ""); setTimeout(layOut, 70); return; }
    root.removeAttribute("data-early"); later.splice(0).forEach(function (fn) { fn(); }); window.dispatchEvent(new Event("resize"));
  }
  function hurry() { if (window.scrollY > innerHeight * 2) layOut(true); }
  window.addEventListener("scroll", hurry, { passive: true });
  ["pointerdown", "keydown"].forEach(function (e) { window.addEventListener(e, function () { layOut(true); }, { capture: true, once: true }); });
  if (location.hash.length > 1 && location.hash !== "#top") layOut(true);

  /* Arriving at a section's address: the page still grows while it loads, so go there again until it settles or the visitor moves. */
  var arrive = function () {};
  (function () {
    var goal = location.hash.length > 1 && !/^#(top|works)$/.test(location.hash) && document.getElementById(location.hash.slice(1)), nav = performance.getEntriesByType("navigation")[0], done = false;
    if (!goal || (nav && /back_forward|reload/.test(nav.type))) return;
    ["wheel", "touchstart", "pointerdown", "keydown"].forEach(function (e) { window.addEventListener(e, function () { done = true; }, { capture: true, once: true, passive: true }); });
    arrive = function () { if (!done) goal.scrollIntoView({ behavior: "instant" }); };
    requestAnimationFrame(arrive); if (document.fonts) document.fonts.ready.then(arrive);
    window.addEventListener("load", function () { arrive(); setTimeout(function () { arrive(); done = true; }, 900); });
  })();

  /* A still of the opening frame covers slow connections. If the scene beats it, nobody sees it. */
  var opening = $("[data-opening]");
  function openingShows() { var im = $("img", opening); return im.complete && im.naturalWidth > 0 && parseFloat(getComputedStyle(opening).opacity) > 0.02; }

  function begin() {
    if (still) return calm();
    try { take = new window.Take(options()); } catch (err) { console.warn(err.message); return calm(true); }
    var settled = false, late = setTimeout(function () { settled = true; calm(true); }, 15000); // very slow connection
    take.ready.then(function () {
      if (settled) return;
      settled = true; clearTimeout(late);
      stage.classList.toggle("from-still", openingShows()); if (!openingShows()) opening.remove(); else setTimeout(function () { opening.remove(); }, 1500);
      live = true; stage.classList.add("is-live"); stage.dataset.phase = "hero"; take.measure();
      setTimeout(layOut, 600);
      if (location.hash === "#works") window.scrollTo({ top: wallTop(), behavior: "instant" }); else arrive();
    }).catch(function (err) { if (settled) return; settled = true; clearTimeout(late); console.warn(err.message); calm(true); });
  }
  if (location.protocol === "file:") { var tx = make("script"); tx.src = "js/local-textures.js"; tx.onload = tx.onerror = begin; document.head.append(tx); } else begin();

  $("[data-pause]").addEventListener("click", function (e) {
    var b = e.currentTarget, on = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", on); b.setAttribute("aria-label", on ? "Play the crowd animation" : "Pause the crowd animation"); if (take) take.pause(on);
  });

  /* ---- navigation ------------------------------------------------------------------ */
  var nav = $("[data-nav]"), menu = $("#menu"), lastY = window.scrollY, sections = $$("main > section"), contact = $("#contact");
  var TONES = { fix: "day", services: "day", testimonials: "warm", nova: "day", about: "amber" };
  function navState() {
    var y = window.scrollY, tone = "night", solid = true, here = "";
    if (track.getBoundingClientRect().bottom > 40) { solid = root.classList.contains("calm") && y > innerHeight * 0.6; here = live && pos > 300 ? "works" : ""; }
    else sections.forEach(function (sec) {
      var r = sec.getBoundingClientRect(); if (r.top > 40 || r.bottom <= 40) return;
      here = sec.id || here; tone = TONES[sec.id] || "night";
      if (sec.hasAttribute("data-sunrise")) { solid = $(".sunrise-land", sec).getBoundingClientRect().top < 60; tone = solid || parseFloat(sec.style.getPropertyValue("--p") || 0) > 0.42 ? "day" : "night"; }
      if (sec.id === "pricing" && -r.top < 480) tone = "amber";
    });
    nav.dataset.tone = tone; nav.dataset.solid = solid;
    var past = live ? track.getBoundingClientRect().bottom < innerHeight * 0.5 : hero.getBoundingClientRect().bottom < 64;
    root.toggleAttribute("data-book", past && contact.getBoundingClientRect().top > innerHeight); // phone booking bar
    if (Math.abs(y - lastY) > 6) { nav.dataset.hidden = y > lastY && y > 90; lastY = y; }
    $$(".nav-links a", nav).forEach(function (a) { if (a.getAttribute("href") === "#" + here) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
  }
  $(".nav-menu").addEventListener("click", function () { menu.showModal(); });
  $(".menu-close").addEventListener("click", function () { menu.close(); });

  /* ---- sunrise, and anything tied to scroll ------------------------------------------- */
  var sunrise = $("[data-sunrise]"), services = $$("[data-svc] li"), hoverSvc = null, queued = false;
  function onScroll() {
    queued = false;
    if (root.hasAttribute("data-early")) return navState();
    var r = sunrise.getBoundingClientRect(), vh = innerHeight;
    if (r.top < vh * 1.1 && r.bottom > 0 && !root.classList.contains("calm")) { sunrise.style.setProperty("--e", clamp(1 - r.top / vh, 0, 1).toFixed(4)); sunrise.style.setProperty("--p", seg(-r.top, -vh * 0.05, r.height - vh * 1.35).toFixed(4)); }
    partCrowd(vh);
    if (!hoverSvc) {
      var best = null, bd = vh * 0.34;
      services.forEach(function (li) { var b = li.getBoundingClientRect(), d = Math.abs((b.top + b.bottom) / 2 - vh * 0.5); if (d < bd) { bd = d; best = li; } });
      services.forEach(function (li) { li.classList.toggle("is-on", li === best); });
    }
    navState();
  }
  window.addEventListener("scroll", function () { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener("resize", onScroll);
  services.forEach(function (li) {
    li.addEventListener("pointerenter", function (e) { if (e.pointerType === "touch") return; hoverSvc = li; services.forEach(function (o) { o.classList.toggle("is-on", o === li); }); });
    li.addEventListener("pointerleave", function () { hoverSvc = null; });
  });

  /* ---- about: the crowd from the opening parts, and Aaron steps forward ---------------------- */
  // each person: picture, where they end up across the page (%), how far up (%), mirrored or not. 10 and 19 hold their hands out, drawn on a wider picture
  var part = $("[data-part]"), wide = matchMedia("(min-width: 56rem)"), CROWD = {
    wide: { back: [[4, -3, 22], [16, 13, 28], [12, 30, 23], [5, 70, 27, 1], [15, 86, 21], [7, 102, 26, 1]], front: [[11, -8, -11], [13, 7, -14], [19, 23, -13], [10, 77, -12, 1], [2, 93, -10, 1], [8, 109, -14, 1]] },
    slim: { back: [[4, 1, 26], [16, 21, 32], [12, 80, 29, 1], [15, 100, 24]], front: [[11, -15, -12], [19, 1, -14], [13, 97, -13, 1], [2, 115, -11]] }
  };
  function fillCrowd() {
    var set = wide.matches ? CROWD.wide : CROWD.slim;
    $$(".part-row", part).forEach(function (r) { r.remove(); });
    ["back", "front"].forEach(function (name) {
      var row = make("div", "part-row part-" + name); row.setAttribute("aria-hidden", "true");
      if (name === "back") row.append(make("i", "part-sun"));
      set[name].forEach(function (f) {
        var one = make("span", f[3] ? "flip" : ""), im = make("img"), open = f[0] === 10 || f[0] === 19; im.loading = "lazy"; im.decoding = "async"; im.width = open ? 544 : 300; im.height = open ? 518 : 405; im.alt = ""; im.src = open ? peep(f[0]).replace(".webp", "-open.webp") : peep(f[0]);
        one.style.cssText = (open ? "--r:1.4167;" : "") + "--x:" + f[1] + "%;--b:" + f[2] + "%;--side:" + (f[1] < 50 ? 1 : -1) + ";--k:" + (Math.abs(f[1] - 50) / 60).toFixed(2);
        one.append(im); row.append(one);
      });
      part.append(row);
    });
  }
  fillCrowd(); wide.addEventListener("change", fillCrowd);
  function partCrowd(vh) {
    if (still) return;
    var r = part.getBoundingClientRect(); if (r.top > vh * 1.2 || r.bottom < -60) return;
    part.style.setProperty("--q", smooth(seg(-r.top, -vh * 0.8, -vh * 0.42)).toFixed(4));
  }

  /* ---- entrances -------------------------------------------------------------------------- */
  function whenSeen(el, fn, margin) {
    if (!el) return;
    var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); fn(el); } }, { rootMargin: margin || "0px 0px -18% 0px" });
    io.observe(el);
  }
  if (!still) afterLayout(function () {
    // only the three biggest lines widen: the result, the person, the invitation
    $$("#results-title, #about-title, #contact-title").forEach(function (el) {
      var w = getComputedStyle(el).fontStretch; el.dataset.in = ""; el.style.setProperty("--fw", w); whenSeen(el, function () { el.classList.add("is-in"); }, "0px 0px -8% 0px");
    });
    // reviews: the person starts typing, then the message lands; the next one starts before the last has finished
    var free = 0, figs = $$("[data-thread] figure");
    function type(fig) {
      var dots = make("span", "dots"); dots.setAttribute("aria-hidden", "true");
      for (var i = 0; i < 3; i++) { var d = make("i"); d.style.setProperty("--n", i); dots.append(d); }
      fig.append(dots); setTimeout(function () { dots.remove(); $("blockquote", fig).classList.add("is-in"); }, 540);
    }
    var inbox = new IntersectionObserver(function (seen) {
      seen.filter(function (e) { return e.isIntersecting; }).sort(function (a, b) { return figs.indexOf(a.target) - figs.indexOf(b.target); }).forEach(function (e) {
        var now = performance.now(), wait = Math.max(0, free - now); free = now + wait + 200;
        inbox.unobserve(e.target); setTimeout(type, wait, e.target);
      });
    }, { rootMargin: "0px 0px -22% 0px", threshold: 0.08 });
    figs.forEach(function (fig) { $("blockquote", fig).dataset.in = ""; inbox.observe(fig); });
  });
  whenSeen($("[data-bars]"), function (el) { el.classList.add("is-in"); });
  $$("[data-jobs]").forEach(function (el) { whenSeen(el, function () { el.classList.add("is-in"); }); });

  /* ---- case study: one dot for every contact, 82 of them lit ------------------------------------ */
  (function (c) {
    if (!c) return;
    var g = c.getContext("2d"), N = 2755, LIT = 82, END = 2.4, lit = [], lag = [], seed = 90210, t = still ? END : 0, i, k;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (i = 0; i < LIT; i++) { do k = Math.floor((i + rnd()) * N / LIT); while (lit[k]); lit[k] = true; }
    for (i = 0; i < N; i++) lag[i] = rnd();
    function draw() {
      var w = c.clientWidth, d = Math.min(devicePixelRatio || 1, 2), cols = +getComputedStyle(c).getPropertyValue("--cols"), h = Math.round(w * Math.ceil(N / cols) / cols);
      if (!w) return;
      if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
      var s = c.width / cols, on = new Path2D(), off = new Path2D();
      g.clearRect(0, 0, c.width, c.height);
      for (var n = 0; n < N; n++) { // the emails go out from left to right, then the replies light up
        var x = n % cols, p = clamp((t - (x / cols + lag[n] * 0.25)) / 0.4, 0, 1), q = lit[n] ? clamp((t - 0.35 - (x / cols + lag[n] * 0.25)) / 0.75, 0, 1) : 0;
        var r = s * (q ? 0.28 + 0.13 * Math.min(1, q * 4) + 0.3 * Math.sin(Math.PI * q) * (1 - q) : 0.13 + 0.13 * p), to = q ? on : off, cx = (x + 0.5) * s, cy = (Math.floor(n / cols) + 0.5) * s;
        to.moveTo(cx + r, cy); to.arc(cx, cy, r, 0, 6.2832);
      }
      g.fillStyle = "#4f76b5"; g.fill(off); g.fillStyle = "#ffb866"; g.fill(on);
    }
    new ResizeObserver(draw).observe(c);
    if (!still) whenSeen(c, function () { var from = performance.now(); (function step(now) { t = Math.min(END, Math.max(0, now - from) / 1000); draw(); if (t < END) requestAnimationFrame(step); })(from); }, "0px 0px -30% 0px");
  })($("[data-field]"));

  /* ---- result cards: peek on hover, open on click ------------------------------------------- */
  var viewer = make("dialog", "viewer"); viewer.setAttribute("aria-label", "Image viewer");
  viewer.innerHTML = '<button type="button">Close</button><img alt="">'; document.body.append(viewer);
  $("button", viewer).addEventListener("click", function () { viewer.close(); });
  viewer.addEventListener("click", function (e) { if (e.target === viewer) viewer.close(); });
  function view(src, alt) { var im = $("img", viewer); im.src = src; im.alt = alt; viewer.showModal(); }
  var peek = $("[data-card-peek]"), px = 0, py = 0, tx2 = 0, ty2 = 0, peeking = 0;
  $$("[data-card]").forEach(function (a) {
    a.addEventListener("click", function (e) { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); peek.classList.remove("is-on"); view(a.getAttribute("href"), "Instantly result card for the " + $(".bar-name", a).textContent.replace(/ campaign$/, "") + " campaign: " + a.style.getPropertyValue("--n").trim() + " opportunities, " + $$(".bar-facts span", a).map(function (s) { return s.textContent; }).join(", ")); });
    a.addEventListener("pointerenter", function (e) { if (e.pointerType === "touch") return; peek.src = a.getAttribute("href"); peek.classList.add("is-on"); aim(e); px = tx2; py = ty2; if (!peeking) follow(); });
    a.addEventListener("pointermove", aim);
    a.addEventListener("pointerleave", function () { peek.classList.remove("is-on"); });
  });
  function aim(e) { var w = peek.offsetWidth, h = w * 1.25; tx2 = Math.min(e.clientX + 40, innerWidth - w - 24); if (e.clientX + 30 > tx2 + 10 && tx2 < e.clientX) tx2 = e.clientX - w - 40; ty2 = clamp(e.clientY - h * 0.5, 16, innerHeight - h - 16); }
  function follow() { px += (tx2 - px) * 0.16; py += (ty2 - py) * 0.16; peek.style.transform = "translate(" + px.toFixed(1) + "px," + py.toFixed(1) + "px) rotate(" + clamp((tx2 - px) * 0.05, -6, 6).toFixed(2) + "deg)"; peeking = peek.classList.contains("is-on") ? requestAnimationFrame(follow) : 0; }

  /* ---- samples --------------------------------------------------------------------------------- */
  var OPS = [
    ["Lead generation", [
      ["B2B Prospect Research", "Apollo.io and ZoomInfo", "Scraped and verified decision-maker contacts across target industries using Apollo.io and ZoomInfo.", "investment-prospects", "Fictional investment prospect list showing firms, decision-making roles and investment focus", [["500+", "Verified contacts"]]],
      ["LinkedIn Sales Navigator List", "LinkedIn", "Targeted lead list with name, role, company, email pattern, and LinkedIn URLs. Ready for outreach.", "athletics-outreach", "Fictional athletics outreach list showing school programs, contact roles and outreach signals"],
      ["Outreach follow-up tracker", "Sample view", "Each practice’s last response sits beside its next action, so the tracker can be handed off mid-campaign.", "followup-tracker", "Fictional outreach tracker showing each practice’s response and next action"],
      ["Retail tenant shortlist", "Sample view", "Potential tenants compared on space needs, fit and follow-up.", "tenant-shortlist", "Fictional retail tenant shortlist comparing space needs, fit and follow-up"],
      ["Hotel prospect list", "Sample view", "Independent properties, the role that decides, and whether that role has been verified.", "hotel-prospects", "Fictional hotel prospect list showing decision-making roles and verification status"],
      ["Lead export quality check", "Sample view", "A last pass that marks which records to include, merge or hold before outreach.", "export-check", "Fictional lead export showing which records to include, merge or hold for review"]
    ]],
    ["CRM and outreach", [
      ["Email Campaign", "Instantly.ai", "Four weeks of B2B outreach in Instantly, from the prospect list through replies and opportunities.", "instantly-campaign", "Instantly campaign dashboard showing 2.6K sent, 76.9% open rate, 6.06% reply rate and 28 opportunities", [["76.9%", "Open rate"], ["2.6K", "Emails sent"]]],
      ["GHL Pipeline Setup & Cleanup", "GoHighLevel", "Full CRM organization including deduplication, pipeline stage setup, tagging, notes, and task assignment.", "contact-cleanup", "Fictional CRM cleanup queue showing each contact’s stage and assigned task"],
      ["HubSpot Database Cleanup", "HubSpot", "Deduped and re-tagged contacts across a HubSpot instance. Restored pipeline clarity and accurate stage tracking.", null, "", null, "1,000+", "contacts cleaned"],
      ["Instantly campaign chart", "Instantly.ai", "Contacted, opened, replied and opportunities across one of my campaigns.", "instantly-chart", "Instantly campaign chart showing 1,380 contacted, 1,021 opened, 98 replied and 36 opportunities"]
    ]],
    ["Automation", [["Multi-Platform Automation", "Make.com", "A reconstructed list of my Make scenarios for social publishing, captions, and Airtable updates.", "make-scenarios", "Reconstructed workflow list for social publishing, captions, Google Drive, HTTP and Airtable"]]],
    ["Data and sheets", [
      ["Social Publishing Calendar", "Airtable", "An Airtable calendar for Facebook and Instagram posts, with captions, post types, publishing dates, and links.", "airtable-calendar", "Social publishing calendar in Airtable showing captions, post types, and scheduled dates"],
      ["Performance Dashboard & Reports", "Excel and Google Sheets", "Sales performance charts, revenue tracking, and business metrics dashboards, clean enough to hand to a client.", null, "", null, "chart"]
    ]]
  ];
  (function () {
    var desk = $("[data-desk]"), list = make("div", "desk-list"), viewBox = make("div", "desk-view"), screen = make("div", "desk-screen"), info = make("div", "desk-info"), tabs = [];
    list.setAttribute("role", "tablist"); list.setAttribute("aria-label", "Work samples"); viewBox.id = "desk-panel"; viewBox.setAttribute("role", "tabpanel"); viewBox.append(screen, info);
    function choose(n, focus) {
      var s = tabs[n].data;
      tabs.forEach(function (t, i) { t.el.setAttribute("aria-selected", i === n); t.el.tabIndex = i === n ? 0 : -1; });
      viewBox.setAttribute("aria-labelledby", tabs[n].el.id);
      if (focus) tabs[n].el.focus({ preventScroll: true });
      if (list.scrollWidth > list.clientWidth) list.scrollTo({ left: tabs[n].el.offsetLeft - list.offsetLeft - 20, behavior: still ? "auto" : "smooth" });
      var next;
      if (s[3]) { next = make("button"); next.type = "button"; next.setAttribute("aria-label", "Enlarge: " + s[4]); var im = make("img"); im.src = "assets/ops/" + s[3] + ".webp"; im.alt = ""; im.loading = "lazy"; next.append(im); next.addEventListener("click", function () { view("assets/ops/" + s[3] + ".webp", s[4]); }); }
      else { next = make("div", "poster"); if (s[6] === "chart") next.innerHTML = '<svg viewBox="0 0 320 170" aria-hidden="true"><g fill="#3d7be0"><rect x="0" y="120" width="44" height="50" rx="5"/><rect x="55" y="98" width="44" height="72" rx="5"/><rect x="110" y="106" width="44" height="64" rx="5"/><rect x="165" y="70" width="44" height="100" rx="5"/><rect x="220" y="52" width="44" height="118" rx="5"/></g><rect x="275" y="18" width="44" height="152" rx="5" fill="#ffb866"/><path d="M22 96L77 72l55 10 55-38 55-18 55-32" fill="none" stroke="#eaf2fd" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>'; else next.append(make("b", "", s[6]), make("span", "", s[7])); }
      next.classList.add("is-in"); var old = screen.lastElementChild; screen.append(next); if (old) setTimeout(function () { old.remove(); }, still ? 0 : 720);
      while (screen.children.length > 2) screen.firstElementChild.remove();
      info.replaceChildren(); var text = make("div"); text.append(make("h3", "", s[0]), make("p", "tool", s[1]), make("p", "", s[2])); info.append(text);
      if (s[5]) { var st = make("div", "desk-stats"); s[5].forEach(function (x) { var d = make("div"); d.append(make("b", "", x[0]), make("span", "", x[1])); st.append(d); }); info.append(st); }
    }
    OPS.forEach(function (g) {
      var box = make("div"); box.setAttribute("role", "presentation"); box.append(make("h3", "", g[0]));
      g[1].forEach(function (s) {
        var b = make("button", "", s[0]), n = tabs.length; b.type = "button"; b.id = "desk-tab-" + n; b.setAttribute("role", "tab"); b.setAttribute("aria-controls", "desk-panel");
        b.addEventListener("click", function () { choose(n); });
        b.addEventListener("keydown", function (e) { var d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); choose((n + d + tabs.length) % tabs.length, true); } });
        tabs.push({ el: b, data: s }); box.append(b);
      });
      list.append(box);
    });
    choose(0); desk.append(list, viewBox);
  })();

  /* ---- email and figma strip --------------------------------------------------------------------- */
  [["email-sivrenne-launch", "SIVRENNE Collection Launch", "Jewelry, launch campaign"], ["figma-solera-pdp", "Solera Botanicals Product Page", "E-commerce, desktop to mobile"], ["email-northvale", "Northvale Knit Co.", "Fashion, product drop"], ["figma-crestline-solar", "Crestline Solar Quote Form", "Home services lead form"], ["email-lumacoat", "Lumacoat", "Car care, seasonal campaign"], ["figma-lumea-booking", "Lumea Aesthetics Booking Form", "Medspa lead form"], ["email-verane-back-in-stock", "VERANE Back in Stock", "Fashion, restock flow"], ["figma-solera-signup", "Solera Botanicals Klaviyo Signup", "Email and SMS webform"], ["email-amberlune-first-drop", "AMBERLUNE First Drop", "Skincare, post-purchase flow"], ["figma-pulsegrid-trial", "PulseGrid SaaS Trial Signup", "B2B SaaS signup page"], ["email-sivrenne-mothers-day", "SIVRENNE Mother’s Day", "Jewelry, gift guide"], ["figma-solera-email", "Solera Botanicals Welcome Email", "Klaviyo welcome flow"], ["email-sivrenne-checkout", "SIVRENNE Saved Bag", "Jewelry, abandoned checkout flow"]].forEach(function (d) {
    var li = make("li"), a = make("a"), shot = make("span", "shot"), im = make("img");
    a.href = SITE + "/portfolio#" + (d[0].indexOf("email") ? "figma-design" : "email-design"); a.target = "_blank"; a.rel = "noopener"; a.draggable = false;
    im.src = "assets/design/" + d[0] + ".webp"; im.alt = ""; im.loading = "lazy"; im.width = 720; im.height = 450; im.draggable = false;
    shot.append(im); a.append(shot, make("strong", "", d[1]), make("small", "", d[2])); li.append(a); $("[data-strip]").append(li);
  });
  (function (el) { // drag with a mouse, native scroll everywhere else
    var d = null;
    el.addEventListener("pointerdown", function (e) { if (e.pointerType === "mouse" && e.button === 0) d = { x: e.clientX, l: el.scrollLeft, m: 0 }; });
    window.addEventListener("pointermove", function (e) { if (!d) return; d.m = Math.max(d.m, Math.abs(e.clientX - d.x)); if (d.m > 4) { el.style.scrollSnapType = "none"; el.scrollLeft = d.l - (e.clientX - d.x); } });
    window.addEventListener("pointerup", function () { if (d && d.m > 4) { var stop = function (e) { e.preventDefault(); e.stopPropagation(); }; el.addEventListener("click", stop, { capture: true, once: true }); setTimeout(function () { el.removeEventListener("click", stop, true); }, 60); } d = null; });
  })($("[data-strip]"));

  /* ---- the CRM that tidies itself ------------------------------------------------------------------- */
  (function () {
    var box = $("[data-crm]"), table = $("[data-crm-table]"), status = $("[data-crm-status]"), steps = $$("[data-fix-steps] button"), at = 0, timer = 0;
    var SAY = ["8 records, 3 duplicates, 6 blanks", "8 records, 3 duplicates, 0 blanks", "5 records, 0 duplicates", "5 records, each with a next step"];
    // name, company, email, stage, tidy name, tidy company, tidy email, tidy stage, next step, duplicate of
    var R = [
      ["Dana Whitlow", "Brightfork Foods", "dana@brightfork.example", "lead", , , , "New", "Send introduction"],
      ["dana whitlow", "BRIGHTFORK FOODS", "", "lead??", , , "dana@brightfork.example", , , 0],
      ["Marcus Oyelaran", "Halden Freight", "", "new", , , "marcus@halden.example", "New", "Call on Tuesday"],
      ["Priya Raman", "", "priya@copperline.example", "contacted", , "Copperline Dental", , "Contacted", "Follow up Thursday"],
      ["M. Oyelaran", "Halden Freight Inc", "marcus@halden.example", "new", , , , , , 2],
      ["Luis Ferrer", "Tidewell Marine", "luis@tidewell.example", "", , , , "New", "Send introduction"],
      ["priya r.", "Copperline dental", "", "contacted", , , "priya@copperline.example", , , 3],
      ["Joan Abbott", "Northgate Homes", "", "replied", , , "joan@northgate.example", "Replied", "Send sample list"]
    ];
    var rows = R.map(function (r, i) { var e = make("div", "crm-row"); e.style.setProperty("--at", i); table.append(e); return e; });
    function draw(step) {
      var line = 0, spot = [];
      R.forEach(function (r, i) { if (step < 2 || r[9] === undefined) spot[i] = line++; });
      rows.forEach(function (row, i) {
        var r = R[i], dup = r[9] !== undefined, cell = function (k, cls) {
          var raw = r[k], tidy = r[k + 4], now = step >= 1 && raw === "" ? tidy : raw, s = make("span", cls);
          if (k === 3 && step >= 2 && tidy) now = tidy;
          if (!now) { s.append(make("div", "blank")); return s; }
          if (k === 3) s.append(make("em", step >= 2 ? "" : "raw", now)); else s.textContent = now;
          if ((step === 1 && raw === "") || (step === 2 && k === 3 && !dup)) s.classList.add("fresh");
          return s;
        };
        var nx = make("span", "nx", step === 3 && !dup ? r[8] : "No next step"); if (step === 3 && !dup) nx.classList.add("fresh");
        row.replaceChildren(cell(0, "nm"), cell(1, "co"), cell(2, "em"), cell(3, "st"), nx);
        row.classList.toggle("is-dup", dup && step < 2); row.classList.toggle("is-gone", dup && step >= 2); row.style.zIndex = dup ? 1 : 2;
        row.style.setProperty("--at", dup && step >= 2 ? spot[r[9]] : spot[i]);
      });
      table.dataset.step = step; status.textContent = SAY[step];
      table.style.height = step >= 2 ? "calc(5 * var(--row))" : "";
      steps.forEach(function (b, i) { if (i + 1 === step) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
      at = step;
    }
    function play() { clearTimeout(timer); timer = setTimeout(function () { if (at < 3) { draw(at + 1); if (at < 3) play(); } }, at === 0 ? 1300 : 2600); }
    steps.forEach(function (b, i) { b.addEventListener("click", function () { clearTimeout(timer); draw(i + 1); }); });
    $("[data-crm-replay]").addEventListener("click", function () { draw(0); play(); });
    draw(still ? 3 : 0); if (!still) whenSeen(box, play, "0px 0px -35% 0px");
  })();

  /* ---- NOVA board ------------------------------------------------------------------------------------- */
  (function () {
    var STEPS = [
      ["Research the lead", "I give the prospect an owner and save the reason for reaching out. Someone picking up the record can see why this company belongs on the list.", "Send an introduction", ["Monday: Aaron added the company and noted its new distribution site."]],
      ["Record the outreach", "After the first email, I record the contact and set a reminder. The next person can see when a follow-up is due.", "Follow up on Thursday", ["Tuesday: Aaron logged the introduction and set a Thursday reminder.", "Monday: Lead added."]],
      ["Hand over the reply", "When the prospect replies, I update the stage and record what they asked for. The owner can pick up the conversation from its history.", "Send the requested service overview", ["Wednesday: Prospect replied and asked for a service overview.", "Tuesday: Introduction sent and reminder set.", "Monday: Lead added."]]
    ];
    var b = $("[data-board]"), lanes = $("[data-stage-at]", b), lead = $(".lead", b), log = $("[data-board-log]"), next = $("[data-board-next]"), back = $("[data-board-back]"), n = 0;
    function go(to, quiet) {
      n = to; var s = STEPS[n]; lanes.dataset.stageAt = n;
      $("[data-board-name]").textContent = s[0]; $("[data-board-note]").textContent = s[1]; $("[data-board-action]").textContent = s[2];
      log.replaceChildren.apply(log, s[3].map(function (t, i) { return make("li", i || quiet ? "" : "is-new", t); }));
      back.disabled = n === 0; next.textContent = n === 2 ? "Start again" : "Move the lead forward";
      if (!quiet) { lead.classList.remove("is-moving"); void lead.offsetWidth; lead.classList.add("is-moving"); }
    }
    next.addEventListener("click", function () { go((n + 1) % 3); }); back.addEventListener("click", function () { if (n) go(n - 1); if (!n) next.focus(); }); go(0, true);
  })();

  /* ---- phones: long passages fold behind their headings ----------------------------------------------- */
  var phone = matchMedia("(max-width: 40rem)"), folds = 0;
  function fold(head, body, open, label) { // label: the heading has no text of its own, so give it some
    if (!head || !body) return;
    var btn = make("button", "fold"), words = make("span"), row = head.parentNode; btn.type = "button"; btn.append(words);
    if (!body.id) body.id = "fold-" + ++folds; btn.setAttribute("aria-controls", body.id);
    function set(v) { btn.setAttribute("aria-expanded", v); row.classList.toggle("is-open", v); if (v) body.removeAttribute("hidden"); else body.setAttribute("hidden", "until-found"); }
    function apply() {
      if (phone.matches === !!btn.parentNode) return;
      if (phone.matches) { if (label) words.textContent = label; else words.append.apply(words, [].slice.call(head.childNodes)); head.append(btn); head.classList.add("has-fold"); set(open); }
      else { set(true); if (!label) head.append.apply(head, [].slice.call(words.childNodes)); btn.remove(); row.classList.remove("is-open"); head.classList.remove("has-fold"); }
    }
    btn.addEventListener("click", function () { set(btn.getAttribute("aria-expanded") !== "true"); });
    body.addEventListener("beforematch", function () { set(true); }); // the browser's own page search can open it
    phone.addEventListener("change", apply); apply();
  }
  $$("[data-svc] li").forEach(function (li, i) { fold($("h3", li), $("p", li), i === 0); });
  $$(".nova-more h3, .jobs-tools h3, .also h3").forEach(function (h) { fold(h, h.nextElementSibling, false); });
  $$(".plan").forEach(function (p) { fold($(".plan-more", p), $("ul", p), false, "See what's included"); });
  (function () { var t = $("[data-thread]"); function reach() { if (phone.matches) t.tabIndex = 0; else t.removeAttribute("tabindex"); } phone.addEventListener("change", reach); reach(); })(); // arrow keys can move the row

  /* ---- pricing -------------------------------------------------------------------------------------------- */
  (function () {
    var money = function (n) { return "$" + Math.round(n).toLocaleString("en-US"); }, plans = $$(".plan");
    plans.forEach(function (p) {
      var w = $(".windows", p), h = +p.dataset.hours; for (var i = 0; i < h; i++) w.append(make("i"));
      ({ 10: [[3, 7]], 20: [[6, 8], [14, 1]], 30: [[2, 12], [11, 16], [23, 4]] })[h].forEach(function (d) { var im = make("img"); im.src = peep(d[1]); im.alt = ""; im.loading = "lazy"; w.children[d[0]].append(im); });
      whenSeen(w, function () { $$("i", w).reverse().forEach(function (e, i) { setTimeout(function () { e.classList.add("on"); }, still ? 0 : 150 + i * 1500 / h + Math.random() * 90); }); }, "0px 0px -12% 0px");
    });
    $$('.cycle input').forEach(function (r) {
      r.addEventListener("change", function () {
        var yearly = r.value === "yearly" && r.checked;
        plans.forEach(function (p) {
          var b = $("[data-price]", p), from = parseFloat(b.textContent.replace(/[^\d.]/g, "")), to = yearly ? p.dataset.yearly / 12 : +p.dataset.monthly, t0 = performance.now();
          $("[data-billed]", p).textContent = yearly ? money(p.dataset.yearly) + "/year billed annually" : "Billed monthly";
          if (still) { b.textContent = money(to); return; }
          (function roll(now) { var t = clamp((now - t0) / 550, 0, 1); b.textContent = money(from + (to - from) * (1 - Math.pow(1 - t, 3))); if (t < 1) requestAnimationFrame(roll); })(t0);
        });
      });
    });
  })();

  /* ---- contact ----------------------------------------------------------------------------------------------- */
  function clocks() { $$("[data-clock]").forEach(function (c) { c.textContent = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: c.dataset.clock }).format(new Date()); }); }
  clocks(); setInterval(clocks, 15000);
  (function () {
    var form = $("[data-brief]"), done = $("[data-brief-done]"), text = "";
    var RULES = { name: function (v) { return v ? "" : "Add your name so I know who's writing."; }, email: function (v) { return !v ? "Add your email so I can reply." : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "" : "That email looks incomplete. Check for an @ and a domain."; }, brief: function (v) { return v ? "" : "Add a line or two about the work."; } };
    function check(f) { var m = RULES[f.name](f.value.trim()); $("#" + f.id + "-e").textContent = m; if (m) f.setAttribute("aria-invalid", "true"); else f.removeAttribute("aria-invalid"); return !m; }
    var fields = $$("input, textarea", form);
    fields.forEach(function (f) { f.addEventListener("blur", function () { if (f.value) check(f); }); f.addEventListener("input", function () { if (f.hasAttribute("aria-invalid")) check(f); }); });
    form.addEventListener("submit", function (e) {
      e.preventDefault(); var bad = fields.filter(function (f) { return !check(f); }); if (bad.length) { bad[0].focus(); return; }
      var v = {}; fields.forEach(function (f) { v[f.name] = f.value.trim(); });
      text = "Name: " + v.name + "\nReply email: " + v.email + "\n\nProject or task brief:\n" + v.brief;
      var url = "mailto:aaronnoviciova@gmail.com?subject=" + encodeURIComponent("Portfolio inquiry from " + v.name) + "&body=" + encodeURIComponent(text);
      $("[data-brief-open]").href = url; done.hidden = false; location.href = url;
    });
    $("[data-brief-copy]").addEventListener("click", function (e) {
      var b = e.currentTarget, ok = function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy brief"; }, 1800); };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(ok, function () { b.textContent = "Copy failed"; }); else b.textContent = "Copy failed";
    });
  })();

  /* ---- finale: same crowd, everyone answered ------------------------------------------------------------------- */
  (function () {
    var box = $("[data-finale-crowd]"), name = $("[data-finale-name]"), order = [3, 11, 7, 16, 0, 14, 9, 5, 18, 2, 12, 6], count = innerWidth < 700 ? 6 : 12;
    for (var i = 0; i < count; i++) {
      var s = make("span", i % 3 === 1 ? "flip" : ""), im = make("img"); im.src = peep(order[i]); im.alt = ""; im.loading = "lazy"; im.width = 300; im.height = 405;
      s.style.cssText = "left:" + ((i + 0.5) / count * 100).toFixed(1) + "%;--d:" + (2.4 + i % 4 * 0.5) + "s;--w:-" + (i * 0.37).toFixed(2) + "s;--c:" + (0.1 + i * 0.09).toFixed(2) + "s;z-index:" + (i % 2);
      s.append(im); box.append(s);
      (function (s) { s.addEventListener("pointerenter", function () { s.classList.add("is-hop"); setTimeout(function () { s.classList.remove("is-hop"); }, 320); }); })(s);
    }
    whenSeen(box, function () { box.classList.add("is-in"); }, "0px 0px -20% 0px");
    var letters = name.textContent.split("").map(function (c) { var e = make("i", "", c === " " ? "\u00a0" : c); e.w = 100; e.t = 100; return e; }); name.replaceChildren.apply(name, letters);
    if (still || !matchMedia("(hover: hover)").matches) return;
    var run = 0;
    function ease() { var busy = false; letters.forEach(function (e) { e.w += (e.t - e.w) * 0.13; if (Math.abs(e.t - e.w) > 0.2) busy = true; e.style.fontStretch = e.w.toFixed(1) + "%"; }); run = busy ? requestAnimationFrame(ease) : 0; }
    $(".finale").addEventListener("pointermove", function (e) { var W = innerWidth, sum = 0; letters.forEach(function (l) { var r = l.getBoundingClientRect(), d = (e.clientX - (r.left + r.right) / 2) / (W * 0.13); l.g = Math.exp(-d * d); sum += l.g; }); letters.forEach(function (l) { l.t = clamp(94 + l.g * 34 - sum * 0.6, 75, 125); }); if (!run) run = requestAnimationFrame(ease); });
    $(".finale").addEventListener("pointerleave", function () { letters.forEach(function (l) { l.t = 100; }); if (!run) run = requestAnimationFrame(ease); });
  })();

  onScroll();
})();
