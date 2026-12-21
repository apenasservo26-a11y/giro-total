
const Parser = require("rss-parser");

const parser = new Parser({
  timeout: 10000,
  headers: {
    "User-Agent": "GIRO-TOTAL/1.0"
  }
});

const categoryTerms = {
  "Polícia": "polícia segurança criminalidade ocorrência",
  "Política": "política governo eleições prefeitura",
  "Economia": "economia negócios emprego inflação",
  "Saúde": "saúde hospitais medicina",
  "Educação": "educação escolas universidades",
  "Esportes": "esportes futebol competições",
  "Entretenimento": "entretenimento cultura televisão música",
  "Tecnologia": "tecnologia ciência inteligência artificial",
  "Trânsito": "trânsito transporte rodovias",
  "Clima": "clima previsão do tempo meteorologia",
  "Justiça": "justiça tribunais decisões judiciais",
  "Meio ambiente": "meio ambiente natureza sustentabilidade",
  "Religião": "religião igrejas fé espiritualidade religiões",
  "Teorias da conspiração": "teorias da conspiração alegações investigação desinformação",
  "Geral": ""
};

const baseFeeds = [
  {
    name: "Agência Brasil",
    url: "https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml",
    region: "Brasil"
  },
  {
    name: "G1",
    url: "https://g1.globo.com/rss/g1/",
    region: "Brasil"
  },
  {
    name: "BBC News",
    url: "https://feeds.bbci.co.uk/news/world/rss.xml",
    region: "Mundo"
  },
  {
    name: "The Guardian",
    url: "https://www.theguardian.com/world/rss",
    region: "Mundo"
  },
  {
    name: "Al Jazeera",
    url: "https://www.aljazeera.com/xml/rss/all.xml",
    region: "Mundo"
  }
];

function value(input) {
  if (Array.isArray(input)) return String(input[0] || "").trim();
  return String(input || "").trim();
}

function googleNews(query) {
  return (
    "https://news.google.com/rss/search?q=" +
    encodeURIComponent(query) +
    "&hl=pt-BR&gl=BR&ceid=BR:pt-419"
  );
}

function clean(input = "") {
  return String(input)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function classify(item) {
  const text = (
    (item.title || "") + " " +
    (item.contentSnippet || "") + " " +
    (item.content || "")
  ).toLowerCase();

  let bestCategory = "Geral";
  let bestScore = 0;

  for (const [category, terms] of Object.entries(categoryTerms)) {
    if (!terms) continue;

    const words = terms.split(" ");
    const score = words.reduce((total, word) => {
      return total + (text.includes(word.toLowerCase()) ? 1 : 0);
    }, 0);

    if (score > bestScore) {
      bestScore = score;
      bestCategory = category;
    }
  }

  return bestCategory;
}

function makeGeoQuery(params) {
  const parts = [];

  if (params.country && params.country !== "Todos os países") {
    parts.push(params.country);
  }

  if (params.state && params.state !== "Todos os estados e DF") {
    parts.push(params.state);
  }

  if (params.capital && params.capital !== "Todas as capitais / cidades") {
    parts.push(params.capital);
  }

  if (params.city && params.city !== "Todas as cidades") {
    parts.push(params.city);
  }

  return parts.join(" ");
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "s-maxage=180, stale-while-revalidate=300");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Método não permitido"
    });
  }

  try {
    const country = value(req.query.country) || "Todos os países";
    const state = value(req.query.state) || "Todos os estados e DF";
    const capital = value(req.query.capital) || "Todas as capitais / cidades";
    const city = value(req.query.city) || "Todas as cidades";
    const category = value(req.query.category) || "Todas";
    const q = value(req.query.q).slice(0, 120);

    const geoQuery = makeGeoQuery({
      country,
      state,
      capital,
      city
    });

    const categoryQuery =
      category !== "Todas"
        ? categoryTerms[category] || category
        : "";

    const searchParts = [
      geoQuery,
      categoryQuery,
      q
    ].filter(Boolean);

    const feeds = [];

    // Pesquisa geográfica, temática e textual.
    if (searchParts.length) {
      feeds.push({
        name: "Google Notícias — " + searchParts.join(" "),
        url: googleNews(searchParts.join(" ")),
        region: geoQuery || "Mundo",
        categoryHint: category !== "Todas" ? category : null
      });
    }

    // Fontes gerais quando não existe filtro específico.
    if (!geoQuery && category === "Todas" && !q) {
      feeds.push(...baseFeeds.map(feed => ({
        ...feed,
        categoryHint: null
      })));
    }

    const uniqueFeeds = [
      ...new Map(feeds.map(feed => [feed.url, feed])).values()
    ].slice(0, 10);

    const results = await Promise.allSettled(
      uniqueFeeds.map(async source => {
        const feed = await parser.parseURL(source.url);

        return (feed.items || []).slice(0, 40).map(item => {
          const detectedCategory = classify(item);

          return {
            id: item.guid || item.link || (
              source.name + (item.title || "")
            ),
            title: clean(item.title || ""),
            description: clean(
              item.contentSnippet ||
              item.content ||
              item.summary ||
              ""
            ),
            url: item.link || "",
            publishedAt: item.isoDate || item.pubDate || null,
            source: source.name,
            sourceType: source.name.includes("Google")
              ? "Agregador de manchetes"
              : "Imprensa",
            region: source.region || "Mundo",
            category: source.categoryHint || detectedCategory,
            language: "pt-BR"
          };
        });
      })
    );

    const articles = results.flatMap(result =>
      result.status === "fulfilled" ? result.value : []
    );

    const seen = new Set();

    const filtered = articles.filter(article => {
      if (!article.title || !article.url) return false;

      if (
        category !== "Todas" &&
        article.category !== category
      ) {
        return false;
      }

      if (q) {
        const text = (
          article.title + " " + article.description
        ).toLowerCase();

        if (!text.includes(q.toLowerCase())) return false;
      }

      const key = article.title
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, "")
        .slice(0, 100);

      if (!key || seen.has(key)) return false;

      seen.add(key);
      return true;
    });

    const sorted = filtered.sort((a, b) =>
      new Date(b.publishedAt || 0) -
      new Date(a.publishedAt || 0)
    );

    return res.status(200).json({
      success: true,
      updatedAt: new Date().toISOString(),
      country,
      state,
      capital,
      city,
      category,
      search: q,
      feedsChecked: uniqueFeeds.length,
      feedsFailed: results.filter(
        result => result.status === "rejected"
      ).length,
      total: sorted.length,
      articles: sorted.slice(0, 100)
    });

  } catch (error) {
    console.error("GIRO TOTAL API:", error);

    return res.status(500).json({
      success: false,
      error: "Não foi possível carregar as notícias.",
      articles: []
    });
  }
};
