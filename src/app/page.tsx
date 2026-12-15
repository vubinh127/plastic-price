import BoardView from "@/components/BoardView";
import { getBoardResilient, type Board } from "@/lib/board";
import { EVENTS } from "@/lib/schedule";

export const dynamic = "force-dynamic";

export default async function Home() {
  let initial: Board | null = null;
  try {
    initial = await getBoardResilient();
  } catch {
    // client sẽ tự tải lại
  }
  const schedule = EVENTS.map((e) => ({ vn: e.vn, cst: e.cst, label: e.label }));
  return <BoardView initial={initial} schedule={schedule} />;
}
