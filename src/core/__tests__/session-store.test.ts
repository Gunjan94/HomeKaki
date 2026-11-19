import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { selectCurrentMember, useSession } from '@/core/session/session-store';

describe('session store', () => {
  beforeEach(() => resetAllStores());

  it('starts in demo mode as the owner', () => {
    const s = useSession.getState();
    expect(s.demoMode).toBe(true);
    expect(selectCurrentMember(s)?.role).toBe('owner');
  });

  it('switches to the helper view', () => {
    useSession.getState().switchMember(DEMO_IDS.helper);
    expect(selectCurrentMember(useSession.getState())?.role).toBe('helper');
  });

  it('ignores unknown members', () => {
    useSession.getState().switchMember('nope');
    expect(useSession.getState().currentMemberId).toBe(DEMO_IDS.owner);
  });

  it('changes language immutably', () => {
    const before = useSession.getState().members;
    useSession.getState().setLanguage(DEMO_IDS.helper, 'my');
    const after = useSession.getState().members;
    expect(after).not.toBe(before);
    expect(after.find((m) => m.id === DEMO_IDS.helper)?.language).toBe('my');
    expect(before.find((m) => m.id === DEMO_IDS.helper)?.language).toBe('id');
  });

  it('never removes the owner', () => {
    useSession.getState().removeMember(DEMO_IDS.owner);
    expect(useSession.getState().members.some((m) => m.id === DEMO_IDS.owner)).toBe(true);
  });

  it('removes other members', () => {
    useSession.getState().removeMember(DEMO_IDS.family);
    expect(useSession.getState().members.some((m) => m.id === DEMO_IDS.family)).toBe(false);
  });
});
