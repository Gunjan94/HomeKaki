import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { Alert, Linking } from 'react-native';

import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { EmergencyCardScreen } from '../screens/EmergencyCardScreen';
import { HelpScreen } from '../screens/HelpScreen';
import { PrivacyScreen } from '../screens/PrivacyScreen';
import { useHelpStore } from '../store';

jest.mock('expo-router', () => ({ router: { push: jest.fn() }, Stack: { Screen: () => null } }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));

const viewAs = async (memberId: string, language: 'en' | 'id' = 'en') => {
  await act(async () => useSession.getState().switchMember(memberId));
  initI18n(language);
};

beforeEach(() => {
  resetAllStores();
  jest.clearAllMocks();
  initI18n('en');
});

describe('HelpScreen', () => {
  it('dials 999 from the big emergency button', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<HelpScreen />);
    await fireEvent.press(screen.getByTestId('sos-police'));
    expect(open).toHaveBeenCalledWith('tel:999');
  });

  it('shows the number when the device cannot call', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no phone'));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<HelpScreen />);
    await fireEvent.press(screen.getByTestId('dial-momMdw'));
    expect(alert).toHaveBeenCalledWith(expect.stringContaining('1800 339 5505'));
  });

  it('is in Indonesian for Siti and puts the Indonesian embassy first', async () => {
    await viewAs(DEMO_IDS.helper, 'id');
    await render(<HelpScreen />);
    expect(screen.getByText('Bantuan & darurat')).toBeTruthy();
    expect(screen.getByText('Kedutaan Besar Republik Indonesia (KBRI)')).toBeTruthy();
    expect(screen.getByTestId('nat-indonesia').props.accessibilityState).toEqual({ selected: true });
  });

  it('remembers a different embassy choice', async () => {
    await viewAs(DEMO_IDS.helper);
    await render(<HelpScreen />);
    await fireEvent.press(screen.getByTestId('nat-philippines'));
    expect(useHelpStore.getState().nationalityByMember[DEMO_IDS.helper]).toBe('philippines');
    expect(screen.getByTestId('nat-philippines').props.accessibilityState).toEqual({ selected: true });
  });

  it('links to the address card and privacy pages', async () => {
    await render(<HelpScreen />);
    await fireEvent.press(screen.getByTestId('link-card'));
    await fireEvent.press(screen.getByTestId('link-privacy'));
    expect(router.push).toHaveBeenNthCalledWith(1, '/help/emergency');
    expect(router.push).toHaveBeenNthCalledWith(2, '/help/privacy');
  });
});

describe('EmergencyCardScreen', () => {
  it('shows the address and employer phones', async () => {
    await render(<EmergencyCardScreen />);
    expect(screen.getByTestId('card-address')).toHaveTextContent(/Tampines/);
    expect(screen.getByText('+65 9123 4567')).toBeTruthy();
    expect(screen.getByText('Auntie Lee (neighbour #08-458)')).toBeTruthy();
  });

  it('copies the card to the clipboard', async () => {
    await render(<EmergencyCardScreen />);
    await fireEvent.press(screen.getByTestId('btn-copy'));
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(expect.stringContaining('Home address: Blk 123 Tampines'));
    expect(screen.getByText('Copied')).toBeTruthy();
  });

  it('opens and closes the large taxi-driver view', async () => {
    await render(<EmergencyCardScreen />);
    await fireEvent.press(screen.getByTestId('btn-driver'));
    expect(screen.getByText('Please take me to:')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('btn-driver-close'));
    expect(screen.queryByText('Please take me to:')).toBeNull();
  });

  it('lets an employer add a number and shows validation errors', async () => {
    await render(<EmergencyCardScreen />);
    await fireEvent.press(screen.getByTestId('btn-add'));
    expect(screen.getByTestId('add-error')).toHaveTextContent('Please write a name.');
    await fireEvent.changeText(screen.getByTestId('input-label'), 'Family clinic');
    await fireEvent.changeText(screen.getByTestId('input-phone'), '6123 4567');
    await fireEvent.press(screen.getByTestId('btn-add'));
    expect(screen.queryByTestId('add-error')).toBeNull();
    expect(screen.getByText('Family clinic')).toBeTruthy();
  });

  it('stores a contact note in the author’s language and offers the translation flag', async () => {
    await render(<EmergencyCardScreen />);
    await fireEvent.changeText(screen.getByTestId('input-label'), 'Family clinic');
    await fireEvent.changeText(screen.getByTestId('input-phone'), '6123 4567');
    await fireEvent.changeText(screen.getByTestId('input-note'), 'Open 8am, ask for Dr Lim');
    await fireEvent.press(screen.getByTestId('btn-add'));
    const added = useHelpStore.getState().contacts.at(-1)!;
    expect(added.lang).toBe('en');
    expect(screen.queryByTestId(`contact-note-${added.id}-flag`)).toBeNull();

    await viewAs(DEMO_IDS.helper, 'id');
    await screen.rerender(<EmergencyCardScreen />);
    expect(screen.getByText('Open 8am, ask for Dr Lim')).toBeTruthy();
    expect(screen.getByTestId(`contact-note-${added.id}-flag`)).toBeTruthy();
  });

  it('lets an employer remove an extra number', async () => {
    await render(<EmergencyCardScreen />);
    await fireEvent.press(screen.getByTestId('remove-ec_demo_neighbour'));
    expect(screen.queryByText('Auntie Lee (neighbour #08-458)')).toBeNull();
  });

  it('is read-only for the helper', async () => {
    await viewAs(DEMO_IDS.helper);
    await render(<EmergencyCardScreen />);
    expect(screen.queryByTestId('add-contact')).toBeNull();
    expect(screen.queryByTestId('remove-ec_demo_neighbour')).toBeNull();
    expect(screen.getByText('Only employers can change these numbers.')).toBeTruthy();
  });

  it('explains when no address is set', async () => {
    await act(async () => useSession.getState().updateHousehold({ address: undefined }));
    await render(<EmergencyCardScreen />);
    expect(screen.queryByTestId('btn-driver')).toBeNull();
    expect(screen.getByText(/has not been added yet/)).toBeTruthy();
  });
});

describe('PrivacyScreen', () => {
  it('states no location tracking and no hidden monitoring', async () => {
    await render(<PrivacyScreen />);
    expect(screen.getByTestId('never-location')).toBeTruthy();
    expect(screen.getByTestId('never-hiddenMonitoring')).toBeTruthy();
  });

  it('shows the helper that private notes are hers only, in Indonesian', async () => {
    await viewAs(DEMO_IDS.helper, 'id');
    await render(<PrivacyScreen />);
    expect(screen.getByText(/Tidak ada kamera, mikrofon/)).toBeTruthy();
    expect(screen.getByTestId('your-view')).toHaveTextContent(/Catatan pribadi Anda/);
  });

  it('does not list private notes for the viewer', async () => {
    await viewAs(DEMO_IDS.viewer);
    await render(<PrivacyScreen />);
    expect(screen.getByTestId('your-view')).not.toHaveTextContent(/private notes/);
  });
});
