export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');
  return trimmed.startsWith('+') ? `+${digits}` : digits;
}

export function telUrl(raw: string): string {
  return `tel:${normalizePhone(raw)}`;
}

/** Group Singapore numbers the way they are printed locally, so they are easy to read out. */
export function formatPhone(raw: string): string {
  const n = normalizePhone(raw);
  const local = (d: string) => `${d.slice(0, 4)} ${d.slice(4)}`;
  if (/^\+65\d{8}$/.test(n)) return `+65 ${local(n.slice(3))}`;
  if (/^\d{8}$/.test(n)) return local(n);
  if (/^1800\d{7}$/.test(n)) return `1800 ${n.slice(4, 7)} ${n.slice(7)}`;
  return n;
}
