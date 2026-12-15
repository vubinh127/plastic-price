/**
 * Chỉ số giá nhựa quốc tế theo tháng, từ API chính thức, miễn phí:
 *  - BLS (Cục Thống kê Lao động Mỹ): chỉ số giá sản xuất (PPI) nhựa của Mỹ
 *  - Eurostat: chỉ số giá sản xuất ngành nhựa nguyên sinh của EU
 * Đây là chỉ số (không phải giá/tấn); ý nghĩa chính là % thay đổi theo tháng và theo năm.
 */

export interface IndexPoint {
  period: string; // YYYY-MM
  value: number;
}

export interface PriceIndex {
  id: string;
  name: string;
  desc: string;
  region: string;
  source: string;
  base: string;
  latest: IndexPoint;
  /** % so với tháng trước */
  mom: number | null;
  /** % so với cùng kỳ năm trước */
  yoy: number | null;
  history: IndexPoint[];
}

const BLS_SERIES: { id: string; name: string; desc: string; base: string }[] = [
  { id: "WPU066", name: "Nhựa & vật liệu nhựa", desc: "Chỉ số tổng hợp mọi loại nhựa", base: "1982 = 100" },
  { id: "WPU066212", name: "Nhựa nhiệt dẻo", desc: "Gồm PE, PP, PVC, PS, PET…", base: "Chỉ số" },
  { id: "WPU066306", name: "Nhựa nhiệt rắn", desc: "Epoxy, phenolic, polyester…", base: "Chỉ số" },
  { id: "PCU325211325211", name: "Giá xuất xưởng nhà sản xuất nhựa", desc: "Ngành sản xuất nhựa & resin", base: "Chỉ số" },
];

function summarize(history: IndexPoint[]): Pick<PriceIndex, "latest" | "mom" | "yoy"> | null {
  if (!history.length) return null;
  const latest = history[history.length - 1];
  const prev = history[history.length - 2];
  const [y, m] = latest.period.split("-");
  const yearAgo = history.find((p) => p.period === `${Number(y) - 1}-${m}`);
  const pct = (a?: IndexPoint) => (a && a.value ? ((latest.value - a.value) / a.value) * 100 : null);
  return { latest, mom: pct(prev), yoy: pct(yearAgo) };
}

async function fetchBls(): Promise<PriceIndex[]> {
  const year = new Date().getUTCFullYear();
  // Có BLS_API_KEY (đăng ký miễn phí) thì dùng API v2 hạn mức cao hơn; không có thì dùng v1 (25 lượt/ngày)
  const key = process.env.BLS_API_KEY;
  const url = `https://api.bls.gov/publicAPI/${key ? "v2" : "v1"}/timeseries/data/`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      seriesid: BLS_SERIES.map((s) => s.id),
      startyear: String(year - 2),
      endyear: String(year),
      ...(key ? { registrationkey: key } : {}),
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`BLS HTTP ${res.status}`);
  const json = (await res.json()) as {
    status: string;
    message?: string[];
    Results?: { series: { seriesID: string; data: { year: string; period: string; value: string }[] }[] };
  };
  if (json.status !== "REQUEST_SUCCEEDED") throw new Error(`BLS: ${json.message?.join("; ") ?? json.status}`);

  const out: PriceIndex[] = [];
  for (const s of json.Results?.series ?? []) {
    const meta = BLS_SERIES.find((m) => m.id === s.seriesID);
    if (!meta) continue;
    const history = s.data
      .filter((d) => /^M(0[1-9]|1[0-2])$/.test(d.period) && Number.isFinite(Number(d.value)))
      .map((d) => ({ period: `${d.year}-${d.period.slice(1)}`, value: Number(d.value) }))
      .sort((a, b) => a.period.localeCompare(b.period));
    const sum = summarize(history);
    if (!sum) continue;
    out.push({ ...meta, region: "Mỹ", source: "BLS", history: history.slice(-24), ...sum });
  }
  return out;
}

