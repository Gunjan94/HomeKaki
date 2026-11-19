let counter = 0;

/** Collision-resistant id without native crypto (works in Expo Go and Jest). */
export function newId(prefix = 'id'): string {
  counter = (counter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${rand}`;
}
