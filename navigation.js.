
(() => {
  "use strict";

  const categories = [
    { name: "Brasil", icon: "🇧🇷", terms: ["brasil", "nacional"] },
    { name: "Mundo", icon: "🌎", terms: ["mundo", "internacional"] },
    { name: "Política", icon: "🏛️", terms: ["política", "politica"] },
    { name: "Economia", icon: "💰", terms: ["economia", "negócios"] },
    { name: "Esportes", icon: "⚽", terms: ["esportes", "futebol"] },
    { name: "Tecnologia", icon: "💻", terms: ["tecnologia", "ciência"] },
    { name: "Saúde", icon: "🩺", terms: ["saúde", "saude"] },
    { name: "Entretenimento", icon: "🎬", terms: ["entretenimento", "cultura"] },
    { name: "Cidades", icon: "📍", terms: ["cidades", "polícia", "trânsito"] }
  ];

  let selected = "";
  let audioContext = null;
  let masterGain = null;
  let musicOn = false;
  let oscillators = [];

  const style = document.createElement("style");
  style.textContent = `
    body.gt-modern main {padding-top:20px}
    .gt-category-panel {margin:22px 0 28px}
    .gt-category-grid {
      display:grid;
      grid-template-columns:repeat(3,minmax(0,1fr));
      gap:12px;
    }
    .gt-category {
      border:1px solid var(--line);
      border-radius:16px;
      padding:17px 8px;
      background:var(--surface);
      color:var(--ink);
      cursor:pointer;
      display:flex;
      flex-direction:column;
      align-items:center;
      gap:8px;
      min-height:105px;
      transition:.2s;
    }
    .gt-category:hover,.gt-category.active {
      border-color:var(--accent);
      background:var(--surface2);
      transform:translateY(-2px);
    }
    .gt-category-icon {font-size:29px}
    .gt-category-name {font-size:12px;font-weight:800}
    .gt-view-head {
      display:flex;align-items:center;gap:12px;
      margin:22px 0 15px;
    }
    .gt-back {
      border:1px solid var(--line);
      border-radius:50px;padding:10px 15px;
      background:var(--surface);color:var(--ink);
      cursor:pointer;font-weight:700;
    }
    .gt-headline-list {display:grid;gap:9px}
    .gt-headline {
      display:flex;align-items:center;gap:12px;
      width:100%;text-align:left;
      padding:15px;border-radius:13px;
      background:var(--surface);
      color:var(--ink);border:1px solid var(--line);
      cursor:pointer;font-weight:700;
    }
    .gt-headline:hover {border-color:var(--accent)}
    .gt-headline small {
      display:block;color:var(--muted);
      font-size:11px;font-weight:400;margin-top:5px;
    }
    .gt-headline-arrow {margin-left:auto;color:var(--accent2)}
    .gt-detail {
      position:fixed;inset:0;z-index:100;
      background:var(--bg);overflow:auto;
      padding:22px max(16px,calc((100vw - 850px)/2)) 55px;
    }
    .gt-detail-inner {max-width:850px;margin:auto}
    .gt-detail h1 {
      font:800 clamp(27px,5vw,42px)/1.2 Manrope,sans-serif;
      margin:22px 0 12px;
    }
    .gt-detail .article-media-frame {margin:20px 0}
    .gt-detail .article-media {width:100%;max-height:none}
    .gt-detail-text {font-size:17px;line-height:1.8;color:var(--soft)}
    .gt-music {
      position:fixed;right:14px;bottom:15px;z-index:90;
      display:flex;align-items:center;gap:9px;
      background:var(--surface);border:1px solid var(--line);
      box-shadow:0 8px 28px #0007;border-radius:50px;
      padding:8px 12px;color:var(--ink);
    }
    .gt-music button {
      border:0;background:var(--accent);color:#171513;
      width:35px;height:35px;border-radius:50%;
      font-weight:900;cursor:pointer;
    }
    .gt-music input {width:75px;accent-color:var(--accent)}
    .gt-music-label {font-size:11px;font-weight:700}
    body.gt-modern .controls {display:none}
    body.gt-modern .feed {display:none}
    body.gt-modern .source-panel {margin-top:25px}
    @media(max-width:500px) {
      .gt-category-grid {gap:8px}
      .gt-category {min-height:91px;padding:12px 5px}
      .gt-category-icon {font-size:25px}
      .gt-category-name {font-size:11px}
      .gt-music {right:10px;bottom:10px}
    }
  `;
  document.head.appendChild(style);

  const main = document.querySelector("main");
  const feed = document.getElementById("feed");
  if (!main || !feed) return;

  document.body.classList.add("gt-modern");

  const hero = document.querySelector(".hero");
  const controls = document.querySelector(".controls");
  const sectionHead = document.querySelector(".section-head");
  const notice = document.getElementById("notice");

  const panel = document.createElement("section");
  panel.className = "gt-category-panel";
  panel.innerHTML = `
    <div class="section-head">
      <div>
        <span class="eyebrow">EXPLORE O GIRO TOTAL</span>
        <h2>Escolha uma editoria</h2>
      </div>
    </div>
    <div class="gt-category-grid">
      ${categories.map(c => `
        <button class="gt-category" data-category="${c.name}">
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
    <button id="gt-music-toggle" aria-label="Ligar trilha sonora">▶</button>
    <span class="gt-music-label">Trilha sonora</span>
    <input id="gt-volume" type="range" min="0" max="1"
      step=".05" value=".18" aria-label="Volume da trilha">
  `;

  if (hero) hero.insertAdjacentElement("afterend", panel);
  else main.prepend(panel);

  panel.insertAdjacentElement("afterend", view);
  view.insertAdjacentElement("afterend", detail);
  document.body.appendChild(music);

  function currentArticles() {
    return [...feed.querySelectorAll(".article")];
  }

  function getCategory(article) {
    return article.querySelector(".tag")?.textContent.trim() || "Geral";
  }

  function matches(article, category) {
    if (category === "Brasil" || category === "Mundo") {
      const region = article.textContent.toLowerCase();
      return category === "Brasil"
        ? /brasil|nacional|rio de janeiro|são paulo/.test(region)
        : /mundo|internacional|estados unidos|europa|china/.test(region);
    }

    const tag = getCategory(article).toLowerCase();
    const item = categories.find(c => c.name === category);
    return tag.includes(category.toLowerCase()) ||
      item?.terms.some(t => tag.includes(t)) ||
      (category === "Cidades" &&
        /cidade|local|polícia|trânsito/.test(tag));
  }

  function openCategory(category) {
    selected = category;
    panel.hidden = true;
    view.hidden = false;
    detail.hidden = true;

    const list = currentArticles().filter(a => matches(a, category));

    view.innerHTML = `
      <div class="gt-view-head">
        <button class="gt-back" id="gt-back">← Editorias</button>
        <div>
          <span class="eyebrow">GIRO TOTAL</span>
          <h2 style="margin:3px 0">${category}</h2>
        </div>
      </div>
      <div class="gt-headline-list">
        ${list.length ? list.map((a, i) => `
          <button class="gt-headline" data-open="${i}">
            <span>
              ${a.querySelector("h3")?.textContent || "Manchete"}
              <small>${a.querySelector(".meta")?.textContent || "Notícia"}</small>
            </span>
            <span class="gt-headline-arrow">›</span>
          </button>
        `).join("") : `
          <div class="empty">
            Nenhuma manchete disponível nesta editoria agora.
            Tente atualizar as notícias.
          </div>
        `}
      </div>
    `;

    view.querySelector("#gt-back").onclick = showHome;

    view.querySelectorAll("[data-open]").forEach(btn => {
      btn.onclick = () => {
        const article = list[Number(btn.dataset.open)];
        openDetail(article);
      };
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openDetail(article) {
    const title = article.querySelector("h3")?.textContent || "";
    const description = article.querySelector("p")?.textContent || "";
    const media = article.querySelector(".article-media-frame")?.outerHTML || "";
    const source = article.querySelector(".article-bottom")?.innerHTML || "";
    const actions = article.querySelector(".article-actions")?.innerHTML || "";

    detail.innerHTML = `
      <div class="gt-detail-inner">
        <button class="gt-back" id="gt-detail-back">← Voltar às manchetes</button>
        ${media}
        <span class="eyebrow">${selected}</span>
        <h1>${escapeText(title)}</h1>
        <p class="gt-detail-text">${escapeText(description)}</p>
        <div style="margin-top:25px">${source}</div>
        <div class="article-actions">${actions}</div>
        <p class="geo-note">
          A matéria completa é disponibilizada pelo veículo jornalístico original.
        </p>
      </div>
    `;

    detail.hidden = false;
    detail.querySelector("#gt-detail-back").onclick = () => {
      detail.hidden = true;
      view.hidden = false;
    };

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function escapeText(value) {
    return String(value).replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;",
      '"': "&quot;", "'": "&#39;"
    }[ch]));
  }

  function showHome() {
    selected = "";
    detail.hidden = true;
    view.hidden = true;
    panel.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  panel.querySelectorAll("[data-category]").forEach(btn => {
    btn.onclick = () => openCategory(btn.dataset.category);
  });

  /* Trilha instrumental ambiente criada localmente.
     O navegador exige toque do usuário para iniciar o áudio. */
  function startMusic() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioContext) {
      audioContext = new AudioCtx();
      masterGain = audioContext.createGain();
      masterGain.gain.value = Number(
        document.getElementById("gt-volume").value
      );
      masterGain.connect(audioContext.destination);

      const notes = [110, 164.81, 220, 261.63];

      notes.forEach((frequency, index) => {
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();

        osc.type = index === 0 ? "sine" : "triangle";
        osc.frequency.value = frequency;
        gain.gain.value = index === 0 ? .12 : .035;

        osc.connect(gain);
        gain.connect(masterGain);
        osc.start();

        oscillators.push(osc);
      });
    }

    audioContext.resume();
    musicOn = true;
    document.getElementById("gt-music-toggle").textContent = "Ⅱ";
  }

  function stopMusic() {
    if (audioContext) audioContext.suspend();
    musicOn = false;
    document.getElementById("gt-music-toggle").textContent = "▶";
  }

  document.getElementById("gt-music-toggle").onclick = () => {
    if (musicOn) stopMusic();
    else startMusic();
  };

  document.getElementById("gt-volume").oninput = e => {
    if (masterGain) {
      masterGain.gain.value = Number(e.target.value);
    }
  };

  /* Atualiza o conteúdo das editorias quando chegam novas notícias */
  const observer = new MutationObserver(() => {
    if (selected && !view.hidden) openCategory(selected);
  });
  observer.observe(feed, { childList: true, subtree: true });

  const refreshButton = document.getElementById("refresh");
  if (refreshButton) {
    refreshButton.addEventListener("click", () => {
      if (selected) showHome();
    });
  }
})();
