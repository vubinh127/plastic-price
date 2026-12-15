"use client";

import { useEffect, useState } from "react";
import type { IndexPoint, PriceIndex } from "@/lib/indices";

const nf1 = new Intl.NumberFormat("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct = (v: number | null) => (v === null ? "—" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${nf1.format(Math.abs(v))}%`);
const tone = (v: number | null) => (v === null ? "text-gray-500" : v > 0 ? "text-up" : v < 0 ? "text-down" : "text-flat");
const monthLabel = (p: string) => `T${Number(p.slice(5, 7))}/${p.slice(0, 4)}`;

function Sparkline({ data, up }: { data: IndexPoint[]; up: boolean }) {
  if (data.length < 2) return null;
  const w = 220;
  const h = 48;
  const vals = data.map((d) => d.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const pts = data.map((d, i) => [(i / (data.length - 1)) * w, h - 4 - ((d.value - min) / span) * (h - 8)]);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const color = up ? "#22c55e" : "#ef4444";
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-12 w-full" preserveAspectRatio="none" aria-hidden>
      <path d={`${line} L${w},${h} L0,${h} Z`} fill={color} opacity={0.08} />
      <path d={line} fill="none" stroke={color} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export default function IndicesSection() {
  const [indices, setIndices] = useState<PriceIndex[] | null>(null);

  useEffect(() => {
    fetch("/api/indices")
      .then((r) => r.json())
      .then((j) => setIndices(j.indices ?? []))
      .catch(() => setIndices([]));
  }, []);

  if (indices?.length === 0) return null;

  return (
    <section className="mt-6 rounded-xl border border-line bg-panel">
      <header className="border-b border-line px-4 py-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-200">📈 Chỉ số giá nhựa quốc tế</h2>
        <p className="mt-0.5 text-xs text-gray-500">
          Số liệu chính thức theo tháng của Mỹ (BLS) và EU (Eurostat). Đây là chỉ số, không phải giá/tấn: xem mức tăng
          giảm theo tháng và theo năm.
        </p>
      </header>
      <div className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-5">
        {(indices ?? Array.from({ length: 5 }, () => null)).map((ix, i) =>
          ix ? (
            <div key={ix.id} className="bg-panel p-4">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-wide text-gray-500">
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-semibold text-gray-300">{ix.region}</span>
                {ix.source} · {monthLabel(ix.latest.period)}
              </div>
              <div className="mt-2 font-medium text-gray-100">{ix.name}</div>
              <div className="text-xs text-gray-500">{ix.desc}</div>
              <div className="mt-3 flex items-baseline justify-between gap-2 tabular-nums">
                <span className="text-xl font-bold text-white">{nf1.format(ix.latest.value)}</span>
                <span className="text-right text-xs">
                  <span className={`block font-medium ${tone(ix.mom)}`}>{pct(ix.mom)} so tháng trước</span>
                  <span className={`block ${tone(ix.yoy)}`}>{pct(ix.yoy)} so cùng kỳ</span>
                </span>
              </div>
              <div className="mt-2">
                <Sparkline data={ix.history} up={(ix.yoy ?? ix.mom ?? 0) >= 0} />
              </div>
              <div className="text-[10px] text-gray-600">24 tháng gần nhất · {ix.base}</div>
            </div>
          ) : (
            <div key={i} className="bg-panel p-4">
              <div className="h-3 w-24 animate-pulse rounded bg-white/10" />
              <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-white/10" />
              <div className="mt-4 h-6 w-1/2 animate-pulse rounded bg-white/10" />
              <div className="mt-3 h-12 animate-pulse rounded bg-white/5" />
            </div>
          ),
        )}
      </div>
    </section>
  );
}
