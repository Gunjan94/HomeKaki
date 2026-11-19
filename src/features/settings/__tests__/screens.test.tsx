import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { i18n, initI18n } from '@/core/i18n';
import { selectCurrentMember, useSession } from '@/core/session/session-store';
import { LanguageScreen } from '../screens/LanguageScreen';
import { LargeTextScreen } from '../screens/LargeTextScreen';
import { NotesScreen } from '../screens/NotesScreen';
import { PrivacyScreen } from '../screens/PrivacyScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import * as services from '../services';
import { useSettingsStore } from '../store';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  Stack: { Screen: () => null },
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));

const as = (id: string) => act(() => useSession.getState().switchMember(id));
const me = () => selectCurrentMember(useSession.getState());

// First render pays react-native's lazy module init (slow under --coverage); keep it out of test timeouts.
beforeAll(async () => {
  initI18n('en');
  await (await render(<SettingsScreen />)).unmount();
}, 30_000);
beforeEach(async () => {
  setClock(() => new Date('2026-11-19T02:00:00.000Z'));
  await AsyncStorage.clear();
  resetAllStores();
  initI18n('en');
  jest.clearAllMocks();
});
afterAll(() => resetClock());

describe('SettingsScreen', () => {
  it('toggles large text inline and links to sub-screens', async () => {
    await render(<SettingsScreen />);
    await fireEvent(screen.getByTestId('settings-large-text-switch'), 'valueChange', true);
    expect(me()?.largeText).toBe(true);
    await fireEvent.press(screen.getByTestId('settings-privacy'));
    expect(router.push).toHaveBeenCalledWith('/settings/privacy');
    expect(screen.queryByTestId('settings-notes')).toBeNull();
  });

  it('shows private notes to the helper', async () => {
    await as(DEMO_IDS.helper);
    await render(<SettingsScreen />);
    expect(screen.getByTestId('settings-notes')).toBeTruthy();
  });
});

describe('LanguageScreen (A5)', () => {
  it('changes only my language and the UI language', async () => {
    await as(DEMO_IDS.helper);
    await render(<LanguageScreen />);
    await fireEvent.press(screen.getByTestId('language-tl'));
    expect(me()?.language).toBe('tl');
    expect(i18n.language).toBe('tl');
    expect(useSession.getState().members.find((m) => m.id === DEMO_IDS.owner)?.language).toBe('en');
  });
});

describe('LargeTextScreen (J6)', () => {
  it('lets the viewer turn large text off and on', async () => {
    await as(DEMO_IDS.viewer);
    await render(<LargeTextScreen />);
    expect(screen.getByTestId('large-text-switch').props.value).toBe(true);
    await fireEvent(screen.getByTestId('large-text-switch'), 'valueChange', false);
    expect(me()?.largeText).toBe(false);
  });
});

