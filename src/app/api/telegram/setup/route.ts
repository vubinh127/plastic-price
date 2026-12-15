import { isAuthorized } from "@/lib/auth";
import { tg } from "@/lib/telegram";

export const dynamic = "force-dynamic";

/** Mở 1 lần sau khi deploy: /api/telegram/setup?key=CRON_SECRET */
export async function GET(req: Request) {
  if (!isAuthorized(req)) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  if (!process.env.TELEGRAM_WEBHOOK_SECRET) {
    return Response.json({ ok: false, error: "Chưa cấu hình TELEGRAM_WEBHOOK_SECRET" }, { status: 500 });
  }
  const origin = new URL(req.url).origin;
  try {
    await tg("setWebhook", {
      url: `${origin}/api/telegram`,
      secret_token: process.env.TELEGRAM_WEBHOOK_SECRET,
      allowed_updates: ["message", "channel_post"],
      drop_pending_updates: true,
    });
    await tg("setMyCommands", {
      commands: [
        { command: "start", description: "Đăng ký nhận thông báo giá" },
        { command: "gianhua", description: "Cập nhật bảng giá nhựa mới nhất" },
        { command: "news", description: "3 tin mới nhất về thị trường nhựa" },
        { command: "stop", description: "Huỷ đăng ký" },
      ],
    });
    const me = await tg<{ username: string }>("getMe", {});
    return Response.json({ ok: true, webhook: `${origin}/api/telegram`, bot: `@${me.username}` });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
