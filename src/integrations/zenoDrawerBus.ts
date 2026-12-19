export interface ZenoDrawerEvent {
  isOpen: boolean;
  initialPrompt?: string;
}

type ZenoDrawerListener = (event: ZenoDrawerEvent) => void;

const listeners = new Set<ZenoDrawerListener>();
let currentOpen = false;

export function isMtsZenoDrawerOpen(): boolean {
  return currentOpen;
}

export function openMtsZenoDrawer(initialPrompt?: string): void {
  currentOpen = true;
  const trimmed = typeof initialPrompt === 'string' && initialPrompt.trim() ? initialPrompt.trim() : undefined;
  for (const listener of listeners) {
    try {
      listener({ isOpen: true, initialPrompt: trimmed });
    } catch {
      // Non-fatal subscriber error
    }
  }
}

export function closeMtsZenoDrawer(): void {
  currentOpen = false;
  for (const listener of listeners) {
    try {
      listener({ isOpen: false });
    } catch {
      // Non-fatal subscriber error
    }
  }
}

export function subscribeMtsZenoDrawer(listener: ZenoDrawerListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
