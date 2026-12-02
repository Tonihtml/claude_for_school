/* Das Sonnensystem – Lernwebsite: Tabs, Kapitelmarken, Fortschritt, Inhaltsverzeichnis */
(function () {
  "use strict";

  const tabs = Array.from(document.querySelectorAll(".tab"));
  const panels = Array.from(document.querySelectorAll(".panel"));

  function showPanel(id, opts) {
    opts = opts || {};
    tabs.forEach(function (t) { t.setAttribute("aria-selected", String(t.dataset.panel === id)); });
    panels.forEach(function (p) { p.hidden = p.id !== id; });
    document.querySelectorAll("video").forEach(function (v) { if (!v.closest("#" + id)) v.pause(); });
    if (!opts.keepScroll) window.scrollTo({ top: 0, behavior: "auto" });
  }

  function goToHash(hash, smooth) {
    if (!hash || hash === "#") { showPanel("panel-videos"); return; }
    const id = hash.replace(/^#/, "");
    if (id === "videos") { showPanel("panel-videos"); return; }
    if (id === "lernen") { showPanel("panel-lernen"); return; }
    if (id === "klausur") { showPanel("panel-klausur"); return; }
    const el = document.getElementById(id);
    if (!el) { showPanel("panel-videos"); return; }
    const panel = el.closest(".panel");
    if (panel) showPanel(panel.id, { keepScroll: true });
    document.dispatchEvent(new CustomEvent("kt-goto", { detail: el }));
    requestAnimationFrame(function () {
      el.scrollIntoView({ behavior: smooth ? "smooth" : "instant", block: "start" });
    });
  }

  tabs.forEach(function (t) {
    t.addEventListener("click", function () {
      const target = { "panel-videos": "#videos", "panel-klausur": "#klausur", "panel-lernen": "#lernen" }[t.dataset.panel] || "#videos";
      history.replaceState(null, "", target);
      showPanel(t.dataset.panel);
    });
  });

  // Interne Links, die evtl. in den anderen Tab führen
  document.addEventListener("click", function (e) {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const hash = a.getAttribute("href");
    if (hash.length < 2) return;
    e.preventDefault();
    history.replaceState(null, "", hash);
    goToHash(hash, true);
  });

  window.addEventListener("hashchange", function () { goToHash(location.hash, true); });
  goToHash(location.hash, false);

  // ---------- Videos: Kapitel springen, aktives Kapitel markieren ----------
  document.querySelectorAll(".video-section").forEach(function (sec) {
    const video = sec.querySelector("video");
    const buttons = Array.from(sec.querySelectorAll(".chapters button"));
    buttons.forEach(function (b) {
      b.addEventListener("click", function () {
        video.currentTime = parseFloat(b.dataset.t);
        const p = video.play();
        if (p && p.catch) p.catch(function () {});
      });
    });
    video.addEventListener("timeupdate", function () {
      const t = video.currentTime;
      let idx = 0;
      buttons.forEach(function (b, i) { if (t + 0.25 >= parseFloat(b.dataset.t)) idx = i; });
      buttons.forEach(function (b, i) { b.classList.toggle("active", i === idx); });
    });
    video.addEventListener("play", function () {
      document.querySelectorAll("video").forEach(function (v) { if (v !== video) v.pause(); });
    });
    video.addEventListener("ended", function () { setSeen(sec.dataset.video, true); });
  });

  // ---------- Fortschritt „angesehen“ (nur in diesem Browser) ----------
  function loadSeen() {
    try { return JSON.parse(localStorage.getItem("sonnensystem-gesehen") || "{}"); } catch (err) { return {}; }
  }
  function saveSeen(obj) {
    try { localStorage.setItem("sonnensystem-gesehen", JSON.stringify(obj)); } catch (err) { /* z. B. privater Modus */ }
  }
  let seen = loadSeen();
  function renderSeen() {
    document.querySelectorAll("[data-seen-btn]").forEach(function (btn) {
      const on = !!seen[btn.dataset.seenBtn];
      btn.classList.toggle("seen", on);
      btn.textContent = on ? "✓ Angesehen" : "Als angesehen markieren";
    });
    document.querySelectorAll(".part-card").forEach(function (c) {
      c.classList.toggle("is-seen", !!seen[c.dataset.video]);
    });
    const n = Object.keys(seen).filter(function (k) { return seen[k]; }).length;
    const prog = document.getElementById("progress-text");
    if (prog) prog.textContent = n + " von " + document.querySelectorAll(".video-section").length + " Videos angesehen";
  }
  function setSeen(key, val) { seen[key] = val; saveSeen(seen); renderSeen(); }
  document.querySelectorAll("[data-seen-btn]").forEach(function (btn) {
    btn.addEventListener("click", function () { setSeen(btn.dataset.seenBtn, !seen[btn.dataset.seenBtn]); });
  });
  renderSeen();

  // ---------- Inhaltsverzeichnis: aktiven Abschnitt markieren ----------
  const tocLinks = Array.from(document.querySelectorAll(".toc a[href^='#']"));
  const targets = tocLinks.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); }).filter(Boolean);
  if ("IntersectionObserver" in window && targets.length) {
    const obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          tocLinks.forEach(function (a) { a.classList.toggle("active", a.getAttribute("href") === "#" + en.target.id); });
        }
      });
    }, { rootMargin: "-90px 0px -70% 0px" });
    targets.forEach(function (t) { obs.observe(t); });
  }

  // ---------- Selbsttest: alle auf-/zuklappen ----------
  const openAll = document.getElementById("quiz-open");
  const closeAll = document.getElementById("quiz-close");
  if (openAll) openAll.addEventListener("click", function () { document.querySelectorAll("details.q").forEach(function (d) { d.open = true; }); });
  if (closeAll) closeAll.addEventListener("click", function () { document.querySelectorAll("details.q").forEach(function (d) { d.open = false; }); });

  const printBtn = document.getElementById("print-btn");
  if (printBtn) printBtn.addEventListener("click", function () {
    showPanel("panel-lernen", { keepScroll: true });
    document.querySelectorAll("details.q").forEach(function (d) { d.open = true; });
    window.print();
  });
})();

