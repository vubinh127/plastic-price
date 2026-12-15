export type NewsKind = "intl" | "vn";

export interface NewsItem {
  title: string;
  source: string;
  link: string;
  publishedAt: string;
}

interface FeedConfig {
  query: string;
  locale: string;
  /** Loại bài lạc đề theo tiêu đề */
  exclude: RegExp;
  /** Từ khoá cho nút "Xem thêm" (Google Tìm kiếm, mục Tin tức) */
  moreQuery: string;
}

const FEEDS: Record<NewsKind, FeedConfig> = {
  // Quốc tế: chỉ lấy từ các trang chuyên ngành nhựa/hoá dầu
  intl: {
    query: `(${[
      "plasticsnews.com",
      "icis.com",
      "chemorbis.com",
      "argusmedia.com",
      "spglobal.com",
      "plasticstoday.com",
      "sunsirs.com",
    ]
      .map((s) => `site:${s}`)
      .join(" OR ")}) (polypropylene OR polyethylene OR PVC OR PET OR polymer OR resin OR petrochemical OR plastics) when:14d`,
    locale: "hl=en-US&gl=US&ceid=US:en",
    exclude: /methodology|specifications guide|privacy|terms of use/i,
    moreQuery: "plastic resin market prices polypropylene polyethylene PVC",
  },
  // Trong nước: từ khoá phải nằm trong tiêu đề, bỏ tin vụ án / giải trí
  vn: {
    query:
      '(intitle:"ngành nhựa" OR intitle:"giá nhựa" OR intitle:"hạt nhựa" OR intitle:"nhựa nguyên liệu" OR intitle:"doanh nghiệp nhựa") ' +
      '-"thiếu gia" -"hào môn" -"khởi tố" -"lừa đảo" -"chiếm đoạt" -"trốn thuế" -"công an" when:60d',
    locale: "hl=vi&gl=VN&ceid=VN:vi",
    exclude: /thiếu gia|hào môn|khởi tố|lừa|chiếm đoạt|trốn thuế|công an|bắt giữ|xử phạt|bị phạt|mời chào giá|nhan sắc|đám cưới|vi phạm|sai phương án|bị yêu cầu/i,
    moreQuery: "giá hạt nhựa thị trường nhựa",
  },
};

export function moreLink(kind: NewsKind) {
  return `https://www.google.com/search?tbm=nws&q=${encodeURIComponent(FEEDS[kind].moreQuery)}`;
}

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

export async function fetchNews(limit = 3, kind: NewsKind = "intl"): Promise<NewsItem[]> {
  const feed = FEEDS[kind];
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(feed.query)}&${feed.locale}`;
  const res = await fetch(url, {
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
    if (!title || !link || Number.isNaN(date.getTime()) || feed.exclude.test(title)) continue;
    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ title, source, link, publishedAt: date.toISOString() });
  }
  items.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return items.slice(0, limit);
}