describe('NotesScreen (O3)', () => {
  it('is not available to the owner, who never sees the helper’s notes', async () => {
    await render(<NotesScreen />);
    expect(screen.getByText('Private notes are for helpers.')).toBeTruthy();
    expect(screen.queryByText(/Kirim uang/)).toBeNull();
  });

  it('lets the helper add, edit and delete her notes', async () => {
    await as(DEMO_IDS.helper);
    await render(<NotesScreen />);
    expect(screen.getByText(/Kirim uang/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('note-save'));
    expect(screen.getByText('Please write something')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('note-input'), 'Beli sabun');
    await fireEvent.press(screen.getByTestId('note-save'));
    const added = useSettingsStore.getState().privateNotes[0];
    expect(added).toMatchObject({ text: 'Beli sabun', ownerId: DEMO_IDS.helper, lang: 'id' });
    await fireEvent.press(screen.getByTestId(`note-edit-${added.id}`));
    await fireEvent.changeText(screen.getByTestId('note-input'), 'Beli sabun cuci');
    await fireEvent.press(screen.getByTestId('note-save'));
    expect(screen.getByText('Beli sabun cuci')).toBeTruthy();
    await fireEvent.press(screen.getByTestId(`note-delete-${added.id}`));
    expect(screen.queryByText('Beli sabun cuci')).toBeNull();
  });

  it('stops editing a note that gets deleted, so the next save adds a new note', async () => {
    await as(DEMO_IDS.helper);
    await render(<NotesScreen />);
    await fireEvent.press(screen.getByTestId('note-edit-pn_siti_1'));
    await fireEvent.press(screen.getByTestId('note-delete-pn_siti_1'));
    expect(screen.getByTestId('note-input').props.value).toBe('');
    await fireEvent.changeText(screen.getByTestId('note-input'), 'Telepon ibu');
    await fireEvent.press(screen.getByTestId('note-save'));
    expect(useSettingsStore.getState().privateNotes[0]).toMatchObject({ text: 'Telepon ibu', ownerId: DEMO_IDS.helper });
  });

  it('keeps the typed text and says so when an edit cannot be saved', async () => {
    await as(DEMO_IDS.helper);
    await render(<NotesScreen />);
    await fireEvent.press(screen.getByTestId('note-edit-pn_siti_1'));
    await fireEvent.changeText(screen.getByTestId('note-input'), 'Kirim uang tanggal 26');
    await act(() => useSettingsStore.setState({ privateNotes: useSettingsStore.getState().privateNotes.filter((n) => n.id !== 'pn_siti_1') }));
    await fireEvent.press(screen.getByTestId('note-save'));
    expect(screen.getByTestId('note-input').props.value).toBe('Kirim uang tanggal 26');
    expect(screen.getByText('This note could not be saved. Please try again.')).toBeTruthy();
  });
});

describe('PrivacyScreen (O2)', () => {
  it('exports my data and copies it', async () => {
    await render(<PrivacyScreen />);
    await fireEvent.press(screen.getByTestId('privacy-export'));
    await waitFor(() => expect(screen.getByTestId('privacy-export-ready')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('privacy-copy'));
    expect(screen.getByText('Copied')).toBeTruthy();
  });

  it('needs two confirmations before deleting, and can be cancelled', async () => {
    await as(DEMO_IDS.helper);
    await render(<PrivacyScreen />);
    await fireEvent.press(screen.getByTestId('privacy-delete'));
    expect(screen.getByTestId('privacy-delete-warning')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('privacy-delete-cancel'));
    expect(screen.getByTestId('privacy-delete')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('privacy-delete'));
    await fireEvent.press(screen.getByTestId('privacy-delete-continue'));
    expect(useSession.getState().members.some((m) => m.id === DEMO_IDS.helper)).toBe(true);
    await fireEvent.press(screen.getByTestId('privacy-delete-final'));
    expect(useSession.getState().members.some((m) => m.id === DEMO_IDS.helper)).toBe(false);
    expect(useSettingsStore.getState().privateNotes).toEqual([]);
    expect(router.replace).toHaveBeenCalledWith('/household/sign-in');
  });

  it('shows an error when the export fails', async () => {
    const spy = jest.spyOn(services, 'exportMyData').mockRejectedValueOnce(new Error('storage full'));
    await render(<PrivacyScreen />);
    await fireEvent.press(screen.getByTestId('privacy-export'));
    await waitFor(() => expect(screen.getByTestId('privacy-error')).toBeTruthy());
    expect(screen.getByText('Something went wrong. Please try again.')).toBeTruthy();
    expect(screen.queryByTestId('privacy-export-ready')).toBeNull();
    spy.mockRestore();
  });

  it('deletes only once even if the final button is tapped twice, and reports failures', async () => {
    let finish: (v: services.DeleteOutcome) => void = () => undefined;
    const spy = jest.spyOn(services, 'deleteMyAccount').mockImplementationOnce(() => new Promise((r) => (finish = r)));
    await as(DEMO_IDS.helper);
    await render(<PrivacyScreen />);
    await fireEvent.press(screen.getByTestId('privacy-delete'));
    await fireEvent.press(screen.getByTestId('privacy-delete-continue'));
    await fireEvent.press(screen.getByTestId('privacy-delete-final'));
    await fireEvent.press(screen.getByTestId('privacy-delete-final'));
    expect(spy).toHaveBeenCalledTimes(1);
    await act(async () => finish('memberDeleted'));
    expect(router.replace).toHaveBeenCalledTimes(1);

    spy.mockRejectedValueOnce(new Error('nope'));
    await fireEvent.press(screen.getByTestId('privacy-delete'));
    await fireEvent.press(screen.getByTestId('privacy-delete-continue'));
    await fireEvent.press(screen.getByTestId('privacy-delete-final'));
    await waitFor(() => expect(screen.getByTestId('privacy-error')).toBeTruthy());
    expect(router.replace).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it('warns the owner that the whole household goes', async () => {
    await render(<PrivacyScreen />);
    await fireEvent.press(screen.getByTestId('privacy-delete'));
    expect(screen.getByText(/deletes the whole household/)).toBeTruthy();
  });
});