/* Planeten-Steckbriefe und Kapitel-Sprünge aus dem Themen-Wegweiser */
(function () {
  "use strict";
  // jede Planeten-Auswahl (Lernübersicht und ausgeklappte Infos im Tab Klausurthemen) arbeitet für sich
  document.querySelectorAll(".planet-picker").forEach(function (picker) {
    const scope = picker.parentElement;
    const btns = Array.from(picker.querySelectorAll(".pp"));
    const cards = Array.from(scope.children).filter(function (el) { return el.classList.contains("planet-card"); });
    const prev = scope.querySelector('[id$="pl-prev"]'), next = scope.querySelector('[id$="pl-next"]'), all = scope.querySelector('[id$="pl-all"]');
    let idx = 0;
    function showPlanet(i) {
      idx = (i + btns.length) % btns.length;
      scope.classList.remove("show-all");
      if (all) all.textContent = "Alle untereinander anzeigen";
      btns.forEach(function (b, j) { b.setAttribute("aria-selected", String(j === idx)); });
      cards.forEach(function (c, j) { c.hidden = j !== idx; });
    }
    btns.forEach(function (b, i) { b.addEventListener("click", function () { showPlanet(i); }); });
    if (prev) prev.addEventListener("click", function () { showPlanet(idx - 1); });
    if (next) next.addEventListener("click", function () { showPlanet(idx + 1); });
    if (all) all.addEventListener("click", function () {
      const on = !scope.classList.contains("show-all");
      scope.classList.toggle("show-all", on);
      all.textContent = on ? "Nur einen Planeten anzeigen" : "Alle untereinander anzeigen";
    });
  });

  document.addEventListener("click", function (e) {
    const a = e.target.closest("a[data-seek]");
    if (!a) return;
    const sec = document.querySelector(a.getAttribute("href"));
    const v = sec ? sec.querySelector("video") : null;
    if (!v) return;
    setTimeout(function () {
      v.currentTime = parseFloat(a.dataset.seek);
      const p = v.play();
      if (p && p.catch) p.catch(function () {});
    }, 50);
  });
})();
