import type { Board, BoardRow } from "./board";
import { GROUP_LABEL, type Group } from "./products";
import { vnDisplay } from "./time";

const nf = (digits: number) =>
  new Intl.NumberFormat("vi-VN", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const fmtPrice = (row: Pick<BoardRow, "price" | "product">, v = row.price) =>
  nf(row.product.currency === "USD" ? 2 : 0).format(v);
export const fmtVnd = (v: number) => nf(0).format(Math.round(v));
export const fmtPct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${nf(2).format(Math.abs(v))}%`;
export const fmtChange = (row: BoardRow) =>
  `${row.change > 0 ? "+" : row.change < 0 ? "−" : ""}${fmtPrice(row, Math.abs(row.change))}`;

const icon = (v: number) => (v > 0 ? "🟢" : v < 0 ? "🔴" : "🟡");

function rowLine(r: BoardRow) {
  const main = `${icon(r.change)} <b>${r.product.code}</b> ${fmtPrice(r)} ${r.product.currency}  ${fmtPct(r.changePct)}`;
  const vnd = r.vndPerKg !== null ? `≈ ${fmtVnd(r.vndPerKg)} đ/kg` : `≈ ${fmtVnd(r.vnd)} đ/thùng`;
  return `${main}\n      ${vnd}`;
}

export function buildMessage(title: string, board: Board, siteUrl?: string, note?: string) {
  const lines: string[] = [`📊 <b>${title}</b>`, `🕒 ${vnDisplay()} (giờ VN)`];
  if (note) lines.push("", `<i>${note}</i>`);
  for (const group of ["resin", "feedstock", "oil"] as Group[]) {
    const rows = board.rows.filter((r) => r.product.group === group);
    if (!rows.length) continue;
    const unit = group === "oil" ? "USD/thùng" : "CNY/tấn, sàn Trung Quốc";
    lines.push("", `<b>${GROUP_LABEL[group]}</b> <i>(${unit})</i>`, ...rows.map(rowLine));
  }
  lines.push(
    "",
    `💱 1 CNY = ${fmtVnd(board.fx.CNY)} đ · 1 USD = ${fmtVnd(board.fx.USD)} đ`,
    `<i>Tỷ giá: ${board.fx.source}. % so với giá thanh toán phiên trước.</i>`,
  );
  if (siteUrl) lines.push(`🌐 ${siteUrl}`);
  return lines.join("\n");
}
