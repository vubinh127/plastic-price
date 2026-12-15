"use client";

import { CandlestickSeries, ColorType, createChart, type IChartApi, type UTCTimestamp } from "lightweight-charts";
import { useEffect, useRef, useState } from "react";
import type { Product } from "@/lib/products";

interface Candle {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

/** Lưu tạm lịch sử đã tải để chuyển qua lại giữa các mã không phải tải lại */
const cache = new Map<string, Candle[]>();

/**
 * Tải lịch sử giá ngay trên trình duyệt người xem (JSONP qua thẻ <script>),
 * vì máy chủ Vercel gọi API lịch sử của Sina bị treo.
 */
function loadHistory(sina: string): Promise<Candle[]> {
  const hit = cache.get(sina);
  if (hit) return Promise.resolve(hit);

  const sym = sina.slice(3);
  const service = sina.startsWith("nf_")
    ? "InnerFuturesNewService.getDailyKLine"
    : "GlobalFuturesService.getGlobalFuturesDailyKLine";
  const varName = `_kline_${sym}_${Date.now()}`;
  const url = `https://stock2.finance.sina.com.cn/futures/api/jsonp.php/var%20${varName}=/${service}?symbol=${sym}`;
  const w = window as unknown as Record<string, unknown>;

  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const cleanup = () => {
      script.remove();
      // Biến khai báo bằng `var` không xoá được (delete sẽ ném lỗi ở strict mode), chỉ gán rỗng
      try {
        w[varName] = undefined;
      } catch {
        /* bỏ qua */
      }
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("Hết thời gian tải lịch sử"));
    }, 15000);
    script.src = url;
    script.onload = () => {
      clearTimeout(timer);
      try {
        const rows = (w[varName] ?? []) as Record<string, string>[];
        const candles = rows
          .map((r) => ({
            time: r.d ?? r.date,
            open: Number(r.o ?? r.open),
            high: Number(r.h ?? r.high),
            low: Number(r.l ?? r.low),
            close: Number(r.c ?? r.close),
          }))
          .filter((c) => c.time && c.close > 0)
          .slice(-750);
        if (!candles.length) throw new Error("Không có dữ liệu lịch sử");
        cache.set(sina, candles);
        resolve(candles);
      } catch (e) {
        reject(e);
      } finally {
        cleanup();
      }
    };
    script.onerror = () => {
      clearTimeout(timer);
      cleanup();
      reject(new Error("Không tải được lịch sử"));
    };
    document.head.appendChild(script);
  });
}

const RANGES = [
  { label: "1T", days: 31 },
  { label: "3T", days: 92 },
  { label: "6T", days: 183 },
  { label: "1N", days: 365 },
  { label: "Tất cả", days: 0 },
];

const toTs = (d: string) => (Date.parse(`${d}T00:00:00Z`) / 1000) as UTCTimestamp;

export default function PriceChart({ product }: { product: Product }) {
  const el = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const [candles, setCandles] = useState<Candle[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState(183);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setCandles(null);
    setError(null);
    loadHistory(product.sina)
      .then((c) => alive && setCandles(c))
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [product.sina, attempt]);

  useEffect(() => {
    if (!el.current || !candles?.length) return;
    const chart = createChart(el.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#9ca3af",
      },
      grid: { vertLines: { color: "#1a2233" }, horzLines: { color: "#1a2233" } },
      rightPriceScale: { borderColor: "#1f2937" },
      timeScale: { borderColor: "#1f2937" },
      crosshair: { mode: 0 },
      localization: { locale: "vi-VN" },
    });
    const series = chart.addSeries(CandlestickSeries, {
      upColor: "#22c55e",
      downColor: "#ef4444",
      wickUpColor: "#22c55e",
      wickDownColor: "#ef4444",
      borderVisible: false,
    });
    series.setData(candles.map((c) => ({ ...c, time: toTs(c.time) })));
    chartRef.current = chart;
    return () => {
      chart.remove();
      chartRef.current = null;
    };
  }, [candles]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !candles?.length) return;
    if (!range) return chart.timeScale().fitContent();
    const to = toTs(candles[candles.length - 1].time);
    chart.timeScale().setVisibleRange({ from: (to - range * 86400) as UTCTimestamp, to });
  }, [range, candles]);

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-xs text-gray-500">Biểu đồ nến theo ngày · {product.unit}</span>
        <div className="flex gap-1 rounded-lg bg-black/30 p-1">
          {RANGES.map((r) => (
            <button
              key={r.label}
              onClick={() => setRange(r.days)}
              className={`rounded-md px-2.5 py-1 text-xs transition ${
                range === r.days ? "bg-white/15 text-white" : "text-gray-400 hover:text-white"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <div className="relative min-h-80 flex-1">
        <div ref={el} className="absolute inset-0" />
        {!candles && !error && (
          <div className="absolute inset-0 grid place-items-center">
            <div className="flex items-center gap-3 text-sm text-gray-500">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-gray-600 border-t-gray-300" />
              Đang tải biểu đồ…
            </div>
          </div>
        )}
        {error && (
          <div className="absolute inset-0 grid place-items-center">
            <div className="text-center text-sm">
              <p className="text-down">{error}</p>
              <button
                onClick={() => setAttempt((a) => a + 1)}
                className="mt-3 rounded-md bg-white/10 px-3 py-1.5 text-gray-200 hover:bg-white/15"
              >
                Thử lại
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
