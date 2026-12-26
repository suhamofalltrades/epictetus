import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export const hosted = !("__TAURI_INTERNALS__" in window);
export type ServerConfig = {
  backup?: { url: string; provider: string; model: string };
  url: string;
  model: string;
  provider: string;
};
type Packet = { payload: { event: string; data: any } };
type Listener = (p: Packet) => void;
let socket: WebSocket | undefined;
let pending: Packet[] = [];
let receiver: Listener | undefined;

export function unlock(
  token: string,
  ready: (config: ServerConfig) => void,
  closed: (reason: string) => void,
) {
  const url = new URL("/session", location.href);
  url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const ws = new WebSocket(url);
  socket = ws;
  pending = [];
  let signedIn = false;
  ws.onopen = () => {
    ws.send(token.trim());
    token = "";
  };
  ws.onmessage = (event) => {
    const payload = JSON.parse(event.data);
    if (payload.event === "session") {
      signedIn = true;
      ready(payload.data);
    } else if (receiver) receiver({ payload });
    else pending.push({ payload });
  };
  ws.onclose = (event) => {
    if (ws !== socket) return;
    socket = undefined;
    receiver = undefined;
    pending = [];
    closed(
      event.code === 4001
        ? "Invalid access token."
        : event.code === 1000
          ? ""
          : signedIn
            ? "Connection lost. Sign in again to reconnect."
            : "Cannot reach the server. Check your connection.",
    );
  };
}

export function subscribe(handler: Listener) {
  if (!hosted) return listen<Packet["payload"]>("backend", handler);
  receiver = handler;
  pending.forEach(handler);
  pending = [];
  return Promise.resolve(() => {
    if (receiver === handler) receiver = undefined;
  });
}
export async function request(message: object) {
  if (!hosted) return invoke("request", { message });
  if (socket?.readyState !== WebSocket.OPEN)
    throw Error("Server disconnected.");
  socket.send(JSON.stringify(message));
}
export function lock() {
  socket?.close(1000);
}
export async function exportTheme(text: string) {
  if (!hosted) return invoke("export_theme", { text });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([text], { type: "application/json" }),
  );
  link.download = "epictetus.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
