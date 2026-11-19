import { ROLES } from '@/core/session/types';
import { NEVER_COLLECTED, PRIVACY_TOPICS, topicsVisibleTo, whoCanSee } from '../domain/privacy';

describe('privacy statement', () => {
  it('states that location and hidden monitoring are never collected', () => {
    expect(NEVER_COLLECTED).toEqual(expect.arrayContaining(['location', 'hiddenMonitoring']));
  });

  it('keeps the helper private notes visible only to the helper', () => {
    expect(whoCanSee('privateNotes')).toEqual(['helper']);
  });

  it('shares household data with every member including the viewer', () => {
    expect(whoCanSee('tasks')).toEqual(ROLES);
  });

  it('gives each role a non-empty list of visible topics', () => {
    for (const role of ROLES) expect(topicsVisibleTo(role).length).toBeGreaterThan(0);
    expect(topicsVisibleTo('viewer')).not.toContain('privateNotes');
    expect(topicsVisibleTo('helper')).toContain('privateNotes');
  });

  it('has unique topic ids', () => {
    const ids = PRIVACY_TOPICS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
