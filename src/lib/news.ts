export interface NewsItem {
  title: string;
  source: string;
  link: string;
  publishedAt: string;
}

/** Chỉ lấy tin từ các trang chuyên ngành nhựa/hoá dầu để tránh tin lạc đề */
const SITES = [
  "plasticsnews.com",
  "icis.com",
  "chemorbis.com",
  "argusmedia.com",
  "spglobal.com",
  "plasticstoday.com",
  "sunsirs.com",
];
const KEYWORDS = ["polypropylene", "polyethylene", "PVC", "PET", "polymer", "resin", "petrochemical", "plastics"];
const QUERY = `(${SITES.map((s) => `site:${s}`).join(" OR ")}) (${KEYWORDS.join(" OR ")}) when:14d`;
const FEED = `https://news.google.com/rss/search?q=${encodeURIComponent(QUERY)}&hl=en-US&gl=US&ceid=US:en`;

/** Bỏ các bài không phải tin tức */
const EXCLUDE = /methodology|specifications guide|privacy|terms of use/i;

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, "&")
    .trim();

const tag = (xml: string, name: string) => decode(xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? "");

export async function fetchNews(limit = 3): Promise<NewsItem[]> {
  const res = await fetch(FEED, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; plastic-price/1.0)" },
    signal: AbortSignal.timeout(8000),
    next: { revalidate: 900 },
  });
  if (!res.ok) throw new Error(`Google News HTTP ${res.status}`);
  const xml = await res.text();

  const items: NewsItem[] = [];
  const seen = new Set<string>();
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const raw = tag(m[1], "title");
    const source = tag(m[1], "source");
    // Tiêu đề Google News có dạng "Tiêu đề - Tên báo"
    const title = source && raw.endsWith(` - ${source}`) ? raw.slice(0, -(source.length + 3)) : raw;
    const link = tag(m[1], "link");
    const date = new Date(tag(m[1], "pubDate"));
    if (!title || !link || Number.isNaN(date.getTime()) || EXCLUDE.test(title)) continue;
    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ title, source, link, publishedAt: date.toISOString() });
  }
  items.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return items.slice(0, limit);
}
