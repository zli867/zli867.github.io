// Looking Upwind: pick a 2025 forecast cycle (date + 06Z/12Z) and play its ML-vs-NAQFC video.
// Videos: videos/gif_YYYYMMDDCC.mp4. videos/manifest.json (written by make_forecast_gif.py) is
// optional: it tells the page which cycles exist; without it the page just tries to load the video.
(() => {
  const YEAR = 2025, VIDEO_DIR = "videos/";
  let FPS = 2, LEADS = 24, items = null;     // items: "YYYYMMDDCC" -> summary, or null without a manifest

  const $ = (id) => document.getElementById(id);
  const video = $("video"), lead = $("lead"), dateInput = $("date");
  const jan1 = Date.UTC(YEAR, 0, 1), dec31 = Date.UTC(YEAR, 11, 31);
  const state = { day: new Date(Date.UTC(YEAR, 7, 1)), cycle: "12" };
  let userPaused = false;

  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
  const isoDay = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const key = () => ymd(state.day) + state.cycle;
  const initTime = () => Date.UTC(state.day.getUTCFullYear(), state.day.getUTCMonth(), state.day.getUTCDate(), +state.cycle);
  const fmtHour = (t) => { const d = new Date(t); return `${d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })} ${pad(d.getUTCHours())}Z`; };

  // ------------------------------------------------------------ selection
  function select(day) {
    state.day = new Date(Math.min(Math.max(day.getTime(), jan1), dec31));
    dateInput.value = isoDay(state.day);
    document.querySelectorAll(".cycle").forEach((b) => b.setAttribute("aria-pressed", b.dataset.cycle === state.cycle));
    history.replaceState(null, "", "#" + key());
    loadVideo();
  }

  function loadVideo() {
    const k = key(), s = items && items[k];
    $("missing").hidden = true;
    if (items && !s) { video.removeAttribute("src"); video.load(); $("missing").hidden = false; return; }
    video.src = VIDEO_DIR + (s && s.video ? s.video : `gif_${k}.mp4`);
    if (!userPaused) video.play().catch(() => {});
  }
  video.addEventListener("error", () => { if (video.getAttribute("src")) $("missing").hidden = false; });
  video.addEventListener("loadeddata", () => { $("missing").hidden = true; });

  // ------------------------------------------------------------ lead slider + play
  const leadAt = (t) => Math.min(LEADS, Math.floor(t * FPS + 1e-3) + 1);
  (function tick() {
    const L = leadAt(video.currentTime || 0);
    if (document.activeElement !== lead || !video.paused) lead.value = L;
    $("lead-label").innerHTML = `Lead ${pad(L)} h<small>valid ${fmtHour(initTime() + L * 36e5)}</small>`;
    requestAnimationFrame(tick);
  })();
  lead.addEventListener("input", () => {
    userPaused = true; video.pause();
    video.currentTime = (+lead.value - 0.5) / FPS;          // middle of that lead's frame
  });
  const setPlayIcon = () => {
    $("play").textContent = video.paused ? "▶" : "❚❚";
    $("play").setAttribute("aria-label", video.paused ? "Play" : "Pause");
  };
  $("play").addEventListener("click", () => {
    if (video.paused) { userPaused = false; video.play().catch(() => {}); }
    else { userPaused = true; video.pause(); }
  });
  video.addEventListener("play", setPlayIcon);
  video.addEventListener("pause", setPlayIcon);

  // ------------------------------------------------------------ fit to window + full screen
  const fig = document.querySelector("figure");
  let fit = true;
  try { fit = localStorage.getItem("lu-fit") !== "0"; } catch (e) {}
  const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;
  function layout() {
    $("fit").setAttribute("aria-pressed", fit);
    if (!fit || fsElement() === fig || window.innerWidth <= 700) { fig.style.maxWidth = ""; return; }
    const ar = (video.videoWidth || 1500) / (video.videoHeight || 1450);
    const cs = getComputedStyle(fig);
    const chrome = fig.querySelector(".figure-top").offsetHeight + fig.querySelector(".scrub").offsetHeight +
      parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + 16;          // bars + padding + a small margin
    const h = Math.max(260, window.innerHeight - chrome);
    fig.style.maxWidth = Math.round(h * ar + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)) + "px";
  }
  $("fit").addEventListener("click", () => {
    fit = !fit;
    try { localStorage.setItem("lu-fit", fit ? "1" : "0"); } catch (e) {}
    layout();
    if (fit) setTimeout(() => fig.scrollIntoView({ block: "start", behavior: "smooth" }), 220);
  });
  const canFs = !!(fig.requestFullscreen || fig.webkitRequestFullscreen);
  $("fullscreen").hidden = !canFs;
  function toggleFullscreen() {
    if (fsElement()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else (fig.requestFullscreen || fig.webkitRequestFullscreen).call(fig);
  }
  $("fullscreen").addEventListener("click", toggleFullscreen);
  const onFs = () => { $("fullscreen").textContent = fsElement() ? "Exit full screen" : "⛶ Full screen"; layout(); };
  document.addEventListener("fullscreenchange", onFs);
  document.addEventListener("webkitfullscreenchange", onFs);
  window.addEventListener("resize", layout);
  video.addEventListener("loadedmetadata", layout);
  layout();

  // ------------------------------------------------------------ date + cycle
  const shift = (n) => select(new Date(state.day.getTime() + n * 864e5));
  $("prev-day").addEventListener("click", () => shift(-1));
  $("next-day").addEventListener("click", () => shift(1));
  dateInput.addEventListener("change", () => {
    const [y, m, d] = dateInput.value.split("-").map(Number);
    if (y) select(new Date(Date.UTC(y, m - 1, d)));
  });
  document.querySelectorAll(".cycle").forEach((b) =>
    b.addEventListener("click", () => { state.cycle = b.dataset.cycle; select(state.day); }));
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input")) return;
    if (e.key === "ArrowLeft") { shift(-1); e.preventDefault(); }
    else if (e.key === "ArrowRight") { shift(1); e.preventDefault(); }
    else if (e.key === " ") { $("play").click(); e.preventDefault(); }
    else if ((e.key === "f" || e.key === "F") && canFs) { toggleFullscreen(); e.preventDefault(); }
  });

  // ------------------------------------------------------------ start: #YYYYMMDDCC, else the latest video
  function startDay() {
    const h = location.hash.slice(1);
    let k = /^\d{10}$/.test(h) ? h : null;
    if (!k && items) k = Object.keys(items).sort().pop() || null;
    if (!k) return state.day;
    state.cycle = k.slice(8) === "06" ? "06" : "12";
    return new Date(Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8)));
  }
  setPlayIcon();
  fetch(VIDEO_DIR + "manifest.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then((m) => { items = m.items || {}; FPS = m.fps || FPS; LEADS = m.leads || LEADS; })
    .catch(() => {})
    .finally(() => select(startDay()));
})();
