import { EventEmitter } from "node:events";
import type { AdminStreamEvent } from "../types";

const globalForBus = globalThis as unknown as {
  atelierAdminBus?: EventEmitter;
};

function getBus(): EventEmitter {
  if (!globalForBus.atelierAdminBus) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(100);
    globalForBus.atelierAdminBus = emitter;
  }
  return globalForBus.atelierAdminBus;
}

export function emitAdminEvent(event: AdminStreamEvent): void {
  getBus().emit("admin_update", event);
}

export function subscribeAdminEvents(
  listener: (event: AdminStreamEvent) => void
): () => void {
  const bus = getBus();
  bus.on("admin_update", listener);
  return () => {
    bus.off("admin_update", listener);
  };
}
