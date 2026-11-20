import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, Share } from 'react-native';

import { registerTaskCreator, type TaskDraft } from '@/core/contracts/tasks';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { i18n, initI18n } from '@/core/i18n';
import { selectCurrentMember, useSession } from '@/core/session/session-store';
import { useRest } from '@/features/rest/store';
import * as settingsServices from '@/features/settings/services';
import { HomeProfileScreen } from '../screens/HomeProfileScreen';
import { HouseholdScreen } from '../screens/HouseholdScreen';
import { InviteScreen } from '../screens/InviteScreen';
import { MemberScreen } from '../screens/MemberScreen';
import { MeScreen } from '../screens/MeScreen';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { SignInScreen } from '../screens/SignInScreen';
import { TourScreen } from '../screens/TourScreen';
import { EditProfileScreen } from '../screens/EditProfileScreen';
import { DEMO_INVITE_CODE, useHouseholdStore } from '../store';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) },
  Stack: { Screen: () => null },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));

const as = (id: string) => act(() => useSession.getState().switchMember(id));

// First render pays react-native's lazy module init (slow under --coverage); keep it out of test timeouts.
beforeAll(async () => {
  initI18n('en');
  await (await render(<HouseholdScreen />)).unmount();
}, 30_000);
beforeEach(() => {
  setClock(() => new Date('2026-11-19T02:00:00.000Z'));
  resetAllStores();
  initI18n('en');
  jest.clearAllMocks();
});
afterAll(() => resetClock());

describe('HouseholdScreen (family hub)', () => {
  it('shows the home, people, pending invites and owner links', async () => {
    await render(<HouseholdScreen />);
    expect(screen.getByText('Tan Family')).toBeTruthy();
    expect(screen.getByTestId(`member-${DEMO_IDS.helper}`)).toBeTruthy();
    expect(screen.getByText(/^Helper · /)).toBeTruthy();
    for (const id of ['rest', 'money', 'requests', 'pantry', 'culture', 'settings', 'privacy', 'help']) {
      expect(screen.getByTestId(`more-${id}`)).toBeTruthy();
    }
    await fireEvent.press(screen.getByTestId('more-rest'));
    expect(router.push).toHaveBeenCalledWith('/rest');
    await fireEvent.press(screen.getByTestId('household-home'));
    expect(router.push).toHaveBeenCalledWith('/household/profile');
    await fireEvent.press(screen.getByTestId('household-invite'));
    expect(router.push).toHaveBeenCalledWith('/household/invite');
    await fireEvent.press(screen.getByTestId('household-settings-button'));
    expect(router.push).toHaveBeenCalledWith('/settings');
  });

  it('opens a pending invite in a sheet and revokes it', async () => {
    await render(<HouseholdScreen />);
    await fireEvent.press(screen.getByTestId(`invite-${DEMO_INVITE_CODE}`));
    expect(screen.getByTestId('invite-sheet')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('invite-revoke'));
    expect(screen.queryByTestId(`invite-${DEMO_INVITE_CODE}`)).toBeNull();
  });

  it('hides invites from the viewer', async () => {
    await as(DEMO_IDS.viewer);
    await render(<HouseholdScreen />);
    expect(screen.queryByTestId('household-invite')).toBeNull();
    expect(screen.queryByTestId(`invite-${DEMO_INVITE_CODE}`)).toBeNull();
  });

  it('offers to create a household when there is none', async () => {
    await act(() => useSession.setState({ household: null, members: [], currentMemberId: null }));
    await render(<HouseholdScreen />);
    expect(screen.getByTestId('household-empty')).toBeTruthy();
    await fireEvent.press(screen.getByText('Create a new household'));
    expect(router.push).toHaveBeenCalledWith('/household/onboarding');
  });
});

