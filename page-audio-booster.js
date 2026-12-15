(() => {
  const VERSION = 6;
  const existing = window.__pageAudioBooster;
  if (existing) {
    existing.open();
    if (existing.version !== VERSION) {
      const oldStatus = document.querySelector("#page-audio-booster-panel .pab-status");
      if (oldStatus) oldStatus.textContent = "Yeni sürüm için sayfayı yenileyip betiği tekrar çalıştırın.";
    }
    return;
  }

  const MAX_VOLUME = 400; // %
  const MAX_EQ = 20;      // dB

  const mediaRecords = new Set();
  const mediaByElement = new WeakMap();
  let audioContext, lowFilter, highFilter, volumeGain, loudnessCompressor, limiter, outputAnalyser;
  let observer, monitorInterval, enabled = false, busy = false;

  const panel = document.createElement("section");
  panel.id = "page-audio-booster-panel";
  panel.innerHTML = `
    <div class="pab-brand">Kalradia Team</div>
    <header>
      <strong>Sekme Ses Ayarı</strong>
      <button type="button" data-action="minimize" aria-label="Paneli küçült">−</button>
    </header>

    <div class="pab-now">
      <img class="pab-art" alt="" hidden>
      <div class="pab-meta">
        <div class="pab-label">Şu an çalıyor</div>
        <div class="pab-title">—</div>
        <div class="pab-artist"></div>
      </div>
    </div>
    <div class="pab-progress"><div class="pab-bar"></div></div>
    <div class="pab-times"><span class="pab-cur">0:00</span><span class="pab-dur">0:00</span></div>
    <canvas class="pab-viz" width="260" height="46"></canvas>

    <button type="button" data-action="toggle" class="pab-toggle">Ses kontrolünü başlat</button>
    <label class="pab-control">
      <span>Ses seviyesi <output data-value="volume">100%</output></span>
      <input data-control="volume" type="range" min="50" max="${MAX_VOLUME}" value="100" disabled>
    </label>
    <label class="pab-control">
      <span>Bas <output data-value="bass">0 dB</output></span>
      <input data-control="bass" type="range" min="-${MAX_EQ}" max="${MAX_EQ}" value="0" disabled>
    </label>
    <label class="pab-control">
      <span>Tiz <output data-value="treble">0 dB</output></span>
      <input data-control="treble" type="range" min="-${MAX_EQ}" max="${MAX_EQ}" value="0" disabled>
    </label>
    <p class="pab-status" role="status">Başlatmak için düğmeye basın.</p>
    <p class="pab-credit">berk0_07 tarafından yapılmıştır.</p>
  `;

  const style = document.createElement("style");
  style.textContent = `
    #page-audio-booster-panel {
      position: fixed; z-index: 2147483647; top: 16px; right: 16px; width: 300px; height: 560px;
      min-width: 260px; min-height: 300px; max-width: 90vw; max-height: 95vh;
      overflow: auto; resize: both; box-sizing: border-box; padding: 14px;
      color: #f5f5f5; background: #202124;
      border: 1px solid #5f6368; border-radius: 12px; box-shadow: 0 4px 18px #0008;
      font: 14px/1.4 Arial, sans-serif;
    }
    #page-audio-booster-panel * { box-sizing: border-box; }
    #page-audio-booster-panel.pab-collapsed {
      width: 280px !important; height: auto !important; min-width: 0; min-height: 0;
      overflow: hidden; resize: none;
    }
    #page-audio-booster-panel.pab-collapsed header { margin-bottom: 8px; }
    #page-audio-booster-panel.pab-collapsed .pab-viz,
    #page-audio-booster-panel.pab-collapsed .pab-toggle,
    #page-audio-booster-panel.pab-collapsed .pab-control,
    #page-audio-booster-panel.pab-collapsed .pab-status,
    #page-audio-booster-panel.pab-collapsed .pab-brand,
    #page-audio-booster-panel.pab-collapsed .pab-credit { display: none; }
    #page-audio-booster-panel .pab-brand { margin-bottom: 6px; color: #ff9800; font-weight: bold; }
    #page-audio-booster-panel header {
      display: flex; align-items: center; justify-content: space-between;
      cursor: move; touch-action: none; user-select: none; margin-bottom: 10px;
    }
    #page-audio-booster-panel button { cursor: pointer; color: inherit; background: #3c4043; border: 0; border-radius: 6px; padding: 7px 10px; }
    #page-audio-booster-panel header button { padding: 2px 9px; font-size: 20px; }
    #page-audio-booster-panel .pab-now { display: flex; gap: 10px; align-items: center; padding: 10px; background: #2b2d31; border-radius: 10px; }
    #page-audio-booster-panel .pab-art { width: 48px; height: 48px; border-radius: 8px; object-fit: cover; flex: none; }
    #page-audio-booster-panel .pab-art[hidden] { display: none; }
    #page-audio-booster-panel .pab-meta { min-width: 0; }
    #page-audio-booster-panel .pab-label { font-size: 11px; color: #ff9800; text-transform: uppercase; letter-spacing: .05em; }
    #page-audio-booster-panel .pab-title { font-weight: bold; font-size: 15px; word-break: break-word; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    #page-audio-booster-panel .pab-artist { font-size: 12px; color: #bdc1c6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    #page-audio-booster-panel .pab-progress { height: 5px; margin: 10px 0 4px; background: #3c4043; border-radius: 3px; overflow: hidden; }
    #page-audio-booster-panel .pab-bar { height: 100%; width: 0; background: #8ab4f8; }
    #page-audio-booster-panel .pab-times { display: flex; justify-content: space-between; font-size: 11px; color: #bdc1c6; }
    #page-audio-booster-panel .pab-viz { display: block; width: 100%; height: 46px; margin: 8px 0; }
    #page-audio-booster-panel .pab-toggle { width: 100%; margin: 4px 0 12px; background: #8ab4f8; color: #202124; font-weight: bold; }
    #page-audio-booster-panel .pab-control { display: block; margin: 10px 0; }
    #page-audio-booster-panel .pab-control span { display: flex; justify-content: space-between; }
    #page-audio-booster-panel input { width: 100%; accent-color: #8ab4f8; }
    #page-audio-booster-panel .pab-credit { margin: 8px 0 0; color: #bdc1c6; font-size: 12px; }
    #page-audio-booster-panel .pab-status { min-height: 20px; margin: 10px 0; }
    #page-audio-booster-panel button:disabled, #page-audio-booster-panel input:disabled { cursor: not-allowed; opacity: .6; }
  `;
  document.head.appendChild(style);
  document.body.appendChild(panel);

  const $ = (s) => panel.querySelector(s);
  const toggleButton = $('[data-action="toggle"]');
  const status = $(".pab-status");
  const volumeControl = $('[data-control="volume"]');
  const bassControl = $('[data-control="bass"]');
  const trebleControl = $('[data-control="treble"]');
  const controls = [volumeControl, bassControl, trebleControl];
  const header = $("header");
  const artEl = $(".pab-art");
  const titleEl = $(".pab-title");
  const artistEl = $(".pab-artist");
  const barEl = $(".pab-bar");
  const curEl = $(".pab-cur");
  const durEl = $(".pab-dur");
  const canvas = $(".pab-viz");
  const g = canvas.getContext("2d");
  let dragOffsetX = 0, dragOffsetY = 0;

  header.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || event.target.closest("button")) return;
    const bounds = panel.getBoundingClientRect();
    dragOffsetX = event.clientX - bounds.left;
    dragOffsetY = event.clientY - bounds.top;
    panel.style.left = `${bounds.left}px`;
    panel.style.top = `${bounds.top}px`;
    panel.style.right = "auto";
    header.setPointerCapture(event.pointerId);
  });
  header.addEventListener("pointermove", (event) => {
    if (!header.hasPointerCapture(event.pointerId)) return;
    const maxLeft = Math.max(0, window.innerWidth - panel.offsetWidth);
    const maxTop = Math.max(0, window.innerHeight - panel.offsetHeight);
    panel.style.left = `${Math.min(maxLeft, Math.max(0, event.clientX - dragOffsetX))}px`;
    panel.style.top = `${Math.min(maxTop, Math.max(0, event.clientY - dragOffsetY))}px`;
  });
  header.addEventListener("pointerup", (event) => {
    if (header.hasPointerCapture(event.pointerId)) header.releasePointerCapture(event.pointerId);
  });

  function setStatus(message) { status.textContent = message; }

  function fmt(t) {
    if (!isFinite(t) || t < 0) return "0:00";
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  }

  // ---- Çalan müzik bilgisi ----
  function activeMedia() {
    const all = Array.from(document.querySelectorAll("audio, video"));
    return all.find((m) => !m.paused && !m.ended) || all.find((m) => m.currentTime > 0) || all[0] || null;
  }

  function updateNowPlaying() {
    const media = activeMedia();
    const meta = navigator.mediaSession && navigator.mediaSession.metadata;
    let title = "", artist = "", art = "";

    if (meta) {
      title = meta.title || "";
      artist = meta.artist || "";
      if (meta.artwork && meta.artwork.length) art = meta.artwork[meta.artwork.length - 1].src;
    }
    if (!title && media) {
      title = media.title || media.getAttribute("aria-label") || "";
    }
    if (!title) title = document.title || "";

    titleEl.textContent = title || "—";
    artistEl.textContent = artist;
    if (art) {
      if (artEl.getAttribute("src") !== art) artEl.src = art;
      artEl.hidden = false;
    } else {
      artEl.hidden = true;
    }

    if (media) {
      const dur = media.duration;
      const cur = media.currentTime;
      curEl.textContent = fmt(cur);
      durEl.textContent = isFinite(dur) ? fmt(dur) : "canlı";
      barEl.style.width = isFinite(dur) && dur > 0 ? `${Math.min(100, (cur / dur) * 100)}%` : "0%";
    }
  }
  setInterval(updateNowPlaying, 400);
  updateNowPlaying();

  // ---- Görselleştirici ----
  function drawViz() {
    requestAnimationFrame(drawViz);
    if (panel.classList.contains("pab-collapsed")) return;
    const w = canvas.width, h = canvas.height;
    g.clearRect(0, 0, w, h);
    if (!outputAnalyser || !enabled) return;
    const data = new Uint8Array(outputAnalyser.frequencyBinCount);
    outputAnalyser.getByteFrequencyData(data);
    const bars = 32;
    const step = Math.floor(data.length * 0.6 / bars);
    const bw = w / bars;
    g.fillStyle = "#8ab4f8";
    for (let i = 0; i < bars; i++) {
      const v = data[i * step] / 255;
      const bh = Math.max(2, v * h);
      g.fillRect(i * bw + 1, h - bh, bw - 2, bh);
    }
  }
  requestAnimationFrame(drawViz);

  // ---- Ses motoru ----
  function updateFilters() {
    if (!audioContext) return;
    lowFilter.gain.setTargetAtTime(Number(bassControl.value), audioContext.currentTime, 0.02);
    highFilter.gain.setTargetAtTime(Number(trebleControl.value), audioContext.currentTime, 0.02);
    volumeGain.gain.setTargetAtTime(Number(volumeControl.value) / 100, audioContext.currentTime, 0.02);
  }

  function routeRecord(record) {
    record.source.disconnect();
    if (enabled) record.source.connect(lowFilter);
    else record.source.connect(audioContext.destination);
  }

  function attachMedia(element) {
    if (!audioContext || mediaByElement.has(element)) return false;
    try {
      const source = audioContext.createMediaElementSource(element);
      const record = { element, source };
      mediaByElement.set(element, record);
      mediaRecords.add(record);
      routeRecord(record);
      return true;
    } catch (error) {
      console.warn("[Sekme Ses Ayarı] Medya öğesi bağlanamadı:", element, error);
      return false;
    }
  }

  function scanMedia() {
    let found = 0, failed = 0;
    document.querySelectorAll("audio, video").forEach((element) => {
      if (mediaByElement.has(element)) return;
      found += 1;
      if (!attachMedia(element)) failed += 1;
    });
    return { found, failed, total: mediaRecords.size };
  }

  async function start() {
    if (busy) return;
    busy = true;
    toggleButton.disabled = true;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error("Bu tarayıcı Web Audio API'yi desteklemiyor.");

      if (!audioContext) {
        audioContext = new AudioContextClass();
        lowFilter = audioContext.createBiquadFilter();
        lowFilter.type = "lowshelf";
        lowFilter.frequency.value = 120;
        highFilter = audioContext.createBiquadFilter();
        highFilter.type = "highshelf";
        highFilter.frequency.value = 4000;
        volumeGain = audioContext.createGain();
        loudnessCompressor = audioContext.createDynamicsCompressor();
        loudnessCompressor.threshold.value = -18;
        loudnessCompressor.knee.value = 18;
        loudnessCompressor.ratio.value = 3;
        loudnessCompressor.attack.value = 0.01;
        loudnessCompressor.release.value = 0.2;
        limiter = audioContext.createDynamicsCompressor();
        limiter.threshold.value = -1;
        limiter.knee.value = 0;
        limiter.ratio.value = 20;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.15;
        outputAnalyser = audioContext.createAnalyser();
        outputAnalyser.fftSize = 1024;
        lowFilter.connect(highFilter);
        highFilter.connect(loudnessCompressor);
        loudnessCompressor.connect(volumeGain);
        volumeGain.connect(limiter);
        limiter.connect(outputAnalyser);
        outputAnalyser.connect(audioContext.destination);
      }

      enabled = true;
      updateFilters();
      const result = scanMedia();
      mediaRecords.forEach(routeRecord);
      await audioContext.resume();
      controls.forEach((control) => { control.disabled = false; });
      toggleButton.textContent = "Ses kontrolünü kapat";
      startMonitoring();

      if (result.found === 0 && result.total === 0) setStatus("Bu sayfada HTML ses/video öğesi bulunamadı.");
      else if (result.failed > 0) setStatus(`${result.failed} medya öğesi bağlanamadı. Ayrıntılar konsolda.`);
      else setStatus(`${result.total} medya öğesi kontrol ediliyor.`);

      if (!observer) {
        observer = new MutationObserver((mutations) => {
          if (!enabled) return;
          let added = 0;
          for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
              if (node.nodeType !== Node.ELEMENT_NODE) continue;
              if (node.matches("audio, video") && attachMedia(node)) added += 1;
              node.querySelectorAll("audio, video").forEach((element) => {
                if (attachMedia(element)) added += 1;
              });
            }
          }
          if (added) setStatus(`${mediaRecords.size} medya öğesi kontrol ediliyor.`);
        });
        observer.observe(document.documentElement, { childList: true, subtree: true });
      }
    } catch (error) {
      enabled = false;
      window.clearInterval(monitorInterval);
      if (audioContext) mediaRecords.forEach(routeRecord);
      controls.forEach((control) => { control.disabled = true; });
      setStatus(error.message || "Ses kontrolü başlatılamadı.");
      console.error("[Sekme Ses Ayarı]", error);
    } finally {
      busy = false;
      toggleButton.disabled = false;
    }
  }

  function startMonitoring() {
    window.clearInterval(monitorInterval);
    const samples = new Uint8Array(outputAnalyser.fftSize);
    let silentTicks = 0;
    monitorInterval = window.setInterval(() => {
      if (!enabled) return;
      outputAnalyser.getByteTimeDomainData(samples);
      let sum = 0;
      for (const sample of samples) {
        const amplitude = (sample - 128) / 128;
        sum += amplitude * amplitude;
      }
      const rms = Math.sqrt(sum / samples.length);
      if (rms > 0.004) {
        silentTicks = 0;
        setStatus("Ses algılanıyor; bas, tiz ve seviye ayarlarını deneyin.");
      } else {
        silentTicks += 1;
        if (silentTicks >= 6) setStatus("Ses algılanmıyor. Oynatmayı/sessiz ayarını ve kaynak CORS kısıtlarını kontrol edin.");
      }
    }, 500);
  }

  function stop() {
    enabled = false;
    window.clearInterval(monitorInterval);
    mediaRecords.forEach(routeRecord);
    controls.forEach((control) => { control.disabled = true; });
    toggleButton.textContent = "Ses kontrolünü başlat";
    setStatus("Ses kontrolü kapalı; sekmenin normal ses yolu kullanılıyor.");
  }

  toggleButton.addEventListener("click", () => {
    if (enabled) stop();
    else void start();
  });

  volumeControl.addEventListener("input", () => {
    $('[data-value="volume"]').textContent = `${volumeControl.value}%`;
    updateFilters();
  });
  bassControl.addEventListener("input", () => {
    $('[data-value="bass"]').textContent = `${bassControl.value} dB`;
    updateFilters();
  });
  trebleControl.addEventListener("input", () => {
    $('[data-value="treble"]').textContent = `${trebleControl.value} dB`;
    updateFilters();
  });

  const minimizeButton = $('[data-action="minimize"]');
  minimizeButton.addEventListener("click", () => {
    const collapsed = panel.classList.toggle("pab-collapsed");
    minimizeButton.textContent = collapsed ? "+" : "−";
    minimizeButton.setAttribute("aria-label", collapsed ? "Paneli büyüt" : "Paneli küçült");
  });

  window.__pageAudioBooster = {
    version: VERSION,
    open() { panel.hidden = false; },
  };
})();