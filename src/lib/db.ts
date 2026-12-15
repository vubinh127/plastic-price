import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

export function hasDb() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function db(): SupabaseClient {
  if (!hasDb()) throw new Error("Chưa cấu hình SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY");
  client ??= createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
  return client;
}

export async function listSubscribers(): Promise<string[]> {
  const { data, error } = await db().from("subscribers").select("chat_id");
  if (error) throw error;
  return (data ?? []).map((r) => String(r.chat_id));
}

export async function addSubscriber(chatId: number, name: string) {
  const { error } = await db().from("subscribers").upsert({ chat_id: chatId, name });
  if (error) throw error;
}

export async function removeSubscriber(chatId: number | string) {
  const { error } = await db().from("subscribers").delete().eq("chat_id", chatId);
  if (error) throw error;
}

export async function getAlert(key: string) {
  const { data, error } = await db().from("alerts").select("status").eq("event_key", key).maybeSingle();
  if (error) throw error;
  return data as { status: string } | null;
}

/** Giữ chỗ cho một lần báo. Trả về false nếu đã có lần gọi khác giữ chỗ trước (tránh gửi trùng). */
export async function claimAlert(key: string, event: string, status = "sending"): Promise<boolean> {
  const { error } = await db().from("alerts").insert({ event_key: key, event, status });
  if (!error) return true;
  if (error.code === "23505") return false; // trùng khoá chính
  throw error;
}

export async function finishAlert(key: string, message: string, data: unknown) {
  const { error } = await db().from("alerts").update({ status: "sent", message, data }).eq("event_key", key);
  if (error) throw error;
}

export async function releaseAlert(key: string) {
  await db().from("alerts").delete().eq("event_key", key);
}

export async function recentAlerts(limit = 8) {
  const { data, error } = await db()
    .from("alerts")
    .select("event_key, event, message, created_at")
    .eq("status", "sent")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}
