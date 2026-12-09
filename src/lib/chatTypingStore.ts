// Lightweight in-memory typing indicator store with automatic TTL expiry (no DB write overhead per keystroke)

const TYPING_TTL_MS = 5000;

type TypingMap = Map<string, number>; // key: `${conversationId}:${userId}` -> expiresAt ms

const globalForTyping = globalThis as unknown as {
  __yekhooneChatTyping?: TypingMap;
};

function getStore(): TypingMap {
  if (!globalForTyping.__yekhooneChatTyping) {
    globalForTyping.__yekhooneChatTyping = new Map<string, number>();
  }
  return globalForTyping.__yekhooneChatTyping;
}

export function setUserTyping(conversationId: string, userId: string, isTyping: boolean): void {
  const store = getStore();
  const key = `${conversationId}:${userId}`;
  if (isTyping) {
    store.set(key, Date.now() + TYPING_TTL_MS);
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