/**
 * FRED (Fed St. Louis) phân phối chính thức các chuỗi BLS ở trên qua API có khoá miễn phí.
 * Dùng khi có FRED_API_KEY: ổn định hơn vì API của BLS chặn một số máy chủ cloud.
 */
async function fetchFred(apiKey: string): Promise<PriceIndex[]> {
  const start = `${new Date().getUTCFullYear() - 2}-01-01`;
  const results = await Promise.all(
    BLS_SERIES.map(async (meta) => {
      const url =
        `https://api.stlouisfed.org/fred/series/observations?series_id=${meta.id}` +
        `&api_key=${encodeURIComponent(apiKey)}&file_type=json&observation_start=${start}`;
      const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`FRED HTTP ${res.status}`);
      const json = (await res.json()) as { observations?: { date: string; value: string }[] };
      const history = (json.observations ?? [])
        .filter((o) => Number.isFinite(Number(o.value)))
        .map((o) => ({ period: o.date.slice(0, 7), value: Number(o.value) }));
      const sum = summarize(history);
      return sum ? { ...meta, region: "Mỹ", source: "BLS/FRED", history: history.slice(-24), ...sum } : null;
    }),
  );
  return results.filter((r): r is PriceIndex => r !== null);
}

async function fetchEurostat(): Promise<PriceIndex[]> {
  const url =
    "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/sts_inpp_m" +
    "?geo=EU27_2020&nace_r2=C2016&indic_bt=PRC_PRR&unit=I21&s_adj=NSA&lastTimePeriod=30";
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Eurostat HTTP ${res.status}`);
  const json = (await res.json()) as {
    value: Record<string, number>;
    dimension: { time: { category: { index: Record<string, number> } } };
  };
  const idx = json.dimension.time.category.index;
  const history = Object.entries(idx)
    .filter(([, i]) => Number.isFinite(json.value[i]))
    .map(([period, i]) => ({ period, value: json.value[i] }))
    .sort((a, b) => a.period.localeCompare(b.period));
  const sum = summarize(history);
  if (!sum) return [];
  return [
    {
      id: "EU_C2016",
      name: "Nhựa dạng nguyên sinh",
      desc: "Giá sản xuất ngành nhựa nguyên sinh (NACE C20.16)",
      region: "EU",
      source: "Eurostat",
      base: "2021 = 100",
      history: history.slice(-24),
      ...sum,
    },
  ];
}

let cache: { at: number; ttl: number; value: IndicesResult } | null = null;
const TTL_FULL = 12 * 3600 * 1000; // số liệu theo tháng: 12 giờ lấy lại một lần là đủ
const TTL_PARTIAL = 30 * 60 * 1000; // thiếu một nguồn thì thử lại sớm hơn

export interface IndicesResult {
  indices: PriceIndex[];
  /** true = có nguồn bị lỗi */
  partial: boolean;
  errors: string[];
}

export async function getIndices(): Promise<IndicesResult> {
  if (cache && Date.now() - cache.at < cache.ttl) return cache.value;
  const fredKey = process.env.FRED_API_KEY;
  const [bls, eu] = await Promise.allSettled([fredKey ? fetchFred(fredKey) : fetchBls(), fetchEurostat()]);
  const indices = [
    ...(bls.status === "fulfilled" ? bls.value : []),
    ...(eu.status === "fulfilled" ? eu.value : []),
  ];
  const errors = [bls, eu].flatMap((r) => (r.status === "rejected" ? [(r.reason as Error).message] : []));
  if (!indices.length) {
    if (cache) return cache.value;
    throw new Error(errors.join("; ") || "Không lấy được chỉ số giá");
  }
  const value = { indices, partial: errors.length > 0, errors };
  cache = { at: Date.now(), ttl: value.partial ? TTL_PARTIAL : TTL_FULL, value };
  return value;
}
