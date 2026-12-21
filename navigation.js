JavaScript

(() => {
  "use strict";

  const $ = id => document.getElementById(id);

  const categories = [
    { name: "Brasil", icon: "🇧🇷", terms: ["brasil", "nacional"] },
    { name: "Mundo", icon: "🌎", terms: ["mundo", "internacional"] },
    { name: "Política", icon: "🏛️", terms: ["política", "politica"] },
    { name: "Economia", icon: "💰", terms: ["economia", "negócios"] },
    { name: "Esportes", icon: "⚽", terms: ["esportes", "esporte", "futebol"] },
    { name: "Tecnologia", icon: "💻", terms: ["tecnologia", "ciência"] },
    { name: "Saúde", icon: "🩺", terms: ["saúde", "saude"] },
    { name: "Entretenimento", icon: "🎬", terms: ["entretenimento", "cultura"] },
    { name: "Cidades", icon: "📍", terms: ["cidades", "polícia", "trânsito", "local"] }
  ];

  let selected = "";
  let audioContext = null;
  let masterGain = null;
  let musicOn = false;
  let updateQueued = false;

  const main = $("feed")?.closest("main") || document.querySelector("main");
  const feed = $("feed");

  if (!main || !feed || document.body.dataset.gtNavigation === "ready") return;
  document.body.dataset.gtNavigation = "ready";

  const style = document.createElement("style");

  style.textContent = `
    body.gt-modern .controls,
    body.gt-modern .section-head:not(.gt-own-heading),
    body.gt-modern main > .notice,
    body.gt-modern #notice,
    body.gt-modern #feed {
      display: none !important;
    }

    body.gt-modern main { padding-top: 20px; }

    .gt-category-panel { margin: 22px 0 28px; }

    .gt-own-heading { margin-bottom: 16px; }

    .gt-category-grid {
      display: grid;
      grid-template-columns: repeat(3,minmax(0,1fr));
      gap: 12px;
    }

    .gt-category {
      border: 1px solid var(--line);
      border-radius: 16px;
      padding: 17px 8px;
      background: var(--surface);
      color: var(--ink);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 105px;
      transition: .2s;
    }

    .gt-category:hover,
    .gt-category.active {
      border-color: var(--accent);
      background: var(--surface2);
      transform: translateY(-2px);
    }

    .gt-category-icon { font-size: 29px; }
    .gt-category-name { font-size: 12px; font-weight: 800; }

    .gt-view-head {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 22px 0 15px;
    }

    .gt-back {
      border: 1px solid var(--line);
      border-radius: 50px;
      padding: 10px 15px;
      background: var(--surface);
      color: var(--ink);
      cursor: pointer;
      font-weight: 700;
    }

    .gt-headline-list { display: grid; gap: 9px; }

    .gt-headline {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      text-align: left;
      padding: 15px;
      border-radius: 13px;
      background: var(--surface);
      color: var(--ink);
      border: 1px solid var(--line);
      cursor: pointer;
      font-weight: 700;
    }

    .gt-headline:hover { border-color: var(--accent); }

    .gt-headline small {
      display: block;
      color: var(--muted);
      font-size: 11px;
      font-weight: 400;
      margin-top: 5px;
    }

    .gt-headline-arrow {
      margin-left: auto;
      color: var(--accent);
      font-size: 22px;
    }

    .gt-empty {
      padding: 22px;
      border: 1px solid var(--line);
      border-radius: 14px;
      background: var(--surface);
      color: var(--muted);
      line-height: 1.6;
    }

    .gt-detail {
      position: fixed;
      inset: 0;
      z-index: 100;
      background: var(--bg);
      overflow-y: auto;
      padding: 22px 16px 75px;
    }

    .gt-detail-inner {
      max-width: 850px;
      margin: auto;
    }

    .gt-detail h1 {
      font: 800 clamp(27px,5vw,42px)/1.2 Manrope,sans-serif;
      margin: 22px 0 12px;
      color: var(--ink);
    }

    .gt-detail .article-media-frame {
      width: 100%;
      aspect-ratio: 16/9;
      overflow: hidden;
      border-radius: 14px;
      margin: 20px 0;
    }

    .gt-detail .article-media,
    .gt-detail .article-video {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border: 0;
    }

    .gt-detail-text {
      font-size: 17px;
      line-height: 1.8;
      color: var(--muted);
    }

    .gt-detail-source {
      margin-top: 25px;
      padding: 15px;
      background: var(--surface);
      border-radius: 14px;
    }

    .gt-music {
      position: fixed;
      right: 14px;
      bottom: 15px;
      z-index: 110;
      display: flex;
      align-items: center;
      gap: 9px;
      background: var(--surface);
      border: 1px solid var(--line);
      box-shadow: 0 8px 28px #0007;
      border-radius: 50px;
      padding: 8px 12px;
      color: var(--ink);
    }

    .gt-music button {
      border: 0;
      background: var(--accent);
      color: #171513;
      width: 35px;
      height: 35px;
      border-radius: 50%;
      font-weight: 900;
      cursor: pointer;
    }

    .gt-music input {
      width: 75px;
      accent-color: var(--accent);
    }

    .gt-music-label { font-size: 11px; font-weight: 700; }

    body.gt-modern .source-panel { margin-top: 25px; }

    @media(max-width:500px) {
      .gt-category-grid { gap: 8px; }
      .gt-category { min-height: 91px; padding: 12px 5px; }
      .gt-category-icon { font-size: 25px; }
      .gt-category-name { font-size: 11px; }
      .gt-music { right: 10px; bottom: 10px; }
    }
  `;

  document.head.appendChild(style);
  document.body.classList.add("gt-modern");

  const hero = document.querySelector(".hero");

  const panel = document.createElement("section");
  panel.className = "gt-category-panel";

  panel.innerHTML = `
    <div class="section-head gt-own-heading">
      <div>
        <span class="eyebrow">EXPLORE O GIRO TOTAL</span>
        <h2>Escolha uma editoria</h2>
      </div>
    </div>

    <div class="gt-category-grid">
      ${categories.map(c => `
        <button class="gt-category" type="button"
          data-category="${c.name}">
          <span class="gt-category-icon">${c.icon}</span>
          <span class="gt-category-name">${c.name}</span>
        </button>
      `).join("")}
    </div>
  `;

  const view = document.createElement("section");
  view.id = "gt-category-view";
  view.hidden = true;

  const detail = document.createElement("section");
  detail.className = "gt-detail";
  detail.hidden = true;

  const music = document.createElement("div");
  music.className = "gt-music";

  music.innerHTML = `
    <button id="gt-music-toggle" type="button"
      aria-label="Ligar trilha sonora">▶</button>
    <span class="gt-music-label">Trilha sonora</span>
    <input id="gt-volume" type="range" min="0" max="1"
      step=".05" value=".12" aria-label="Volume da trilha">
  `;

  if (hero) hero.insertAdjacentElement("afterend", panel);
  else main.prepend(panel);

  panel.insertAdjacentElement("afterend", view);
  view.insertAdjacentElement("afterend", detail);
  document.body.appendChild(music);

  function escapeHTML(value) {
    return String(value || "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char]));
  }

  function currentArticles() {
    return [...feed.querySelectorAll(".article")];
  }

  function getTag(article) {
    return (article.querySelector(".tag")?.textContent || "")
      .trim().toLowerCase();
  }

  function getRegion(article) {
    const meta = article.querySelector(".meta");
    return (meta?.textContent || "").toLowerCase();
  }

  function matches(article, category) {
    const tag = getTag(article);
    const region = getRegion(article);

    if (category === "Brasil") {
      return /brasil|nacional|brasileir/.test(region) ||
        /brasil|nacional/.test(tag);
    }

    if (category === "Mundo") {
      return /mundo|internacional|exterior|global/.test(region) ||
        /mundo|internacional/.test(tag);
    }

    const item = categories.find(c => c.name === category);
    if (!item) return false;

    return item.terms.some(term => tag.includes(term)) ||
      tag.includes(category.toLowerCase());
  }

  function updateActiveCategory() {
    panel.querySelectorAll(".gt-category").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.category === selected
      );
    });
  }

  function showHome() {
    selected = "";
    detail.hidden = true;
    view.hidden = true;
    panel.hidden = false;
    updateActiveCategory();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openCategory(category) {
    selected = category;
    panel.hidden = true;
    detail.hidden = true;
    view.hidden = false;

    const list = currentArticles().filter(article =>
      matches(article, category)
    );

    view.innerHTML = `
      <div class="gt-view-head">
        <button class="gt-back" id="gt-back" type="button">
          ← Editorias
        </button>
        <div>
          <span class="eyebrow">GIRO TOTAL</span>
          <h2 style="margin:3px 0">${escapeHTML(category)}</h2>
        </div>
      </div>

      <div class="gt-headline-list">
        ${list.length ? list.map((article, index) => `
          <button class="gt-headline" type="button"
            data-open="${index}">
            <span>
              ${escapeHTML(article.querySelector("h3")?.textContent || "Manchete")}
              <small>${escapeHTML(article.querySelector(".meta")?.textContent || "Notícia")}</small>
            </span>
            <span class="gt-headline-arrow">›</span>
          </button>
        `).join("") : `
          <div class="gt-empty">
            Nenhuma manchete disponível nesta editoria agora.
            Atualize as notícias ou escolha outra editoria.
          </div>
        `}
      </div>
    `;

    view.querySelector("#gt-back").addEventListener("click", showHome);

    view.querySelectorAll("[data-open]").forEach(button => {
      button.addEventListener("click", () => {
        const article = list[Number(button.dataset.open)];
        openDetail(article);
      });
    });

    updateActiveCategory();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openDetail(article) {
    if (!article) return;

    const title = article.querySelector("h3")?.textContent || "";
    const description = article.querySelector("p")?.textContent || "";
    const media = article.querySelector(".article-media-frame")?.outerHTML || "";
    const source = article.querySelector(".article-bottom")?.innerHTML || "";
    const articleLink = article.querySelector(".article-bottom a[href]")?.href || "";

    detail.innerHTML = `
      <div class="gt-detail-inner">
        <button class="gt-back" id="gt-detail-back" type="button">
          ← Voltar às manchetes
        </button>

        ${media}

        <span class="eyebrow">${escapeHTML(selected)}</span>
        <h1>${escapeHTML(title)}</h1>
        <p class="gt-detail-text">${escapeHTML(description)}</p>

        <div class="gt-detail-source">
          ${source}
        </div>

        ${articleLink ? `
          <p style="margin-top:22px">
            <a href="${escapeHTML(articleLink)}"
              target="_blank" rel="noopener noreferrer"
              class="gt-back">
              Abrir reportagem original ↗
            </a>
          </p>
        ` : ""}

        <p class="geo-note">
          A reportagem completa é disponibilizada pelo veículo jornalístico original.
        </p>
      </div>
    `;

    detail.hidden = false;
    view.hidden = true;

    detail.querySelector("#gt-detail-back").addEventListener("click", () => {
      detail.hidden = true;
      view.hidden = false;
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  panel.querySelectorAll("[data-category]").forEach(button => {
    button.addEventListener("click", () => {
      openCategory(button.dataset.category);
    });
  });

  /* Música ambiente gerada localmente pelo navegador. */

  async function startMusic() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioContext) {
      audioContext = new AudioCtx();
      masterGain = audioContext.createGain();
      masterGain.gain.value = Number($("gt-volume").value);
      masterGain.connect(audioContext.destination);

      const notes = [110, 164.81, 220, 261.63];

      notes.forEach((frequency, index) => {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        oscillator.type = index === 0 ? "sine" : "triangle";
        oscillator.frequency.value = frequency;
        gain.gain.value = index === 0 ? 0.12 : 0.035;

        oscillator.connect(gain);
        gain.connect(masterGain);
        oscillator.start();
      });
    }

    try {
      await audioContext.resume();
      musicOn = true;
      $("gt-music-toggle").textContent = "Ⅱ";
      $("gt-music-toggle").setAttribute("aria-label", "Pausar trilha sonora");
    } catch (error) {
      musicOn = false;
    }
  }

  function stopMusic() {
    if (audioContext) audioContext.suspend();
    musicOn = false;
    $("gt-music-toggle").textContent = "▶";
    $("gt-music-toggle").setAttribute("aria-label", "Ligar trilha sonora");
  }

  $("gt-music-toggle").addEventListener("click", () => {
    if (musicOn) stopMusic();
    else startMusic();
  });

  $("gt-volume").addEventListener("input", event => {
    if (masterGain) {
      masterGain.gain.value = Number(event.target.value);
    }
  });

  /* Atualiza a lista quando o aplicativo recebe novas notícias. */

  const observer = new MutationObserver(() => {
    if (!selected || view.hidden || updateQueued) return;

    updateQueued = true;

    queueMicrotask(() => {
      updateQueued = false;
      if (selected && !view.hidden) openCategory(selected);
    });
  });

  observer.observe(feed, {
    childList: true,
    subtree: true
  });

  const refreshButton = $("refresh");

  if (refreshButton) {
    refreshButton.addEventListener("click", () => {
      if (selected) showHome();
    });
  }
})();
