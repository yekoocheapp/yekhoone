// Lightweight in-memory typing indicator store with automatic TTL expiry & bounded size (no DB write overhead per keystroke)

const TYPING_TTL_MS = 5000;
const MAX_TYPING_ENTRIES = 10_000;

type TypingMap = Map<string, number>; // key: `${conversationId}:${userId}` -> expiresAt ms

const globalForTyping = globalThis as unknown as {
  __yekhooneChatTyping?: TypingMap;
  __yekhooneChatTypingCleanupStarted?: boolean;
};

function getStore(): TypingMap {
  if (!globalForTyping.__yekhooneChatTyping) {
    globalForTyping.__yekhooneChatTyping = new Map<string, number>();
  }
  if (!globalForTyping.__yekhooneChatTypingCleanupStarted && typeof setInterval !== "undefined") {
    globalForTyping.__yekhooneChatTypingCleanupStarted = true;
    const timer = setInterval(() => {
      const store = globalForTyping.__yekhooneChatTyping;
      if (!store || store.size === 0) return;
      const now = Date.now();
      for (const [k, exp] of store.entries()) {
        if (exp <= now) store.delete(k);
      }
    }, 60_000);
    if (timer && typeof timer.unref === "function") {
      timer.unref();
    }
  }
  return globalForTyping.__yekhooneChatTyping;
}

export function setUserTyping(conversationId: string, userId: string, isTyping: boolean): void {
  const store = getStore();
  const key = `${conversationId}:${userId}`;
  if (isTyping) {
    const now = Date.now();
    if (store.size >= MAX_TYPING_ENTRIES) {
      for (const [k, exp] of store.entries()) {
        if (exp <= now) store.delete(k);
      }
      while (store.size >= MAX_TYPING_ENTRIES) {
        const oldest = store.keys().next().value;
        if (!oldest) break;
        store.delete(oldest);
      }
    }
    store.set(key, now + TYPING_TTL_MS);
  } else {
    store.delete(key);
  }
}

export function isUserTyping(conversationId: string, userId: string): boolean {
  const store = getStore();
  const key = `${conversationId}:${userId}`;
  const expiresAt = store.get(key);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    store.delete(key);
    return false;
  }
  return true;
}

export function getChatTypingStoreStats(): { keys: number; maxKeys: number } {
  const store = globalForTyping.__yekhooneChatTyping;
  return { keys: store ? store.size : 0, maxKeys: MAX_TYPING_ENTRIES };
}
