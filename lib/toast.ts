import { createStore } from "./store";

export type Toast = { id: number; message: string; undo?: () => void | Promise<void> };

export const toasts = createStore<{ current: Toast | null }>({ current: null });

let timer: ReturnType<typeof setTimeout> | undefined;
let nextId = 1;

export function toast(message: string, undo?: Toast["undo"]): void {
  clearTimeout(timer);
  const id = nextId++;
  toasts.set({ current: { id, message, undo } });
  timer = setTimeout(() => {
    if (toasts.get().current?.id === id) toasts.set({ current: null });
  }, 5000);
}

export function dismissToast(): void {
  clearTimeout(timer);
  toasts.set({ current: null });
}
