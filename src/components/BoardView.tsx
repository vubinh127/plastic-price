"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Board, BoardRow } from "@/lib/board";
import { fmtChange, fmtPct, fmtPrice, fmtVnd } from "@/lib/format";
import { GROUP_LABEL, type Group } from "@/lib/products";
import { cstNow } from "@/lib/time";
import DetailView from "./DetailView";
import IndicesSection from "./IndicesSection";
import NewsSection from "./NewsSection";

interface ScheduleItem {
  vn: string;
  cst: string;
  label: string;
}

interface AlertItem {
  event_key: string;
  message: string;
  created_at: string;
}

/** Giờ giao dịch DCE/ZCE (giờ Bắc Kinh) */
const SESSIONS: [string, string][] = [
  ["090000", "101500"],
  ["103000", "113000"],
  ["133000", "150000"],
  ["210000", "230000"],
];

function marketOpen(now = new Date()) {
  const c = cstNow(now);
  if (c.weekday === 0 || c.weekday === 6) return false;
  return SESSIONS.some(([a, b]) => c.hhmmss >= a && c.hhmmss < b);
}

const tone = (v: number) => (v > 0 ? "text-up" : v < 0 ? "text-down" : "text-flat");
const arrow = (v: number) => (v > 0 ? "▲" : v < 0 ? "▼" : "■");
const fmtTime = (t: string) => `${t.slice(0, 2)}:${t.slice(2, 4)}:${t.slice(4, 6)}`;

type Source = "auto" | "sina" | "zce";

const SOURCES: { id: Source; label: string; hint: string }[] = [
  { id: "auto", label: "Tự động", hint: "Sina thời gian thực, lỗi thì chuyển sang dữ liệu chính thức ZCE" },
  { id: "sina", label: "Sina", hint: "Giá thời gian thực, đủ 12 mã (nguồn không chính thức)" },
  { id: "zce", label: "ZCE chính thức", hint: "Giá đóng cửa từ sàn Trịnh Châu: PET, PTA, PX, Propylene" },
];

function stripHtml(s: string) {
  return s.replace(/<[^>]+>/g, "");
}

