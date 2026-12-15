const api = (method: string) => `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`;

export async function tg<T = unknown>(method: string, body: Record<string, unknown>): Promise<T> {
  if (!process.env.TELEGRAM_BOT_TOKEN) throw new Error("Chưa cấu hình TELEGRAM_BOT_TOKEN");
  const res = await fetch(api(method), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  const json = (await res.json()) as { ok: boolean; result?: T; description?: string; error_code?: number };
  if (!json.ok) {
    const err = new Error(json.description ?? `Telegram lỗi ${res.status}`) as Error & { code?: number };
    err.code = json.error_code;
    throw err;
  }
  return json.result as T;
}

export const sendMessage = (chatId: string | number, text: string) =>
  tg("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", link_preview_options: { is_disabled: true } });

export function fixedChatIds(): string[] {
  return (process.env.TELEGRAM_CHAT_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export interface BroadcastResult {
  sent: number;
  failed: { chatId: string; error: string; code?: number }[];
}

/** Gửi cho tất cả người nhận, song song theo lô nhỏ để nhanh mà không vượt giới hạn của Telegram (~30 tin/giây) */
export async function broadcast(chatIds: string[], text: string): Promise<BroadcastResult> {
  const result: BroadcastResult = { sent: 0, failed: [] };
  const unique = [...new Set(chatIds)];
  for (let i = 0; i < unique.length; i += 20) {
    const batch = unique.slice(i, i + 20);
    await Promise.all(
      batch.map(async (chatId) => {
        try {
          await sendMessage(chatId, text);
          result.sent++;
        } catch (e) {
          const err = e as Error & { code?: number };
          result.failed.push({ chatId, error: err.message, code: err.code });
        }
      }),
    );
    if (i + 20 < unique.length) await new Promise((r) => setTimeout(r, 1100));
  }
  return result;
}
