import WebSocket from "ws";

export const globalUserSockets = new Map<number, Set<WebSocket>>();

export function broadcastToUser(userId: number, data: object): void {
  const sockets = globalUserSockets.get(userId);
  if (!sockets) return;
  const payload = JSON.stringify(data);
  sockets.forEach((ws) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(payload);
  });
}

export function registerUserSocket(userId: number, ws: WebSocket): void {
  if (!globalUserSockets.has(userId)) globalUserSockets.set(userId, new Set());
  globalUserSockets.get(userId)!.add(ws);
}

export function unregisterUserSocket(userId: number, ws: WebSocket): void {
  const sockets = globalUserSockets.get(userId);
  if (!sockets) return;
  sockets.delete(ws);
  if (sockets.size === 0) globalUserSockets.delete(userId);
}

// Module-level WebSocket server ref for broadcasting to all clients
let _globalWss: any = null;
export function setGlobalWss(wss: any): void { _globalWss = wss; }
export function getGlobalWss(): any { return _globalWss; }
