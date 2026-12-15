/** Giờ Việt Nam = UTC+7, giờ Bắc Kinh = UTC+8, cả hai không có giờ mùa hè */

export interface ZonedParts {
  date: string; // YYYY-MM-DD
  hhmm: string; // HH:MM
  hhmmss: string; // HHMMSS
  minutes: number; // phút kể từ 00:00
  seconds: number;
  weekday: number; // 0 = Chủ nhật
}

function zoned(offsetHours: number, now = new Date()): ZonedParts {
  const d = new Date(now.getTime() + offsetHours * 3600_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  const h = d.getUTCHours();
  const m = d.getUTCMinutes();
  const s = d.getUTCSeconds();
  return {
    date: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
    hhmm: `${pad(h)}:${pad(m)}`,
    hhmmss: `${pad(h)}${pad(m)}${pad(s)}`,
    minutes: h * 60 + m,
    seconds: s,
    weekday: d.getUTCDay(),
  };
}

export const vnNow = (now?: Date) => zoned(7, now);
export const cstNow = (now?: Date) => zoned(8, now);
export const vnDateString = () => vnNow().date;

export function vnDisplay(now = new Date()) {
  const v = vnNow(now);
  const [y, mo, d] = v.date.split("-");
  return `${v.hhmm} ${d}/${mo}/${y}`;
}
