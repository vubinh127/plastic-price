import type { Quote } from "./sina";
import { cstNow, vnNow } from "./time";

export type EventId = "day_open" | "day_close" | "night_open" | "night_close";

export interface MarketEvent {
  id: EventId;
  label: string;
  /** Giờ Việt Nam bắt đầu báo */
  vn: string;
  /** Giờ Bắc Kinh của sự kiện trên sàn */
  cst: string;
  /** Chờ thêm vài giây sau mốc giờ để sàn chốt giá cuối */
  delaySec: number;
  /** Sau mốc giờ, còn thử lại trong bao nhiêu phút */
  windowMin: number;
  /** Kiểm tra một mã đã có giá của sự kiện này chưa */
  ready: (q: Quote, todayCst: string) => boolean;
}

/**
 * Sàn Đại Liên (DCE) và Trịnh Châu (ZCE):
 *   phiên ngày 09:00–15:00, phiên đêm 21:00–23:00 (giờ Bắc Kinh), thứ Hai đến thứ Sáu
 */
export const EVENTS: MarketEvent[] = [
  {
    id: "day_open",
    label: "MỞ CỬA PHIÊN NGÀY",
    vn: "08:00",
    cst: "09:00",
    delaySec: 3,
    windowMin: 15,
    ready: (q, today) => q.date === today && q.time >= "090000" && q.time < "150500" && q.open > 0,
  },
  {
    id: "day_close",
    label: "ĐÓNG CỬA PHIÊN NGÀY",
    vn: "14:00",
    cst: "15:00",
    delaySec: 15,
    // Dài hơn: nếu Sina lỗi thì chờ file chính thức của sàn ZCE (công bố sau giờ đóng cửa)
    windowMin: 120,
    ready: (q, today) => q.date === today && q.time >= "145500" && q.time < "200000",
  },
  {
    id: "night_open",
    label: "MỞ CỬA PHIÊN ĐÊM",
    vn: "20:00",
    cst: "21:00",
    delaySec: 3,
    windowMin: 15,
    ready: (q, today) => q.date >= today && q.time >= "210000" && q.time < "233000",
  },
  {
    id: "night_close",
    label: "ĐÓNG CỬA PHIÊN ĐÊM",
    vn: "22:00",
    cst: "23:00",
    delaySec: 15,
    windowMin: 15,
    ready: (q, today) => q.date >= today && q.time >= "225500" && q.time < "233000",
  },
];

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** Sự kiện đang tới giờ báo (nếu có) và số phút đã trôi qua kể từ mốc giờ */
export function dueEvent(now = new Date()): { event: MarketEvent; minutesLate: number } | null {
  const vn = vnNow(now);
  for (const event of EVENTS) {
    const diff = vn.minutes - toMinutes(event.vn);
    if (diff >= 0 && diff <= event.windowMin) return { event, minutesLate: diff };
  }
  return null;
}

export function isTradingWeekday(now = new Date()) {
  const wd = cstNow(now).weekday;
  return wd >= 1 && wd <= 5;
}

export function eventKey(event: MarketEvent, now = new Date()) {
  return `${cstNow(now).date}:${event.id}`;
}

export function findEvent(id: string) {
  return EVENTS.find((e) => e.id === id);
}
