
const $ = id => document.getElementById(id);

const STORAGE_KEY = "giro-total-cache-v2";
const SAVED_KEY = "giro-total-saved-v1";

let articles = [];
let countryRecords = [];
let saved = new Set();
let searchDebounce;
let refreshController;

const fmt = value => {
  if (!value) return "Data não informada";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "Data não informada"
    : d.toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short"
      });
};

function toast(msg) {
  const el = $("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(window.__gtToast);
  window.__gtToast = setTimeout(
    () => el.classList.remove("show"), 2600
  );
}

function escapeHtml(s = "") {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function safeUrl(value) {
  try {
    const u = new URL(value);
    return ["https:", "http:"].includes(u.protocol) ? u.href : "";
  } catch {
    return "";
  }
}

function translateUrl(text, sourceLang = "auto") {
  return "https://translate.google.com/?sl=" +
    encodeURIComponent(sourceLang) +
    "&tl=pt&text=" + encodeURIComponent(text) +
    "&op=translate";
}

/* GERA UMA ILUSTRAÇÃO DIFERENTE PARA CADA NOTÍCIA */
function makeNewsIllustration(article) {
  const title = String(article.title || "GIRO TOTAL")
    .replace(/<[^>]*>/g, "")
    .trim();

  const category = String(article.category || "NOTÍCIAS")
    .toUpperCase();

  const seedText = title + category;
  let seed = 0;

  for (let i = 0; i < seedText.length; i++) {
    seed = (seed * 31 + seedText.charCodeAt(i)) >>> 0;
  }

  const hue = seed % 360;
  const hue2 = (hue + 65 + seed % 90) % 360;

  const words = title.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";

  words.forEach(word => {
    if ((line + " " + word).trim().length > 27) {
      if (line) lines.push(line);
      line = word;
    } else {
      line = (line + " " + word).trim();
    }
  });

  if (line) lines.push(line);

  const displayLines = lines.slice(0, 3);
  const textSvg = displayLines.map((word, i) =>
    `<text x="55" y="${265 + i * 43}"
      font-size="27" font-weight="800"
      fill="#ffffff">${escapeHtml(word)}</text>`
  ).join("");

  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg"
       width="900" height="506" viewBox="0 0 900 506">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="hsl(${hue},65%,18%)"/>
        <stop offset="100%" stop-color="hsl(${hue2},75%,35%)"/>
      </linearGradient>
      <radialGradient id="light">
        <stop offset="0%" stop-color="#ffffff" stop-opacity=".28"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
    </defs>

    <rect width="900" height="506" fill="url(#bg)"/>
    <circle cx="${180 + seed % 500}" cy="120" r="260"
      fill="url(#light)"/>
    <path d="M0 390 L300 180 L510 390 L710 130 L900 310 L900 506 L0 506Z"
      fill="#000000" opacity=".20"/>
    <path d="M0 450 L260 300 L470 430 L690 260 L900 410"
      fill="none" stroke="#ffffff" stroke-opacity=".17"
      stroke-width="3"/>
    <circle cx="745" cy="115" r="65"
      fill="#ffffff" opacity=".08"/>
    <circle cx="745" cy="115" r="42"
      fill="none" stroke="#ffffff" stroke-opacity=".25"
      stroke-width="2"/>

    <text x="55" y="75" fill="#ffffff"
      font-size="24" font-weight="900"
      letter-spacing="5">GIRO TOTAL</text>

    <rect x="55" y="105" width="190" height="35"
      rx="17" fill="#ffffff" opacity=".18"/>

    <text x="72" y="129" fill="#ffffff"
      font-size="15" font-weight="700"
      letter-spacing="2">${escapeHtml(category.slice(0, 22))}</text>

    ${textSvg}

    <rect x="55" y="430" width="790" height="2"
      fill="#ffffff" opacity=".35"/>

    <text x="55" y="465" fill="#ffffff"
      font-size="16" opacity=".8"
      letter-spacing="4">A NOTÍCIA NÃO PARA</text>
  </svg>`;

  return "data:image/svg+xml;charset=UTF-8," +
    encodeURIComponent(svg);
}

/* IDENTIFICA FOTOS REPETIDAS */
function imageIdentity(url) {
  try {
    const u = new URL(url);
    u.search = "";
    u.hash = "";
    return u.hostname + u.pathname;
  } catch {
    return String(url || "").trim();
  }
}

/* IMAGEM ÚNICA OU ILUSTRAÇÃO AUTOMÁTICA */
function mediaMarkup(a, usedImages) {
  const fallback = makeNewsIllustration(a);
  const image = safeUrl(a.image);

  if (image) {
    const identity = imageIdentity(image);

    if (!usedImages.has(identity)) {
      usedImages.add(identity);

      return `
        <div class="article-media-frame">
          <img
            class="article-media"
            src="${escapeHtml(image)}"
            alt="${escapeHtml(a.title || "Notícia")}"
            loading="lazy"
            referrerpolicy="no-referrer"
            onerror="this.onerror=null;this.src='${fallback}'"
          >
        </div>`;
    }
  }

  const video = safeUrl(a.video);

  if (video && /youtube\.com\/embed\//i.test(video)) {
    return `
      <div class="article-media-frame">
        <iframe
          class="article-video"
          src="${escapeHtml(video)}"
          title="Vídeo relacionado à notícia"
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write;
          encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerpolicy="strict-origin-when-cross-origin"
          allowfullscreen>
        </iframe>
      </div>`;
  }

  return `
    <div class="article-media-frame">
      <img
        class="article-media generated-media"
        src="${fallback}"
        alt="Ilustração exclusiva: ${escapeHtml(a.title || "Notícia")}"
        loading="lazy"
      >
    </div>`;
}

/* PADRONIZA O TAMANHO DAS IMAGENS */
function installMediaStyles() {
  if ($("gt-media-styles")) return;

  const style = document.createElement("style");
  style.id = "gt-media-styles";

  style.textContent = `
    .article-media-frame {
      width: 100%;
      aspect-ratio: 16 / 9;
      overflow: hidden;
      position: relative;
      background: #151b25;
      border-radius: 12px;
      margin: 12px 0;
    }

    .article-media-frame .article-media,
    .article-media-frame .article-video {
      display: block;
      width: 100%;
      height: 100%;
      aspect-ratio: 16 / 9;
      object-fit: cover;
      border: 0;
    }

    .article-media-frame .generated-media {
      object-fit: cover;
    }
  `;

  document.head.appendChild(style);
}

/* EXIBE AS NOTÍCIAS */
function render(list) {
  articles = list;
  installMediaStyles();

  $("count").textContent = `${list.length} manchetes`;

  if (!list.length) {
    $("feed").innerHTML =
      '<div class="empty">Nenhuma manchete encontrada com esses filtros. Tente outra região ou assunto.</div>';
    return;
  }

  const usedImages = new Set();

  $("feed").innerHTML = list.map((a, i) => `
    <article class="article">

      <div class="meta">
        <span class="tag">${escapeHtml(a.category || "Geral")}</span>
        <span>${escapeHtml(a.region || "Brasil / Mundo")}</span>
      </div>

      ${mediaMarkup(a, usedImages)}

      <h3>${escapeHtml(a.title || "Sem título")}</h3>

      <p>${escapeHtml(
        (a.description || "Leia a matéria completa na fonte original.")
          .slice(0, 260)
      )}</p>

      <div class="article-bottom">
        <div>
          <div class="meta">
            ${escapeHtml(a.source || "Fonte externa")} · ${fmt(a.publishedAt)}
          </div>

          <a href="${escapeHtml(safeUrl(a.url) || "#")}"
             target="_blank"
             rel="noopener noreferrer">
            Ler na fonte original ↗
          </a>
        </div>

        <button class="save ${saved.has(a.id) ? "saved" : ""}"
                data-save="${i}"
                aria-label="Salvar notícia">
          ${saved.has(a.id) ? "★" : "☆"}
        </button>
      </div>

      <div class="article-actions">
        <button type="button" data-translate="${i}">
          Traduzir para português ↗
        </button>

        ${a.videoUrl ? `
          <a href="${escapeHtml(safeUrl(a.videoUrl))}"
             target="_blank"
             rel="noopener noreferrer">
            Assistir vídeo ↗
          </a>
        ` : ""}
      </div>

    </article>
  `).join("");

  $("feed").querySelectorAll("[data-save]").forEach(btn => {
    btn.addEventListener("click", () => {
      const a = articles[Number(btn.dataset.save)];

      if (saved.has(a.id)) {
        saved.delete(a.id);
      } else {
        saved.add(a.id);
      }

      try {
        localStorage.setItem(
          SAVED_KEY,
          JSON.stringify([...saved])
        );
      } catch {}

      render(articles);
    });
  });

  $("feed").querySelectorAll("[data-translate]").forEach(btn => {
    btn.addEventListener("click", () => {
      const a = articles[Number(btn.dataset.translate)];
      const text = [a.title, a.description]
        .filter(Boolean)
        .join("\n\n");

      window.open(
        translateUrl(text, a.language || "auto"),
        "_blank",
        "noopener,noreferrer"
      );
    });
  });
}

/* RECUPERA AS NOTÍCIAS SALVAS */
function loadCache() {
  try {
    const data = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "null"
    );

    if (data?.articles?.length) {
      render(data.articles);
      $("notice").textContent =
        "Exibindo a última atualização salva neste dispositivo.";
    }
  } catch {}
}

/* ESTADOS BRASILEIROS E CAPITAIS */
const BRAZIL_STATES = [
  ["AC","Acre","Rio Branco"],
  ["AL","Alagoas","Maceió"],
  ["AP","Amapá","Macapá"],
  ["AM","Amazonas","Manaus"],
  ["BA","Bahia","Salvador"],
  ["CE","Ceará","Fortaleza"],
  ["DF","Distrito Federal","Brasília"],
  ["ES","Espírito Santo","Vitória"],
  ["GO","Goiás","Goiânia"],
  ["MA","Maranhão","São Luís"],
  ["MT","Mato Grosso","Cuiabá"],
  ["MS","Mato Grosso do Sul","Campo Grande"],
  ["MG","Minas Gerais","Belo Horizonte"],
  ["PA","Pará","Belém"],
  ["PB","Paraíba","João Pessoa"],
  ["PR","Paraná","Curitiba"],
  ["PE","Pernambuco","Recife"],
  ["PI","Piauí","Teresina"],
  ["RJ","Rio de Janeiro","Rio de Janeiro"],
  ["RN","Rio Grande do Norte","Natal"],
  ["RS","Rio Grande do Sul","Porto Alegre"],
  ["RO","Rondônia","Porto Velho"],
  ["RR","Roraima","Boa Vista"],
  ["SC","Santa Catarina","Florianópolis"],
  ["SP","São Paulo","São Paulo"],
  ["SE","Sergipe","Aracaju"],
  ["TO","Tocantins","Palmas"]
];

function fillStates() {
  $("state").innerHTML =
    '<option value="">Todos os estados e DF</option>' +
    BRAZIL_STATES.map(s =>
      `<option value="${s[0]}">${s[1]} — ${s[2]}</option>`
    ).join("");
}

/* PAÍSES DO MUNDO */
async function fillCountries() {
  const select = $("country");

  try {
    const res = await fetch(
      "https://restcountries.com/v3.1/all?fields=name,cca2,capital,translations"
    );

    if (!res.ok) throw new Error("Países indisponíveis");

    const data = await res.json();

    const countries = data
      .filter(c => c.cca2 && c.name?.common)
      .sort((a, b) =>
        a.name.common.localeCompare(b.name.common, "pt-BR")
      );

    countryRecords = countries;

    select.innerHTML = countries.map(c => `
      <option value="${escapeHtml(c.cca2)}">
        ${escapeHtml(c.translations?.por?.common || c.name.common)}
        ${c.capital?.[0] ? " — " + escapeHtml(c.capital[0]) : ""}
      </option>
    `).join("");

    select.value = "BR";

  } catch {
    select.innerHTML = `
      <option value="BR">Brasil</option>
      <option value="US">Estados Unidos</option>
      <option value="GB">Reino Unido</option>
      <option value="PT">Portugal</option>
      <option value="AR">Argentina</option>
      <option value="FR">França</option>
      <option value="DE">Alemanha</option>
      <option value="JP">Japão</option>
      <option value="IN">Índia</option>
    `;

    $("geo-note").textContent =
      "Lista mundial indisponível no momento; opções essenciais mantidas.";
  }
}

/* ATUALIZA ESTADOS E CAPITAIS */
function updateGeoControls() {
  const brazil = $("country").value === "BR";

  $("state").disabled = !brazil;
  $("capital").disabled = false;

  if (!brazil) {
    $("state").value = "";

    const selected = countryRecords.find(
      c => c.cca2 === $("country").value
    );

    const capitals = selected?.capital || [];

    $("capital").innerHTML =
      '<option value="">Todas as regiões / cidades</option>' +
      capitals.map(c =>
        `<option value="${escapeHtml(c)}">${escapeHtml(c)} — capital</option>`
      ).join("");

  } else {
    const st = BRAZIL_STATES.find(
      s => s[0] === $("state").value
    );

    $("capital").innerHTML =
      '<option value="">Todas as capitais / cidades</option>' +
      (
        st
          ? `<option value="${escapeHtml(st[2])}">${escapeHtml(st[2])}</option>`
          : BRAZIL_STATES.map(s =>
              `<option value="${escapeHtml(s[2])}">
                ${escapeHtml(s[2])} — ${escapeHtml(s[1])}
              </option>`
            ).join("")
      );
  }
}

/* BUSCA E ATUALIZAÇÃO DAS NOTÍCIAS */
async function refresh() {
  if (!/^https?:$/.test(location.protocol)) {
    loadCache();
    $("network").textContent = "● Prévia local";
    $("network").classList.add("offline");
    $("notice").textContent =
      "Prévia local. Para notícias ao vivo, publique o projeto em HTTPS com a função /api/news.";
    $("count").textContent = "Modo de prévia";
    return;
  }

  if (refreshController) refreshController.abort();

  refreshController = new AbortController();

  const params = new URLSearchParams({
    country: $("country").value || "BR",
    state: $("state").value,
    capital: $("capital").value,
    city: $("city").value,
    category: $("category").value,
    q: $("search").value.trim()
  });

  $("notice").textContent = navigator.onLine
    ? "Atualizando fontes jornalísticas…"
    : "Sem conexão. Mostrando conteúdo salvo.";

  if (!navigator.onLine) {
    loadCache();
    return;
  }

  $("refresh").disabled = true;

  try {
    const response = await fetch(
      "/api/news?" + params.toString(),
      {
        cache: "no-store",
        signal: refreshController.signal
      }
    );

    if (!response.ok) {
      throw new Error("Falha ao consultar as fontes");
    }

    const data = await response.json();

    render(data.articles || []);

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(data)
    );

    $("notice").textContent =
      `Atualizado em ${fmt(data.updatedAt)}. Resultados dependem da disponibilidade das fontes públicas.`;

    $("source-status").textContent =
      `${data.feedsChecked} consultas realizadas; ${data.feedsFailed} falharam. Agregador: Google News RSS. Abra a fonte original para ler a matéria completa.`;

  } catch (e) {
    if (e.name === "AbortError") return;

    loadCache();

    $("notice").textContent =
      "Não foi possível atualizar agora. O conteúdo salvo permanece disponível quando houver cache.";

    $("source-status").textContent =
      "A agregação depende da disponibilidade do serviço RSS e da conexão.";

  } finally {
    $("refresh").disabled = false;
  }
}

/* BOTÃO ATUALIZAR */
$("refresh").addEventListener("click", refresh);

/* FILTROS */
["country", "state", "capital", "city", "category"]
  .forEach(id => {
    $(id).addEventListener("change", () => {
      if (id === "country" || id === "state") {
        updateGeoControls();
      }

      refresh();
    });
  });

/* PESQUISA */
$("search").addEventListener("input", () => {
  clearTimeout(searchDebounce);
  searchDebounce = setTimeout(refresh, 550);
});

/* CATEGORIAS RÁPIDAS */
$("quick").addEventListener("click", e => {
  const b = e.target.closest("[data-cat]");
  if (!b) return;

  $("category").value = b.dataset.cat;

  document.querySelectorAll(".chip").forEach(x => {
    x.classList.toggle("active", x === b);
  });

  refresh();
});

/* ESTADO DA INTERNET */
function networkState() {
  const online = navigator.onLine;

  $("network").textContent = online
    ? "● Online"
    : "● Offline";

  $("network").classList.toggle("offline", !online);

  if (!online) {
    $("notice").textContent =
      "Você está offline. As últimas manchetes salvas continuam disponíveis.";
  }
}

window.addEventListener("online", () => {
  networkState();
  refresh();
});

window.addEventListener("offline", networkState);

/* NOTÍCIAS SALVAS */
try {
  saved = new Set(
    JSON.parse(localStorage.getItem(SAVED_KEY) || "[]")
  );
} catch {
  saved = new Set();
}

/* INICIALIZAÇÃO */
fillStates();
updateGeoControls();
networkState();
loadCache();

fillCountries().then(() => {
  updateGeoControls();
  refresh();
});

/* ATUALIZAÇÃO AUTOMÁTICA A CADA 5 MINUTOS */
setInterval(() => {
  if (navigator.onLine) refresh();
}, 5 * 60 * 1000);

/* SERVICE WORKER */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .catch(() => {});
  });
}

/* INSTALAÇÃO PWA */
let installPrompt;

window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  installPrompt = e;
  $("install").hidden = false;
});

$("install").addEventListener("click", async () => {
  if (!installPrompt) return;

  installPrompt.prompt();
  await installPrompt.userChoice;

  installPrompt = null;
  $("install").hidden = true;
});

if (window.matchMedia("(display-mode: standalone)").matches) {
  $("install").hidden = true;
}
