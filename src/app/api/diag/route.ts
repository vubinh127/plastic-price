import { isAuthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Endpoint tạm để kiểm tra nguồn dữ liệu nào gọi được từ máy chủ Vercel
const TARGETS: Record<string, string> = {
  sina_https: "https://hq.sinajs.cn/list=nf_PP0",
  sina_http: "http://hq.sinajs.cn/list=nf_PP0",
  sina_kline: "https://stock2.finance.sina.com.cn/futures/api/jsonp.php/var%20_x=/InnerFuturesNewService.getDailyKLine?symbol=PP0",
  em_quote: "https://push2.eastmoney.com/api/qt/stock/get?secid=114.ppm&fltt=2&fields=f43,f57,f60,f86",
  em_kline: "https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=114.ppm&klt=101&fqt=0&lmt=2&end=20500101&fields1=f1&fields2=f51,f52,f53,f54,f55",
  em_min: "https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=114.ppm&klt=1&fqt=0&lmt=1&end=20500101&fields1=f1&fields2=f51,f52,f53,f54,f55",
  em_futs: "https://futsseapi.eastmoney.com/static/114_ppm_qt?field=name,p,zjsj,o,h,l,utime",
  tencent: "https://qt.gtimg.cn/q=hf_OIL",
};

export async function GET(req: Request) {
  if (!isAuthorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const out: Record<string, unknown> = {};
  await Promise.all(
    Object.entries(TARGETS).map(async ([name, url]) => {
      const t = Date.now();
      try {
        const res = await fetch(url, {
          headers: { Referer: "https://finance.sina.com.cn", "User-Agent": "Mozilla/5.0" },
          cache: "no-store",
          signal: AbortSignal.timeout(10000),
        });
        out[name] = { status: res.status, ms: Date.now() - t, body: (await res.text()).slice(0, 160) };
      } catch (e) {
        out[name] = { error: (e as Error).message, ms: Date.now() - t };
      }
    }),
  );
  return Response.json(out);
}
