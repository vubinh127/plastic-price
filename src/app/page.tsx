import BoardView from "@/components/BoardView";
import { getBoardResilient, type Board } from "@/lib/board";
import { EVENTS } from "@/lib/schedule";

export const dynamic = "force-dynamic";

/** Chờ giá tối đa 2,5 giây. Nguồn chậm (Sina bị chặn, ZCE phản hồi lâu) thì hiện trang trước, trình duyệt tải giá sau */
const FIRST_PAINT_MS = 2500;

export default async function Home() {
  const initial: Board | null = await Promise.race([
    getBoardResilient().catch(() => null),
    new Promise<null>((r) => setTimeout(() => r(null), FIRST_PAINT_MS)),
  ]);
  const schedule = EVENTS.map((e) => ({ vn: e.vn, cst: e.cst, label: e.label }));
  return <BoardView initial={initial} schedule={schedule} />;
}
