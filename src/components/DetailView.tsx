"use client";

import type { BoardRow } from "@/lib/board";
import { fmtChange, fmtPct, fmtPrice, fmtVnd } from "@/lib/format";
import { GROUP_LABEL, type Group } from "@/lib/products";
import PriceChart from "./PriceChart";

const tone = (v: number) => (v > 0 ? "text-up" : v < 0 ? "text-down" : "text-flat");
const arrow = (v: number) => (v > 0 ? "▲" : v < 0 ? "▼" : "■");
const fmtTime = (t: string) => `${t.slice(0, 2)}:${t.slice(2, 4)}:${t.slice(4, 6)}`;

function Stat({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <div className="rounded-lg bg-black/25 px-3 py-2.5">
      <div className="text-[11px] uppercase tracking-wide text-gray-500">{label}</div>
      <div className={`mt-0.5 font-semibold tabular-nums ${className || "text-gray-100"}`}>{value}</div>
    </div>
  );
}

/** Thanh biên độ trong ngày: vị trí giá hiện tại giữa thấp nhất và cao nhất */
function DayRange({ row }: { row: BoardRow }) {
  const span = row.high - row.low;
  const pos = span > 0 ? Math.min(100, Math.max(0, ((row.price - row.low) / span) * 100)) : 50;
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-xs text-gray-500">
        <span>Thấp {fmtPrice(row, row.low)}</span>
        <span>Biên độ trong ngày</span>
        <span>Cao {fmtPrice(row, row.high)}</span>
      </div>
      <div className="relative h-1.5 rounded-full bg-gradient-to-r from-down/60 via-flat/50 to-up/60">
        <span
          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0b0f17] bg-white shadow"
          style={{ left: `${pos}%` }}
        />
      </div>
    </div>
  );
}

function Watchlist({
  rows,
  selected,
  flash,
  onSelect,
}: {
  rows: BoardRow[];
  selected: string;
  flash: Record<string, "up" | "down">;
  onSelect: (code: string) => void;
}) {
  return (
    <aside className="animate-slide-left overflow-hidden rounded-xl border border-line bg-panel lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
      {(["resin", "feedstock", "oil"] as Group[]).map((group) => {
        const list = rows.filter((r) => r.product.group === group);
        if (!list.length) return null;
        return (
          <div key={group}>
            <h3 className="sticky top-0 z-10 border-b border-line bg-panel px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
              {GROUP_LABEL[group]}
            </h3>
            <ul>
              {list.map((r) => {
                const active = r.code === selected;
                return (
                  <li key={r.code}>
                    <button
                      onClick={() => onSelect(r.code)}
                      className={`flex w-full items-center justify-between gap-3 border-l-2 px-4 py-2.5 text-left text-sm transition ${
                        active ? "border-amber-400 bg-white/[0.06]" : "border-transparent hover:bg-white/[0.03]"
                      } ${flash[r.code] ? `flash-${flash[r.code]}` : ""}`}
                    >
                      <span className="min-w-0">
                        <span className="block font-semibold text-white">{r.product.code}</span>
                        <span className="block truncate text-xs text-gray-500">{r.product.name}</span>
                      </span>
                      <span className="shrink-0 text-right tabular-nums">
                        <span className={`block font-semibold ${tone(r.change)}`}>{fmtPrice(r)}</span>
                        <span className={`block text-xs ${tone(r.change)}`}>{fmtPct(r.changePct)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </aside>
  );
}

export default function DetailView({
  row,
  rows,
  flash,
  onBack,
  onSelect,
}: {
  row: BoardRow;
  rows: BoardRow[];
  flash: Record<string, "up" | "down">;
  onBack: () => void;
  onSelect: (code: string) => void;
}) {
  const p = row.product;
  const perKg = row.vndPerKg !== null;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section key={row.code} className="animate-fade-up min-w-0 rounded-xl border border-line bg-panel p-4 sm:p-6">
        <button
          onClick={onBack}
          className="mb-4 inline-flex items-center gap-2 rounded-lg bg-white/5 px-3 py-1.5 text-sm text-gray-300 transition hover:bg-white/10 hover:text-white"
        >
          <span aria-hidden>←</span> Quay lại bảng giá
        </button>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <span className="rounded bg-white/10 px-2 py-0.5 font-semibold text-white">{p.code}</span>
              <span>
                {p.exchange} · {GROUP_LABEL[p.group]}
              </span>
            </div>
            <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">{p.name}</h2>
            <p className="text-sm text-gray-500">{p.desc}</p>
          </div>
          <div className="text-right">
            <div className={`text-4xl font-bold tabular-nums sm:text-5xl ${tone(row.change)}`}>
              {fmtPrice(row)}
              <span className="ml-2 text-base font-normal text-gray-500">{p.unit}</span>
            </div>
            <div className={`mt-1 text-lg font-medium tabular-nums ${tone(row.change)}`}>
              {arrow(row.change)} {fmtChange(row)} ({fmtPct(row.changePct)})
            </div>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3">
          <div className="text-xs uppercase tracking-wide text-amber-300/70">Quy đổi sang VND</div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-6 gap-y-1 tabular-nums">
            <span className="text-2xl font-bold text-amber-300">
              {fmtVnd(perKg ? row.vndPerKg! : row.vnd)} <span className="text-base font-medium">{perKg ? "đ/kg" : "đ/thùng"}</span>
            </span>
            {perKg && <span className="text-gray-300">{fmtVnd(row.vnd)} đ/tấn</span>}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Stat label="Mở cửa" value={fmtPrice(row, row.open)} />
          <Stat label="Cao nhất" value={fmtPrice(row, row.high)} className="text-up" />
          <Stat label="Thấp nhất" value={fmtPrice(row, row.low)} className="text-down" />
          <Stat label={p.currency === "CNY" ? "Giá TT phiên trước" : "Đóng cửa hôm trước"} value={fmtPrice(row, row.prev)} />
          <Stat label="Khối lượng" value={new Intl.NumberFormat("vi-VN").format(row.volume)} />
          <Stat label="Cập nhật" value={`${row.date.slice(8, 10)}/${row.date.slice(5, 7)} ${fmtTime(row.time)}`} />
        </div>

        <div className="mt-5">
          <DayRange row={row} />
        </div>

        <div className="mt-6 h-[420px] sm:h-[480px]">
          <PriceChart product={p} />
        </div>
      </section>

      <Watchlist rows={rows} selected={row.code} flash={flash} onSelect={onSelect} />
    </div>
  );
}
