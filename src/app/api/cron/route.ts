import { isAuthorized, siteUrl } from "@/lib/auth";
import { getBoard, zceBoard, type Board, type BoardRow } from "@/lib/board";
import {
  addSubscriber,
  claimAlert,
  finishAlert,
  getAlert,
  hasDb,
  listSubscribers,
  releaseAlert,
  removeSubscriber,
} from "@/lib/db";
import { buildMessage } from "@/lib/format";
import { CN_PRODUCTS } from "@/lib/products";
import { dueEvent, eventKey, findEvent, isTradingWeekday, type MarketEvent } from "@/lib/schedule";
import { broadcast, fixedChatIds } from "@/lib/telegram";
import { cstNow, vnNow } from "@/lib/time";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const POLL_MS = 4000;
/** cron-job.org (miễn phí) chỉ chờ phản hồi ~30 giây, nên mỗi lần gọi tối đa 25 giây. Chưa có giá thì phút sau gọi lại. */
const REQUEST_BUDGET_MS = 25000;

/**
 * cron-job.org gọi endpoint này mỗi phút trong các khung giờ báo.
 *   /api/cron?key=CRON_SECRET                         → tự xác định mốc giờ, gửi nếu tới giờ
 *   /api/cron?key=...&event=day_close&dry=1           → xem trước nội dung, không gửi
 *   /api/cron?key=...&event=day_close&force=1         → gửi thử ngay (không ghi lịch sử)
 */
export async function GET(req: Request) {
  try {
    return await handle(req);
  } catch (e) {
    const err = e as Error;
    console.error("cron error", err);
    return Response.json({ ok: false, error: err.message, stack: err.stack?.split("\n").slice(0, 4) }, { status: 500 });
  }
}

