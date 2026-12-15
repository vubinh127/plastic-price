"use client";

import { useEffect, useState } from "react";
import type { NewsItem, NewsKind } from "@/lib/news";

const META: Record<NewsKind, { title: string; subtitle: string; flag: string }> = {
  intl: { title: "Tin quốc tế", subtitle: "Plastics News, ICIS, ChemOrbis, Argus, S&P Global…", flag: "🌐" },
  vn: { title: "Tin trong nước", subtitle: "Báo kinh tế, doanh nghiệp Việt Nam", flag: "🇻🇳" },
};

function timeAgo(iso: string) {
  const diff = Date.now() - Date.parse(iso);
  const h = Math.floor(diff / 3_600_000);
  if (h < 1) return "vừa xong";
  if (h < 24) return `${h} giờ trước`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} ngày trước`;
  return new Date(iso).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
}

function NewsColumn({ kind }: { kind: NewsKind }) {
  const [items, setItems] = useState<NewsItem[] | null>(null);
  const [more, setMore] = useState<string>("");
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch(`/api/news?kind=${kind}`)
      .then((r) => r.json())
      .then((j) => {
        setItems(j.items ?? []);
        setMore(j.more ?? "");
        setError(Boolean(j.error));
      })
      .catch(() => {
        setItems([]);
        setError(true);
      });
  }, [kind]);

  const meta = META[kind];

  return (
    <section className="flex flex-col rounded-xl border border-line bg-panel">
      <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-200">
            <span className="mr-1.5">{meta.flag}</span>
            {meta.title}
          </h2>
          <p className="mt-0.5 text-xs text-gray-500">{meta.subtitle}</p>
        </div>
      </header>

      <ol className="flex-1 divide-y divide-line/60">
        {items === null &&
          [0, 1, 2].map((i) => (
            <li key={i} className="px-4 py-3.5">
              <div className="h-4 w-11/12 animate-pulse rounded bg-white/10" />
              <div className="mt-2 h-4 w-2/3 animate-pulse rounded bg-white/10" />
              <div className="mt-2.5 h-3 w-1/3 animate-pulse rounded bg-white/5" />
            </li>
          ))}
        {items?.length === 0 && (
          <li className="px-4 py-6 text-center text-sm text-gray-500">
            {error ? "Không tải được tin tức lúc này." : "Chưa có tin mới."}
          </li>
        )}
        {items?.map((n, i) => (
          <li key={n.link}>
            <a
              href={n.link}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex gap-3 px-4 py-3.5 transition hover:bg-white/[0.03]"
            >
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-semibold text-gray-300">
                {i + 1}
              </span>
              <span className="min-w-0">
                <span className="line-clamp-2 font-medium leading-snug text-gray-100 group-hover:text-amber-300">
                  {n.title}
                </span>
                <span className="mt-1 block text-xs text-gray-500">
                  {n.source} · {timeAgo(n.publishedAt)}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ol>

      {more && (
        <a
          href={more}
          target="_blank"
          rel="noopener noreferrer"
          className="m-3 mt-1 rounded-lg bg-white/5 px-4 py-2 text-center text-sm text-gray-300 transition hover:bg-white/10 hover:text-white"
        >
          Xem thêm trên Google →
        </a>
      )}
    </section>
  );
}

export default function NewsSection() {
  return (
    <div className="mt-6 grid gap-6 md:grid-cols-2">
      <NewsColumn kind="intl" />
      <NewsColumn kind="vn" />
    </div>
  );
}
