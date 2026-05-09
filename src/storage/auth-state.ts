let authenticated = false;
const listeners = new Set<(value: boolean) => void>();

export function setAuthenticated(value: boolean): void {
  authenticated = value;
  listeners.forEach((listener) => listener(authenticated));
}

export function getAuthenticated(): boolean {
  return authenticated;
}

export function subscribeAuth(listener: (value: boolean) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