export default function BoardView({ initial, schedule }: { initial: Board | null; schedule: ScheduleItem[] }) {
  const [board, setBoard] = useState<Board | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<Record<string, "up" | "down">>({});
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [source, setSource] = useState<Source>("auto");
  const sourceRef = useRef<Source>("auto");
  const prev = useRef<Map<string, number>>(new Map(initial?.rows.map((r) => [r.code, r.price]) ?? []));

  // Mở màn hình chi tiết một mã; ghi vào URL (#PP) để nút Back của trình duyệt quay về được
  const openDetail = useCallback((code: string) => {
    setSelectedCode(code);
    if (location.hash !== `#${code}`) history.pushState({ code }, "", `#${code}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const closeDetail = useCallback(() => {
    setSelectedCode(null);
    if (location.hash) history.pushState(null, "", location.pathname + location.search);
  }, []);

  useEffect(() => {
    const fromHash = () => setSelectedCode(decodeURIComponent(location.hash.slice(1)) || null);
    fromHash();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeDetail();
    window.addEventListener("popstate", fromHash);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("popstate", fromHash);
      window.removeEventListener("keydown", onKey);
    };
  }, [closeDetail]);

  const changeSource = (next: Source) => {
    sourceRef.current = next;
    setSource(next);
    localStorage.setItem("source", next);
    prev.current = new Map(); // không nháy màu khi đổi nguồn
    setError(null);
    load();
  };

  // Nhớ nguồn người dùng đã chọn
  useEffect(() => {
    const saved = localStorage.getItem("source") as Source | null;
    if (saved && saved !== "auto" && SOURCES.some((s) => s.id === saved)) {
      sourceRef.current = saved;
      setSource(saved);
      prev.current = new Map();
      load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/quotes?source=${sourceRef.current}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Lỗi tải giá");
      const next = json as Board;
      const changed: Record<string, "up" | "down"> = {};
      for (const r of next.rows) {
        const old = prev.current.get(r.code);
        if (old !== undefined && old !== r.price) changed[r.code] = r.price > old ? "up" : "down";
        prev.current.set(r.code, r.price);
      }
      setFlash(changed);
      setBoard(next);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    if (!initial) load();
    fetch("/api/alerts")
      .then((r) => r.json())
      .then((j) => setAlerts(j.alerts ?? []))
      .catch(() => {});
  }, [initial, load]);

  // Trong giờ giao dịch tải lại mỗi 30 giây, ngoài giờ mỗi 5 phút
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const isOpen = marketOpen();
      setOpen(isOpen);
      timer = setTimeout(async () => {
        if (document.visibilityState === "visible") await load();
        tick();
      }, isOpen ? 30_000 : 300_000);
    };
    tick();
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  const selectedRow: BoardRow | null = board?.rows.find((r) => r.code === selectedCode) ?? null;

  const updated = board ? new Date(board.updatedAt).toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) : "";

  return (
    <main className="mx-auto max-w-7xl px-3 py-5 sm:px-6">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Bảng giá nhựa thế giới</h1>
          <p className="mt-1 text-sm text-gray-400">
            Giá hợp đồng tương lai sàn Đại Liên (DCE) và Trịnh Châu (ZCE), quy đổi sang VND
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <div className="flex items-center gap-1 rounded-full bg-gray-800 p-1" role="radiogroup" aria-label="Nguồn giá">
            <span className="pl-2 pr-1 text-xs text-gray-500">Nguồn</span>
            {SOURCES.map((s) => (
              <button
                key={s.id}
                role="radio"
                aria-checked={source === s.id}
                title={s.hint}
                onClick={() => source !== s.id && changeSource(s.id)}
                className={`rounded-full px-3 py-0.5 text-xs transition ${
                  source === s.id ? "bg-white/15 text-white" : "text-gray-400 hover:text-white"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 ${open ? "bg-up/15 text-up" : "bg-gray-800 text-gray-400"}`}
          >
            <span className={`h-2 w-2 rounded-full ${open ? "animate-pulse bg-up" : "bg-gray-500"}`} />
            {open ? "Đang giao dịch" : "Ngoài giờ giao dịch"}
          </span>
          {board && (
            <>
              <span className="rounded-full bg-gray-800 px-3 py-1 text-gray-300">
                1 CNY = <b className="text-white">{fmtVnd(board.fx.CNY)} đ</b>
              </span>
              <span className="rounded-full bg-gray-800 px-3 py-1 text-gray-300">
                1 USD = <b className="text-white">{fmtVnd(board.fx.USD)} đ</b>
              </span>
            </>
          )}
        </div>
      </header>

      {error && (
        <div className="mb-4 rounded-lg border border-down/40 bg-down/10 px-4 py-2 text-sm text-down">
          Không tải được giá mới: {error}. Đang hiển thị dữ liệu gần nhất.
        </div>
      )}

      {(board?.stale || board?.source === "zce") && !error && (
        <div className="mb-4 rounded-lg border border-flat/40 bg-flat/10 px-4 py-2 text-sm text-flat">
          {board.source === "zce" && !board.stale ? (
            <>
              Đang xem giá đóng cửa chính thức của sàn Trịnh Châu (ZCE) ngày{" "}
              {board.rows[0]?.date.split("-").reverse().join("/")}: chỉ gồm PET, PTA, PX, Propylene. Chọn nguồn
              &quot;Tự động&quot; để xem đủ các mã.
            </>
          ) : board.source === "zce" ? (
            <>
              Nguồn giá chính đang gián đoạn. Đang hiển thị giá đóng cửa chính thức của sàn Trịnh Châu (ZCE) ngày{" "}
              {board.rows[0]?.date.split("-").reverse().join("/")}. Trang sẽ tự cập nhật lại.
            </>
          ) : (
            <>
              Nguồn giá tạm thời không phản hồi, đang hiển thị giá lúc{" "}
              {new Date(board.updatedAt).toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}. Trang sẽ tự cập
              nhật lại.
            </>
          )}
        </div>
      )}

      {!board && !error && (
        <section className="mb-6 overflow-hidden rounded-xl border border-line bg-panel" aria-busy="true">
          <div className="flex items-center gap-3 border-b border-line px-4 py-2.5 text-sm text-gray-400">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-gray-600 border-t-gray-300" />
            Đang tải bảng giá…
          </div>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-center gap-6 border-b border-line/60 px-4 py-3.5 last:border-0">
              <div className="h-4 w-14 animate-pulse rounded bg-white/10" />
              <div className="h-4 flex-1 animate-pulse rounded bg-white/5" />
              <div className="h-4 w-20 animate-pulse rounded bg-white/10" />
              <div className="h-4 w-16 animate-pulse rounded bg-white/5" />
              <div className="h-4 w-24 animate-pulse rounded bg-amber-300/10" />
            </div>
          ))}
        </section>
      )}

      {board && selectedRow && (
        <DetailView row={selectedRow} rows={board.rows} flash={flash} onBack={closeDetail} onSelect={openDetail} />
      )}

      {board &&
        !selectedRow &&
        (["resin", "feedstock", "oil"] as Group[]).map((group) => {
          const rows = board.rows.filter((r) => r.product.group === group);
          if (!rows.length) return null;
          const isOil = group === "oil";
          return (
            <section key={group} className="mb-6 overflow-hidden rounded-xl border border-line bg-panel">
              <h2 className="border-b border-line px-4 py-2.5 text-sm font-semibold uppercase tracking-wide text-gray-300">
                {GROUP_LABEL[group]}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-right text-sm tabular-nums">
                  <thead className="text-xs uppercase text-gray-500">
                    <tr className="border-b border-line">
                      <th className="px-4 py-2 text-left font-medium">Mã</th>
                      <th className="px-3 py-2 text-left font-medium">Tên</th>
                      <th className="px-3 py-2 font-medium">Giá gốc</th>
                      <th className="px-3 py-2 font-medium">+/−</th>
                      <th className="px-3 py-2 font-medium">%</th>
                      <th className="hidden px-3 py-2 font-medium md:table-cell">Mở</th>
                      <th className="hidden px-3 py-2 font-medium md:table-cell">Cao</th>
                      <th className="hidden px-3 py-2 font-medium md:table-cell">Thấp</th>
                      <th className="px-3 py-2 font-medium text-amber-300/80">{isOil ? "VND/thùng" : "VND/kg"}</th>
                      <th className="hidden px-4 py-2 font-medium lg:table-cell">Cập nhật</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr
                        key={r.code}
                        onClick={() => openDetail(r.code)}
                        className={`cursor-pointer border-b border-line/60 last:border-0 hover:bg-white/[0.03] ${
                          flash[r.code] ? `flash-${flash[r.code]}` : ""
                        }`}
                      >
                        <td className="px-4 py-2.5 text-left font-bold text-white">{r.product.code}</td>
                        <td className="px-3 py-2.5 text-left">
                          <div className="text-gray-200">{r.product.name}</div>
                          <div className="text-xs text-gray-500">
                            {r.product.desc} · {r.product.exchange}
                          </div>
                        </td>
                        <td className={`px-3 py-2.5 text-base font-semibold ${tone(r.change)}`}>
                          {fmtPrice(r)}
                          <span className="ml-1 text-[10px] font-normal text-gray-500">{r.product.currency}</span>
                        </td>
                        <td className={`px-3 py-2.5 ${tone(r.change)}`}>{fmtChange(r)}</td>
                        <td className={`px-3 py-2.5 font-medium ${tone(r.change)}`}>
                          {arrow(r.change)} {fmtPct(r.changePct)}
                        </td>
                        <td className="hidden px-3 py-2.5 text-gray-300 md:table-cell">{fmtPrice(r, r.open)}</td>
                        <td className="hidden px-3 py-2.5 text-up/80 md:table-cell">{fmtPrice(r, r.high)}</td>
                        <td className="hidden px-3 py-2.5 text-down/80 md:table-cell">{fmtPrice(r, r.low)}</td>
                        <td className="px-3 py-2.5 text-base font-semibold text-amber-300">
                          {fmtVnd(r.vndPerKg ?? r.vnd)}
                        </td>
                        <td className="hidden px-4 py-2.5 text-xs text-gray-500 lg:table-cell">
                          {r.date.slice(8, 10)}/{r.date.slice(5, 7)} {fmtTime(r.time)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}

      {!selectedRow && (
      <div className="animate-fade-up grid gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-line bg-panel p-4">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-300">Lịch báo Telegram</h2>
          <ul className="space-y-2 text-sm">
            {schedule.map((s) => (
              <li key={s.vn} className="flex justify-between gap-3">
                <span className="text-gray-200">{s.label.charAt(0) + s.label.slice(1).toLowerCase()}</span>
                <span className="text-gray-400">
                  <b className="text-white">{s.vn}</b> giờ VN ({s.cst} Bắc Kinh)
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-gray-500">
            Thứ Hai đến thứ Sáu. Ngày sàn nghỉ lễ sẽ không có thông báo.
          </p>
        </section>

        <section className="rounded-xl border border-line bg-panel p-4">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-300">Thông báo gần nhất</h2>
          {alerts.length === 0 ? (
            <p className="text-sm text-gray-500">Chưa có thông báo nào.</p>
          ) : (
            <ul className="space-y-2">
              {alerts.map((a) => (
                <li key={a.event_key}>
                  <details className="rounded-lg bg-black/20 px-3 py-2 text-sm">
                    <summary className="cursor-pointer text-gray-200">
                      {stripHtml(a.message.split("\n")[0])}
                      <span className="ml-2 text-xs text-gray-500">
                        {new Date(a.created_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
                      </span>
                    </summary>
                    <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-gray-400">
                      {stripHtml(a.message)}
                    </pre>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      )}

      <IndicesSection />

      <NewsSection />

      <footer className="mt-6 space-y-1 text-xs text-gray-500">
        <p>
          Giá gốc tính theo hợp đồng kỳ hạn chính (liên tục), đã gồm thuế GTGT của Trung Quốc. % so với giá thanh toán
          phiên trước. Giá VND quy đổi theo tỷ giá {board?.fx.source ?? "…"}, chưa gồm thuế, phí vận chuyển và nhập
          khẩu.
        </p>
        <p>Cập nhật lúc {updated}. Bấm vào một mã để xem biểu đồ.</p>
      </footer>
    </main>
  );
}
