import type { Undo } from "@/lib/undo";

export type NoticeTone = "success" | "error";
export type Notice = { message: string; tone?: NoticeTone; undo?: Undo | null; /** Corre cuando el aviso se va, salvo si se deshizo. */ then?: () => void };

let listener: ((notice: Notice) => void) | null = null;
let waiting: Notice | null = null;

/** Muestra un aviso al centro, desde cualquier parte. Con `undo` ofrece «Deshacer». */
export function notify(notice: Notice) {
  if (listener) listener(notice);
  else waiting = notice;
}

/** Lo usa NoticeHost. Lo que se pidió antes de que cargara sale apenas se conecta. */
export function listenNotices(show: (notice: Notice) => void): () => void {
  listener = show;
  if (waiting) show(waiting);
  waiting = null;
  return () => {
    if (listener === show) listener = null;
  };
}
