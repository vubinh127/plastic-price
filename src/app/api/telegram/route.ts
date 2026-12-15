import { siteUrl } from "@/lib/auth";
import { getBoard, getBoardResilient } from "@/lib/board";
import { addSubscriber, hasDb, removeSubscriber } from "@/lib/db";
import { buildMessage, fmtPct, fmtPrice, fmtVnd } from "@/lib/format";
import { fetchNews } from "@/lib/news";
import { findProduct } from "@/lib/products";
import { EVENTS } from "@/lib/schedule";
import { sendMessage } from "@/lib/telegram";

export const dynamic = "force-dynamic";

interface TgChat {
  id: number;
  type: string;
  title?: string;
  first_name?: string;
  username?: string;
}
interface TgUpdate {
  message?: { text?: string; chat: TgChat; migrate_to_chat_id?: number };
  channel_post?: { text?: string; chat: TgChat };
}

const SCHEDULE = EVENTS.map((e) => `• ${e.vn}: ${e.label.toLowerCase()}`).join("\n");

const HELP = [
  "<b>Bot giá nhựa</b>",
  "",
  "/start: đăng ký nhận thông báo",
  "/stop: huỷ đăng ký",
  "/gianhua: cập nhật bảng giá nhựa mới nhất",
  "/gianhua PP: xem giá một mã (PP, LLDPE, PVC, PET, SM, PL, MEG, PTA, PX, BZ, BRENT, WTI)",
  "/news: 3 tin mới nhất về thị trường nhựa",
  "/id: xem ID của nhóm/chat này",
  "",
  "Lịch báo (giờ VN, thứ Hai đến thứ Sáu):",
  SCHEDULE,
].join("\n");

export async function POST(req: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret || req.headers.get("x-telegram-bot-api-secret-token") !== secret) {
    return new Response("unauthorized", { status: 401 });
  }

  const update = (await req.json()) as TgUpdate;

  // Nhóm thường được nâng lên supergroup: ID đổi, chuyển đăng ký sang ID mới
  const migrateTo = update.message?.migrate_to_chat_id;
  if (migrateTo && hasDb()) {
    const old = update.message!.chat;
    await removeSubscriber(old.id);
    await addSubscriber(migrateTo, old.title ?? String(migrateTo));
    return Response.json({ ok: true });
  }

  const msg = update.message ?? update.channel_post;
  const text = msg?.text?.trim();
  if (!msg || !text?.startsWith("/")) return Response.json({ ok: true });

  const chat = msg.chat;
  const [rawCmd, ...args] = text.split(/\s+/);
  const cmd = rawCmd.split("@")[0].toLowerCase();

  try {
    switch (cmd) {
      case "/start": {
        if (!hasDb()) throw new Error("Server chưa cấu hình Supabase");
        const name = chat.title ?? chat.username ?? chat.first_name ?? String(chat.id);
        await addSubscriber(chat.id, name);
        await sendMessage(chat.id, `✅ Đã đăng ký nhận thông báo giá nhựa.\n\n${HELP}`);
        break;
      }
      case "/stop": {
        if (hasDb()) await removeSubscriber(chat.id);
        await sendMessage(chat.id, "Đã huỷ đăng ký. Gõ /start để đăng ký lại.");
        break;
      }
      case "/id": {
        await sendMessage(
          chat.id,
          `ID của chat này: <code>${chat.id}</code>\n\nMuốn nhóm này luôn nhận thông báo, điền số trên vào biến <code>TELEGRAM_CHAT_IDS</code> trên Vercel rồi Redeploy. Hoặc chỉ cần gõ /start ở đây.`,
        );
        break;
      }
      case "/gianhua":
      case "/gia": {
        const product = args[0] ? findProduct(args[0]) : undefined;
        if (args[0] && !product) {
          await sendMessage(chat.id, `Không có mã "${args[0]}".\n\n${HELP}`);
          break;
        }
        const board = product ? await getBoard([product]) : await getBoardResilient();
        if (product && board.rows[0]) {
          const r = board.rows[0];
          const vnd = r.vndPerKg !== null ? `${fmtVnd(r.vndPerKg)} đ/kg` : `${fmtVnd(r.vnd)} đ/thùng`;
          await sendMessage(
            chat.id,
            [
              `<b>${r.product.name}</b> (${r.product.code}, sàn ${r.product.exchange})`,
              `Giá: <b>${fmtPrice(r)}</b> ${r.product.unit}  ${fmtPct(r.changePct)}`,
              `Mở ${fmtPrice(r, r.open)} · Cao ${fmtPrice(r, r.high)} · Thấp ${fmtPrice(r, r.low)}`,
              `Quy đổi: <b>${vnd}</b>`,
            ].join("\n"),
          );
        } else {
          await sendMessage(chat.id, buildMessage("GIÁ HIỆN TẠI", board, siteUrl()));
        }
        break;
      }
      case "/news": {
        const news = await fetchNews(3);
        if (!news.length) {
          await sendMessage(chat.id, "Chưa tìm thấy tin mới trong 14 ngày qua.");
          break;
        }
        const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        const date = (iso: string) =>
          new Date(iso).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit" });
        const body = news
          .map((n, i) => `${i + 1}. <a href="${esc(n.link)}">${esc(n.title)}</a>\n     <i>${esc(n.source)} · ${date(n.publishedAt)}</i>`)
          .join("\n\n");
        await sendMessage(chat.id, `📰 <b>TIN THỊ TRƯỜNG NHỰA</b>\n\n${body}`);
        break;
      }
      default:
        await sendMessage(chat.id, HELP);
    }
  } catch (e) {
    await sendMessage(chat.id, `⚠️ Lỗi: ${(e as Error).message}`).catch(() => {});
  }
  // Luôn trả 200 để Telegram không gửi lại update
  return Response.json({ ok: true });
}
