
const Parser = require("rss-parser");

const parser = new Parser({
  timeout: 12000,
  headers: {
    "User-Agent": "GIRO-TOTAL/1.0 (news aggregator)"
  }
});

const cityQueries = {
  "Itaboraí": "Itaboraí notícias",
  "São Gonçalo": "\"São Gonçalo\" RJ notícias",
  "Maricá": "Maricá RJ notícias",
  "Niterói": "Niterói notícias",
  "Rio de Janeiro": "Rio de Janeiro RJ notícias",
  "Timóteo": "Timóteo MG notícias",
  "Coronel Fabriciano": "\"Coronel Fabriciano\" notícias",
  "Ipatinga": "Ipatinga MG notícias",
  "Belo Horizonte": "Belo Horizonte notícias",
  "Sintra": "Sintra Portugal notícias",
  "Mogi das Cruzes": "\"Mogi das Cruzes\" notícias",
  "Guarujá": "Guarujá SP notícias"
};

const categoryTerms = {
  "Polícia": "polícia segurança ocorrência",
  "Política": "política governo prefeitura",
  "Economia": "economia negócios emprego",
  "Saúde": "saúde hospitais",
  "Educação": "educação escolas universidades",
  "Esportes": "esportes futebol",
  "Entretenimento": "entretenimento famosos cultura",
  "Tecnologia": "tecnologia ciência",
  "Trânsito": "trânsito transporte",
  "Clima": "clima previsão do tempo",
  "Justiça": "justiça tribunais",
  "Meio ambiente": "meio ambiente"
};

const baseFeeds = [
  {
    name: "Agência Brasil",
    url: "https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml",
    type: "Agência pública",
    region: "Brasil"
  },
  {
    name: "G1",
    url: "https://g1.globo.com/rss/g1/",
    type: "Imprensa",
    region: "Brasil"
  },
  {
    name: "G1 Rio de Janeiro",
    url: "https://g1.globo.com/rss/g1/rj/rio-de-janeiro/",
    type: "Imprensa",
    region: "Rio de Janeiro"
  },
  {
    name: "BBC News",
    url: "https://feeds.bbci.co.uk/news/world/rss.xml",
    type: "Imprensa internacional",
    region: "Mundo"
  },
  {
    name: "The Guardian - World",
    url: "https://www.theguardian.com/world/rss",
    type: "Imprensa internacional",
    region: "Mundo"
  },
  {
    name: "Al Jazeera",
    url: "https://www.aljazeera.com/xml/rss/all.xml",
    type: "Imprensa internacional",
    region: "Mundo"
  }
];

function googleNews(query) {
  return "https://news.google.com/rss/search?q=" +
    encodeURIComponent(query) +
    "&hl=pt-BR&gl=BR&ceid=BR:pt-419";
}

function clean(s = "") {
  return String(s)
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function classify(item, source) {
  const hay = (
    (item.title || "") + " " +
    (item.contentSnippet || "") + " " +
    source.name
  ).toLowerCase();

  const terms = Object.entries(categoryTerms);

  const found = terms.find(([cat, words]) =>
    words.split(" ").some(w => hay.includes(w))
  );

  return found ? found[0] : "Geral";
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader(
    "Cache-Control",
    "s-maxage=180, stale-while-revalidate=300"
  );

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Método não permitido"
    });
  }

  const city = req.query.city || "Todas as cidades";
  const category = req.query.category || "Todas";
  const q = (req.query.q || "").toString().slice(0, 120);

  const feeds = [...baseFeeds];

  if (cityQueries[city]) {
    feeds.unshift({
      name: "Google Notícias — " + city,
      url: googleNews(cityQueries[city]),
      type: "Agregador de manchetes",
      region: city
    });
  } else if (city === "Todas as cidades") {
    Object.entries(cityQueries).forEach(([name, query]) => {
      feeds.push({
        name: "Google Notícias — " + name,
        url: googleNews(query),
        type: "Agregador de manchetes",
        region: name
      });
    });
  }

  if (category !== "Todas" && categoryTerms[category]) {
    feeds.unshift({
      name: "Google Notícias — " + category,
      url: googleNews(
        categoryTerms[category] +
        (cityQueries[city] ? " " + cityQueries[city] : "")
      ),
      type: "Agregador de manchetes",
      region: city
    });
  }

  if (q) {
    feeds.unshift({
      name: "Busca — " + q,
      url: googleNews(
        q + (cityQueries[city] ? " " + cityQueries[city] : "")
      ),
      type: "Agregador de manchetes",
      region: city
    });
  }

  const uniqueFeeds = [
    ...new Map(feeds.map(f => [f.url, f])).values()
  ].slice(0, 16);

  const results = await Promise.allSettled(
    uniqueFeeds.map(async source => {
      const feed = await parser.parseURL(source.url);

      return (feed.items || []).slice(0, 35).map(item => ({
        id: item.guid || item.link || (source.name + item.title),
        title: clean(item.title),
        description: clean(
          item.contentSnippet ||
          item.content ||
          item.summary ||
          ""
        ),
        url: item.link || "",
        publishedAt: item.isoDate || item.pubDate || null,
        source: source.name,
        sourceType: source.type,
        region: source.region,
        category: classify(item, source)
      }));
    })
  );

  const articles = results.flatMap(r =>
    r.status === "fulfilled" ? r.value : []
  );

  const filtered = articles.filter(a =>
    (
      category === "Todas" ||
      a.category === category ||
      a.source.includes("Google Notícias")
    ) &&
    (
      !q ||
      (a.title + " " + a.description)
        .toLowerCase()
        .includes(q.toLowerCase())
    )
  );

  const seen = new Set();

  const sorted = filtered
    .filter(a => {
      const key = a.title
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, "")
        .slice(0, 90);

      if (!key || seen.has(key)) return false;

      seen.add(key);
      return true;
    })
    .sort((a, b) =>
      new Date(b.publishedAt || 0) -
      new Date(a.publishedAt || 0)
    );

  return res.status(200).json({
    updatedAt: new Date().toISOString(),
    city,
    category,
    feedsChecked: uniqueFeeds.length,
    feedsFailed: results.filter(
      r => r.status === "rejected"
    ).length,
    articles: sorted.slice(0, 100)
  });
};