async function handle(req: Request) {
  const requestStart = Date.now();
  if (!isAuthorized(req)) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const params = new URL(req.url).searchParams;
  const dry = params.get("dry") === "1";
  const force = params.get("force") === "1";
  const manualId = params.get("event");

  let event: MarketEvent;
  let minutesLate = 0;
  if (manualId) {
    const found = findEvent(manualId);
    if (!found) return Response.json({ ok: false, error: "event không hợp lệ" }, { status: 400 });
    event = found;
  } else {
    const due = dueEvent();
    if (!due) return Response.json({ ok: true, status: "idle", vn: vnNow().hhmm });
    if (!isTradingWeekday()) return Response.json({ ok: true, status: "weekend" });
    event = due.event;
    minutesLate = due.minutesLate;
  }
  const manual = Boolean(manualId);
  const key = eventKey(event);

  if (!manual && !dry) {
    if (!hasDb()) return Response.json({ ok: false, error: "Chưa cấu hình Supabase" }, { status: 500 });
    const existing = await getAlert(key);
    if (existing) return Response.json({ ok: true, status: existing.status, key });
    // Chờ vài giây sau mốc giờ để sàn kịp chốt giá
    const sec = vnNow().seconds;
    if (minutesLate === 0 && sec < event.delaySec) await sleep((event.delaySec - sec) * 1000);
  }

  // Lấy giá, nếu sàn chưa có giá mới thì thử lại mỗi 5 giây
  const today = cstNow().date;
  let board: Board | null = null;
  let ready: BoardRow[] = [];
  let sourceError: string | null = null;
  let fallback = false;
  for (;;) {
    try {
      board = await getBoard();
      sourceError = null;
      const cnRows = board.rows.filter((r) => CN_PRODUCTS.includes(r.product));
      ready = force || dry ? cnRows : cnRows.filter((r) => event.ready(r, today));
      const all = ready.length === CN_PRODUCTS.length;
      // Có mã chưa có giá (mã đó không có phiên đêm, ít giao dịch...): đợi ~18 giây rồi gửi các mã đã có
      const waitedEnough = minutesLate >= 1 || Date.now() - requestStart >= 18000;
      if (all || (waitedEnough && ready.length * 2 >= CN_PRODUCTS.length) || (minutesLate >= 2 && ready.length > 0)) break;
    } catch (e) {
      sourceError = (e as Error).message;
      // Nguồn chính lỗi: với thông báo đóng cửa phiên ngày, dùng file chính thức của sàn ZCE
      if (event.id === "day_close" && (manual || dry || minutesLate >= 3)) {
        // Báo thật chỉ dùng giá hôm nay; gửi thử/xem trước thì lấy ngày gần nhất đã có dữ liệu
        const zb = await (manual || dry ? zceBoard() : zceBoard(today)).catch(() => null);
        if (zb) {
          board = zb;
          ready = zb.rows;
          fallback = true;
          break;
        }
      }
    }
    if (manual || Date.now() - requestStart + POLL_MS > REQUEST_BUDGET_MS) {
      if (!manual && minutesLate >= event.windowMin && ready.length === 0) {
        // Hết khung giờ mà không có giá: sàn nghỉ (lễ, Tết...) hoặc mọi nguồn đều lỗi
        await claimAlert(key, event.id, "skipped");
        return Response.json({ ok: true, status: "skipped", key, sourceError });
      }
      return Response.json({ ok: true, status: "waiting", key, ready: ready.length, total: CN_PRODUCTS.length, sourceError });
    }
    await sleep(POLL_MS);
  }
  if (!board) return Response.json({ ok: true, status: "waiting", key, sourceError });

  const oilRows = fallback ? [] : board.rows.filter((r) => r.product.group === "oil");
  const msgBoard = { ...board, rows: [...ready, ...oilRows] };
  const title = manual && !dry ? `${event.label} (gửi thử)` : event.label;
  const note = fallback
    ? `⚠️ Nguồn giá chính đang gián đoạn. Giá dưới đây là giá đóng cửa ngày ${ready[0]?.date.split("-").reverse().join("/")} lấy từ dữ liệu chính thức của sàn Trịnh Châu (ZCE); sàn Đại Liên (PP, PE, PVC, SM, MEG, Benzen) tạm chưa có.`
    : undefined;
  const text = buildMessage(title, msgBoard, siteUrl(), note);

  if (dry) return Response.json({ ok: true, status: "dry", key, text });

  if (!manual && !(await claimAlert(key, event.id))) {
    return Response.json({ ok: true, status: "already", key });
  }

  try {
    const fixed = fixedChatIds();
    const subs = hasDb() ? await listSubscribers() : [];
    const recipients = [...fixed, ...subs];
    if (recipients.length === 0) throw new Error("Chưa có ai nhận: nhắn /start cho bot hoặc đặt TELEGRAM_CHAT_IDS");

    const result = await broadcast(recipients, text);
    // Nhóm đổi ID (lên supergroup): cập nhật đăng ký sang ID mới
    for (const m of result.migrated) {
      if (subs.includes(m.from)) {
        await removeSubscriber(m.from);
        await addSubscriber(Number(m.to), m.to);
      }
    }
    // Bỏ những người đã chặn bot hoặc chat không còn tồn tại
    for (const f of result.failed) {
      if (!fixed.includes(f.chatId) && (f.code === 403 || f.code === 400)) await removeSubscriber(f.chatId);
    }
    if (result.sent === 0) throw new Error(`Gửi thất bại: ${result.failed.map((f) => f.error).join("; ")}`);

    if (!manual) {
      await finishAlert(key, text, {
        source: fallback ? "zce" : "sina",
        rows: msgBoard.rows.map(({ product, ...q }) => ({ ...q, name: product.name })),
        fx: board.fx,
      });
    }
    return Response.json({ ok: true, status: "sent", key, sent: result.sent, failed: result.failed.length });
  } catch (e) {
    // Gỡ giữ chỗ để lần gọi phút sau thử gửi lại
    if (!manual) await releaseAlert(key);
    return Response.json({ ok: false, error: (e as Error).message, key }, { status: 502 });
  }
}