describe('MeScreen (helper)', () => {
  it('shows her profile, next rest day and private links', async () => {
    await as(DEMO_IDS.helper);
    await render(<MeScreen />);
    expect(screen.getByTestId('me-profile')).toBeTruthy();
    expect(screen.getByTestId('me-next-rest')).toBeTruthy();
    for (const id of ['rest', 'notes', 'help', 'privacy', 'tour', 'settings']) {
      expect(screen.getByTestId(`more-${id}`)).toBeTruthy();
    }
    await fireEvent.press(screen.getByTestId('more-notes'));
    expect(router.push).toHaveBeenCalledWith('/settings/notes');
    await fireEvent.press(screen.getByTestId('me-language'));
    expect(router.push).toHaveBeenCalledWith('/settings/language');
  });

  it('lists a pending swap and upcoming leave under the next rest day', async () => {
    await as(DEMO_IDS.helper);
    await act(() => useRest.setState({
      proposals: [{ id: 'sw1', date: '2026-11-22', swapTo: '2026-11-25', status: 'pending', proposedBy: DEMO_IDS.helper, createdAt: '2026-11-19T00:00:00Z' }],
      leave: [{ id: 'lv1', type: 'home', from: '2026-12-14', to: '2026-12-27', status: 'approved', createdBy: DEMO_IDS.helper, createdAt: '2026-11-01T00:00:00Z' }],
    }));
    await render(<MeScreen />);
    expect(screen.getByTestId('me-swap-sw1')).toBeTruthy();
    expect(screen.getByText(/14 days/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('me-leave'));
    expect(router.push).toHaveBeenCalledWith('/rest/leave');
  });

  it('keeps private notes and the tour for the helper only', async () => {
    await render(<MeScreen />);
    expect(screen.queryByTestId('more-notes')).toBeNull();
    expect(screen.queryByTestId('more-tour')).toBeNull();
  });
});

describe('HomeProfileScreen', () => {
  it('shows the profile and lets the owner edit it', async () => {
    await render(<HomeProfileScreen />);
    expect(screen.getByTestId('household-care').props.accessibilityLabel).toContain('Elderly');
    await fireEvent.press(screen.getByTestId('household-edit'));
    expect(router.push).toHaveBeenCalledWith('/household/edit');
  });

  it('hides edit from the viewer', async () => {
    await as(DEMO_IDS.viewer);
    await render(<HomeProfileScreen />);
    expect(screen.queryByTestId('household-edit')).toBeNull();
  });

  it('shows an empty state without a household', async () => {
    await act(() => useSession.setState({ household: null, members: [], currentMemberId: null }));
    await render(<HomeProfileScreen />);
    expect(screen.getByTestId('household-empty')).toBeTruthy();
  });
});

describe('EditProfileScreen', () => {
  it('saves a valid profile and rejects an empty name', async () => {
    await render(<EditProfileScreen />);
    await fireEvent.changeText(screen.getByTestId('profile-name'), '');
    await fireEvent.press(screen.getByTestId('profile-save'));
    expect(screen.getByText('Please enter a name')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('profile-name'), 'Tan Home');
    await fireEvent.press(screen.getByTestId('home-condo'));
    await fireEvent.press(screen.getByTestId('care-pets'));
    await fireEvent.press(screen.getByTestId('profile-save'));
    expect(useSession.getState().household).toMatchObject({ name: 'Tan Home', homeType: 'condo', care: { pets: false } });
    expect(router.back).toHaveBeenCalled();
  });

  it('is blocked for co-employers, with the right message', async () => {
    await as(DEMO_IDS.coEmployer);
    await render(<EditProfileScreen />);
    expect(screen.queryByTestId('profile-save')).toBeNull();
    expect(screen.getByText('Only the owner can edit the household profile.')).toBeTruthy();
  });
});

describe('OnboardingScreen (A2 + A3)', () => {
  it('walks through the wizard and creates the household with starter tasks', async () => {
    let drafts: TaskDraft[] = [];
    registerTaskCreator((d) => {
      drafts = [...drafts, d];
      return `t${drafts.length}`;
    });
    await render(<OnboardingScreen />);
    await fireEvent.press(screen.getByTestId('wizard-next'));
    expect(screen.getAllByText('Please enter a name')).toHaveLength(2);
    await fireEvent.changeText(screen.getByTestId('profile-name'), 'Lim Family');
    await fireEvent.press(screen.getByTestId('home-landed'));
    await fireEvent.changeText(screen.getByTestId('owner-name'), 'Aisha');
    await fireEvent.press(screen.getByTestId('wizard-next'));

    await fireEvent.press(screen.getByTestId('culture-malayMuslim'));
    await fireEvent.press(screen.getByTestId('care-pets'));
    await fireEvent.press(screen.getByTestId('rest-0'));
    await fireEvent.press(screen.getByTestId('wizard-next'));

    await fireEvent.press(screen.getByTestId('add-member'));
    await fireEvent.press(screen.getByTestId('wizard-next'));
    expect(screen.getByText('Please enter a name')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('member-name-0'), 'Maria');
    await fireEvent.press(screen.getByTestId('member-lang-0-tl'));
    await fireEvent.press(screen.getByTestId('wizard-next'));

    expect(screen.getByTestId('starter-starter.petWalk')).toBeTruthy();
    expect(screen.getByTestId('starter-starter.garden')).toBeTruthy();
    expect(screen.queryByTestId('starter-starter.elderlyMeds')).toBeNull();
    await fireEvent.press(screen.getByTestId('starter-starter.garden'));
    await fireEvent.press(screen.getByTestId('wizard-finish'));
    expect(useSession.getState().household?.name).toBe('Tan Family');
    expect(screen.getByTestId('wizard-replace-warning')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('wizard-replace-confirm'));

    const s = useSession.getState();
    expect(s.household).toMatchObject({ name: 'Lim Family', homeType: 'landed', cultures: ['malayMuslim'], restDayOfWeek: 0, care: { pets: true, elderly: false } });
    expect(s.members.map((m) => [m.displayName, m.role, m.language])).toEqual([['Aisha', 'owner', 'en'], ['Maria', 'helper', 'tl']]);
    expect(drafts.some((d) => d.templateId === 'starter.garden')).toBe(false);
    expect(drafts.some((d) => d.templateId === 'starter.petWalk')).toBe(true);
    expect(drafts.every((d) => d.createdBy === selectCurrentMember(s)?.id)).toBe(true);
    expect(router.replace).toHaveBeenCalledWith('/household');
  });

  it('is blocked for anyone who may not create a household', async () => {
    for (const id of [DEMO_IDS.coEmployer, DEMO_IDS.family, DEMO_IDS.viewer, DEMO_IDS.helper]) {
      await as(id);
      const r = await render(<OnboardingScreen />);
      expect(screen.getByText('Only the household owner can create a new household.')).toBeTruthy();
      expect(screen.queryByTestId('wizard-next')).toBeNull();
      await r.unmount();
    }
  });

  it('creates the first household straight away when there is none', async () => {
    await act(() => useSession.setState({ household: null, members: [], currentMemberId: null }));
    await render(<OnboardingScreen />);
    await fireEvent.changeText(screen.getByTestId('profile-name'), 'Ng Home');
    await fireEvent.changeText(screen.getByTestId('owner-name'), 'Wei');
    for (let i = 0; i < 3; i++) await fireEvent.press(screen.getByTestId('wizard-next'));
    await fireEvent.press(screen.getByTestId('wizard-finish'));
    expect(screen.queryByTestId('wizard-replace-warning')).toBeNull();
    expect(useSession.getState().household?.name).toBe('Ng Home');
  });

  it('can go back a step', async () => {
    await render(<OnboardingScreen />);
    await fireEvent.changeText(screen.getByTestId('profile-name'), 'A');
    await fireEvent.changeText(screen.getByTestId('owner-name'), 'B');
    await fireEvent.press(screen.getByTestId('wizard-next'));
    expect(screen.getByTestId('care-elderly')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('wizard-back'));
    expect(screen.getByTestId('owner-name')).toBeTruthy();
  });
});

describe('InviteScreen (A4)', () => {
  it('creates an invite with QR, code, WhatsApp and share', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    const open = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no whatsapp'));
    await render(<InviteScreen />);
    await fireEvent.press(screen.getByTestId('invite-create'));
    expect(screen.getByText('Please enter a name')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('invite-role-viewer'));
    expect(screen.getByText('Can see everything in large text, cannot change')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('invite-name'), 'Ah Gong');
    await fireEvent.press(screen.getByTestId('invite-create'));

    const inv = useHouseholdStore.getState().invites[0];
    expect(inv).toMatchObject({ role: 'viewer', displayName: 'Ah Gong' });
    expect(screen.getByTestId('invite-qr')).toBeTruthy();
    expect(screen.getByTestId('invite-code').props.children).toBe(`${inv.code.slice(0, 4)}-${inv.code.slice(4)}`);

    await fireEvent.press(screen.getByTestId('invite-whatsapp'));
    expect(open).toHaveBeenCalledWith(expect.stringContaining('whatsapp://send?text='));
    expect(share).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('invite-share'));
    expect(share).toHaveBeenLastCalledWith(expect.objectContaining({ message: expect.stringContaining(`homekaki://household/join?code=${inv.code}`) }));
    await fireEvent.press(screen.getByTestId('invite-copy'));
    expect(screen.getByText('Copied')).toBeTruthy();
  });

  it('is blocked for the helper', async () => {
    await as(DEMO_IDS.helper);
    await render(<InviteScreen />);
    expect(screen.getByText('Only the owner or co-employer can invite people.')).toBeTruthy();
  });
});

