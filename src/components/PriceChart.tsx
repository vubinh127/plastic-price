"use client";

import { CandlestickSeries, ColorType, createChart, type IChartApi, type UTCTimestamp } from "lightweight-charts";
import { useEffect, useRef, useState } from "react";
import type { BoardRow } from "@/lib/board";
import { fmtPct, fmtPrice, fmtVnd } from "@/lib/format";

interface Candle {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

const RANGES = [
  { label: "3T", days: 92 },
  { label: "6T", days: 183 },
  { label: "1N", days: 365 },
  { label: "Tất cả", days: 0 },
];

export default function PriceChart({ row, onClose }: { row: BoardRow; onClose: () => void }) {
  const el = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const [candles, setCandles] = useState<Candle[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState(183);

  useEffect(() => {
    setCandles(null);
    setError(null);
    fetch(`/api/history?code=${row.code}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error ?? "Lỗi tải lịch sử");
        setCandles(j.candles);
      })
      .catch((e) => setError(e.message));
  }, [row.code]);

  useEffect(() => {
    if (!el.current || !candles?.length) return;
    const chart = createChart(el.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: "transparent" }, textColor: "#9ca3af" },
      grid: { vertLines: { color: "#1f2937" }, horzLines: { color: "#1f2937" } },
      rightPriceScale: { borderColor: "#1f2937" },
      timeScale: { borderColor: "#1f2937" },
      localization: { locale: "vi-VN" },
    });
    const series = chart.addSeries(CandlestickSeries, {
      upColor: "#22c55e",
      downColor: "#ef4444",
      wickUpColor: "#22c55e",
      wickDownColor: "#ef4444",
      borderVisible: false,
    });
    series.setData(
      candles.map((c) => ({
        time: (Date.parse(`${c.time}T00:00:00Z`) / 1000) as UTCTimestamp,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      })),
    );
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
    const to = Date.parse(`${candles[candles.length - 1].time}T00:00:00Z`) / 1000;
    chart.timeScale().setVisibleRange({ from: (to - range * 86400) as UTCTimestamp, to: to as UTCTimestamp });
  }, [range, candles]);

  const tone = row.change > 0 ? "text-up" : row.change < 0 ? "text-down" : "text-flat";

  return (
    <section className="mb-6 rounded-xl border border-line bg-panel p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            {row.product.name} <span className="text-sm font-normal text-gray-400">({row.product.code}, {row.product.exchange})</span>
          </h2>
          <p className="text-sm">
            <span className={`text-xl font-semibold ${tone}`}>{fmtPrice(row)}</span>{" "}
            <span className="text-gray-400">{row.product.unit}</span>{" "}
            <span className={tone}>{fmtPct(row.changePct)}</span>
            <span className="ml-3 text-amber-300">
              ≈ {fmtVnd(row.vndPerKg ?? row.vnd)} {row.vndPerKg !== null ? "đ/kg" : "đ/thùng"}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-1">
          {RANGES.map((r) => (
            <button
              key={r.label}
              onClick={() => setRange(r.days)}
              className={`rounded-md px-2.5 py-1 text-xs ${range === r.days ? "bg-white/15 text-white" : "text-gray-400 hover:bg-white/5"}`}
            >
              {r.label}
            </button>
          ))}
          <button onClick={onClose} className="ml-2 rounded-md px-2.5 py-1 text-xs text-gray-400 hover:bg-white/5" aria-label="Đóng">
            ✕
          </button>
        </div>
      </div>
      <div className="relative h-[360px]">
        <div ref={el} className="absolute inset-0" />
        {!candles && !error && <p className="absolute inset-0 grid place-items-center text-sm text-gray-500">Đang tải biểu đồ…</p>}
        {error && <p className="absolute inset-0 grid place-items-center text-sm text-down">{error}</p>}
      </div>
      <p className="mt-2 text-xs text-gray-500">Biểu đồ nến theo ngày, đơn vị {row.product.unit}.</p>
    </section>
  );
}
