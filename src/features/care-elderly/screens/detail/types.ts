export type Segment = 'overview' | 'schedule' | 'log' | 'profile';
export const SEGMENTS: readonly Segment[] = ['overview', 'schedule', 'log', 'profile'];

export function isSegment(value: unknown): value is Segment {
  return typeof value === 'string' && (SEGMENTS as readonly string[]).includes(value);
}