describe('TourScreen (A6)', () => {
  it('shows the tour in the helper’s language with read-aloud and records completion', async () => {
    await as(DEMO_IDS.helper);
    initI18n('id');
    await render(<TourScreen />);
    expect(screen.getByTestId('tour-title').props.children).toBe('Selamat datang di HomeKaki');
    expect(screen.getByLabelText(i18n.t('speak'))).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tour-next'));
    await fireEvent.press(screen.getByTestId('tour-back'));
    for (let i = 0; i < 6; i++) await fireEvent.press(screen.getByTestId('tour-next'));
    await fireEvent.press(screen.getByTestId('tour-finish'));
    expect(useHouseholdStore.getState().tourCompletedBy).toEqual([DEMO_IDS.helper]);
    expect(router.back).toHaveBeenCalled();
  });
});

describe('SignInScreen (A1 demo)', () => {
  it('signs a family member in with a demo provider', async () => {
    await as(DEMO_IDS.helper);
    await render(<SignInScreen />);
    expect(screen.getByTestId('sign-in-demo-note')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sign-in-google'));
    expect(useSession.getState().currentMemberId).toBe(DEMO_IDS.owner);
    expect(useHouseholdStore.getState().lastSignIn?.method).toBe('google');
    expect(router.replace).toHaveBeenCalledWith('/(tabs)');
  });

  it('signs the helper in with phone OTP', async () => {
    await render(<SignInScreen />);
    await fireEvent.changeText(screen.getByTestId('sign-in-phone'), '99990000');
    await fireEvent.press(screen.getByTestId('sign-in-send-otp'));
    expect(screen.getByText('No household member has this number')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('sign-in-phone'), '8111 2222');
    await fireEvent.press(screen.getByTestId('sign-in-send-otp'));
    expect(screen.getByTestId('sign-in-otp-hint')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('sign-in-otp'), '000000');
    await fireEvent.press(screen.getByTestId('sign-in-verify'));
    expect(screen.getByText('Wrong code — try again')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('sign-in-otp'), '123456');
    await fireEvent.press(screen.getByTestId('sign-in-verify'));
    expect(useSession.getState().currentMemberId).toBe(DEMO_IDS.helper);
  });

  it('joins with an invite code from a deep link', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValueOnce({ code: DEMO_INVITE_CODE });
    await render(<SignInScreen />);
    await fireEvent.press(screen.getByTestId('sign-in-join'));
    const me = selectCurrentMember(useSession.getState());
    expect(me).toMatchObject({ displayName: 'Ah Gong', role: 'viewer', largeText: true });
    expect(router.replace).toHaveBeenCalledWith('/(tabs)');
  });

  it('sends a joining helper to her tour, and rejects bad codes', async () => {
    const inv = useHouseholdStore.getState().createInvite({ role: 'helper', displayName: 'Nur' }, DEMO_IDS.owner)!;
    await render(<SignInScreen />);
    await fireEvent.changeText(screen.getByTestId('sign-in-code'), 'NOPE');
    await fireEvent.press(screen.getByTestId('sign-in-join'));
    expect(screen.getByText('That code is not valid or has expired')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('sign-in-code'), inv.code);
    await fireEvent.press(screen.getByTestId('sign-in-join'));
    expect(router.replace).toHaveBeenCalledWith('/household/tour');
  });
});

