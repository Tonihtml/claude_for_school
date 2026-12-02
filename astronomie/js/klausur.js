/* Tab „Klausurthemen“: Themen-Leiste, Video-Umschalter, Kapitel, Karteikarten, Fortschritt */
(function () {
  "use strict";
  const panel = document.getElementById("panel-klausur");
  if (!panel) return;
  const wrapEl = panel.querySelector(".kt");
  const topics = Array.from(panel.querySelectorAll(".kt-topic"));
  const rail = Array.from(panel.querySelectorAll(".kt-rb"));
  const KEY = "sonnensystem-themen";
  let cur = 0;

  // Höhe der oberen Leiste -> Position der Themen-Leiste
  const topbar = document.querySelector(".topbar");
  function setTopbar() { if (topbar) document.documentElement.style.setProperty("--tbh", topbar.offsetHeight + "px"); }
  setTopbar();
  window.addEventListener("resize", setTopbar);

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { return {}; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* privat */ } }
  let done = load();

  function pauseAll(except) { panel.querySelectorAll("video").forEach(function (v) { if (v !== except) v.pause(); }); }
  function isAll() { return wrapEl.classList.contains("all"); }

  function show(i, opts) {
    opts = opts || {};
    cur = (i + topics.length) % topics.length;
    pauseAll();
    topics.forEach(function (t, j) { t.hidden = isAll() ? false : j !== cur; });
    rail.forEach(function (b, j) { b.setAttribute("aria-selected", String(j === cur)); });
    if (!opts.noHash) history.replaceState(null, "", "#kt-" + (cur + 1));
    if (opts.scroll !== false) {
      const target = isAll() ? topics[cur] : wrapEl.querySelector(".kt-rail");
      if (isAll()) target.scrollIntoView({ behavior: "smooth", block: "start" });
      else {
        const y = topics[cur].getBoundingClientRect().top + window.scrollY - (topbar ? topbar.offsetHeight : 64) - 80;
        if (window.scrollY > y) window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
      }
    }
  }

  function render() {
    rail.forEach(function (b, j) { b.classList.toggle("done", !!done[j + 1]); });
    topics.forEach(function (t, j) {
      const btn = t.querySelector(".kt-done");
      if (!btn) return;
      const on = !!done[j + 1];
      btn.classList.toggle("on", on);
      btn.textContent = on ? "✓ Thema sitzt" : "Thema als „sitzt“ markieren";
    });
    const n = Object.keys(done).filter(function (k) { return done[k]; }).length;
    const ring = panel.querySelector(".kt-ring");
    if (ring) { ring.style.setProperty("--p", String(Math.round(n / 6 * 100))); ring.querySelector("span").textContent = n + "/6"; }
    const txt = document.getElementById("kt-prog-text");
    if (txt) txt.textContent = n === 6 ? "Alle 6 Themen sitzen – stark!" : n + " von 6 Themen sitzen";
  }

  rail.forEach(function (b, j) { b.addEventListener("click", function () { show(j); }); });

  topics.forEach(function (t, j) {
    const nx = t.querySelector(".kt-next"), pv = t.querySelector(".kt-prev"), dn = t.querySelector(".kt-done");
    if (nx) nx.addEventListener("click", function () { show(j + 1); });
    if (pv) pv.addEventListener("click", function () { show(j - 1); });
    if (dn) dn.addEventListener("click", function () { done[j + 1] = !done[j + 1]; save(done); render(); });

    // Video-Umschalter
    const tabs = Array.from(t.querySelectorAll(".kt-vtab"));
    const panes = Array.from(t.querySelectorAll(".kt-vpane"));
    tabs.forEach(function (tb, k) {
      tb.addEventListener("click", function () {
        pauseAll();
        tabs.forEach(function (x, m) { x.setAttribute("aria-selected", String(m === k)); });
        panes.forEach(function (p, m) {
          p.hidden = m !== k;
          if (m === k) { const v = p.querySelector("video"); if (v && v.preload === "none") { v.preload = "metadata"; } }
        });
      });
    });

    // Kapitel
    panes.forEach(function (p) {
      const v = p.querySelector("video");
      const chips = Array.from(p.querySelectorAll(".kt-chap"));
      chips.forEach(function (c) {
        c.addEventListener("click", function () {
          v.currentTime = parseFloat(c.dataset.t);
          const pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
        });
      });
      v.addEventListener("timeupdate", function () {
        let idx = 0;
        chips.forEach(function (c, i) { if (v.currentTime + 0.25 >= parseFloat(c.dataset.t)) idx = i; });
        chips.forEach(function (c, i) { c.classList.toggle("active", i === idx); });
      });
      v.addEventListener("play", function () { document.querySelectorAll("video").forEach(function (o) { if (o !== v) o.pause(); }); });
    });

    // Karteikarten
    const cards = Array.from(t.querySelectorAll(".kt-card"));
    cards.forEach(function (c) {
      c.addEventListener("click", function () { c.setAttribute("aria-pressed", c.getAttribute("aria-pressed") === "true" ? "false" : "true"); });
    });
    const fa = t.querySelector(".kt-flipall");
    if (fa) fa.addEventListener("click", function () {
      const anyFront = cards.some(function (c) { return c.getAttribute("aria-pressed") !== "true"; });
      cards.forEach(function (c) { c.setAttribute("aria-pressed", anyFront ? "true" : "false"); });
      fa.textContent = anyFront ? "alle zurückdrehen" : "alle umdrehen";
    });
  });

  // Alle untereinander
  const allBtn = document.getElementById("kt-all");
  if (allBtn) allBtn.addEventListener("click", function () {
    const on = !isAll();
    wrapEl.classList.toggle("all", on);
    allBtn.textContent = on ? "Ein Thema nach dem anderen" : "Alle Themen untereinander";
    show(cur, { noHash: true });
  });

  // Pfeiltasten
  document.addEventListener("keydown", function (e) {
    if (panel.hidden || isAll()) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "video" || tag === "select") return;
    if (e.key === "ArrowRight") { show(cur + 1); e.preventDefault(); }
    if (e.key === "ArrowLeft") { show(cur - 1); e.preventDefault(); }
  });

  // Sprungziele (#kt-3, Links auf Kapitel in den ausgeklappten Infos)
  document.addEventListener("kt-goto", function (e) {
    const el = e.detail;
    const t = el.closest(".kt-topic");
    if (!t) return;
    const j = topics.indexOf(t);
    if (j !== cur || t.hidden) show(j, { noHash: true, scroll: false });
    const d = el.closest("details");
    if (d) d.open = true;
  });

  const m = /^#kt-(\d)$/.exec(location.hash);
  show(m ? parseInt(m[1], 10) - 1 : 0, { noHash: true, scroll: false });
  render();
  // Direktlink auf eine Stelle in den ausgeklappten Infos, z. B. #kt-k5
  const deep = !m && /^#kt-/.test(location.hash) ? document.getElementById(location.hash.slice(1)) : null;
  if (deep && panel.contains(deep)) {
    document.dispatchEvent(new CustomEvent("kt-goto", { detail: deep }));
    requestAnimationFrame(function () { deep.scrollIntoView({ block: "start" }); });
  }
})();