describe('MemberScreen', () => {
  it('lets the owner export a helper’s leave history and remove her (confirm twice)', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: DEMO_IDS.helper });
    await render(<MemberScreen />);
    await fireEvent.press(screen.getByTestId('member-export-leave'));
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('homekaki-leave-history') }));
    await fireEvent.press(screen.getByTestId('member-remove'));
    expect(useSession.getState().members.some((m) => m.id === DEMO_IDS.helper)).toBe(true);
    await fireEvent.press(screen.getByTestId('member-remove'));
    expect(useSession.getState().members.some((m) => m.id === DEMO_IDS.helper)).toBe(false);
    (useLocalSearchParams as jest.Mock).mockReturnValue({});
  });

  it('shows an error instead of failing silently when the leave export fails', async () => {
    const spy = jest.spyOn(settingsServices, 'exportLeaveHistory').mockRejectedValueOnce(new Error('storage'));
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: DEMO_IDS.helper });
    await render(<MemberScreen />);
    await fireEvent.press(screen.getByTestId('member-export-leave'));
    await waitFor(() => expect(screen.getByText('Could not export. Please try again.')).toBeTruthy());
    expect(screen.getByTestId('member-export-leave')).toBeTruthy();
    spy.mockRestore();
    (useLocalSearchParams as jest.Mock).mockReturnValue({});
  });

  it('never offers to remove the owner, and hides export from family', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: DEMO_IDS.owner });
    await render(<MemberScreen />);
    expect(screen.queryByTestId('member-remove')).toBeNull();
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: DEMO_IDS.helper });
    await as(DEMO_IDS.family);
    await screen.rerender(<MemberScreen />);
    expect(screen.queryByTestId('member-export-leave')).toBeNull();
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'gone' });
    await screen.rerender(<MemberScreen />);
    expect(screen.getByText('This member is no longer in the household.')).toBeTruthy();
    (useLocalSearchParams as jest.Mock).mockReturnValue({});
  });
});
