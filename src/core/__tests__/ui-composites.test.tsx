import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import * as Speech from 'expo-speech';
import { Pressable, Text } from 'react-native';

import { resetAllStores } from '@/core/data/persisted-store';
import { initI18n } from '@/core/i18n';
import type { InboxItem } from '@/core/inbox/types';
import { useSession } from '@/core/session/session-store';
import {
  Button, COMPLETE_DELAY_MS, DemoBanner, formatMoney, HelpButton, HeroSurface, NeedsYouCard, NowCard, Screen, Sheet, SpeakButton,
  TimelineRow, Toast, ToastProvider, TranslatedText, useToast, WalletHero,
} from '@/core/ui';
import { inboxTime } from '@/core/ui/NeedsYouCard';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), replace: jest.fn() } }));

const mockToggle = jest.fn();
jest.mock('@/core/translate/use-translated-text', () => ({
  useTranslatedText: (text: string, lang?: string) => ({
    display: lang && lang !== 'en' ? `EN:${text}` : text,
    original: text,
    sourceLang: lang ?? 'en',
    isTranslated: !!lang && lang !== 'en',
    showingOriginal: false,
    toggle: mockToggle,
  }),
}));

const hidden = { includeHiddenElements: true };

beforeAll(() => initI18n('en'));
beforeEach(() => {
  resetAllStores();
  jest.clearAllMocks();
});

describe('Screen', () => {
  it('shows eyebrow, large title, SOS pill and title-right slot', async () => {
    await render(
      <Screen eyebrow="Friday" title="Today" subtitle="Tan family" titleRight={<Text>ring</Text>} testID="s">
        <Text>body</Text>
      </Screen>,
    );
    expect(screen.getByText('Friday')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Today' })).toBeTruthy();
    expect(screen.getByText('ring')).toBeTruthy();
    expect(screen.getByTestId('help-button')).toBeTruthy();
  });

  it('has an optional back link and can hide SOS', async () => {
    const onBack = jest.fn();
    await render(<Screen title="Task" back onBack={onBack} hideHelp scroll={false} footer={<Text>foot</Text>}><Text>x</Text></Screen>);
    await fireEvent.press(screen.getByTestId('screen-back'));
    expect(onBack).toHaveBeenCalled();
    expect(screen.getByText('Back')).toBeTruthy();
    expect(screen.queryByTestId('help-button')).toBeNull();
    expect(screen.getByText('foot')).toBeTruthy();
  });

  it('back defaults to router.back and accepts a custom label', async () => {
    await render(<Screen back="Home"><Text>x</Text></Screen>);
    await fireEvent.press(screen.getByTestId('screen-back'));
    expect(router.back).toHaveBeenCalled();
    expect(screen.getByText('Home')).toBeTruthy();
  });
});

describe('HelpButton, DemoBanner, SpeakButton', () => {
  it('SOS opens /help', async () => {
    await render(<HelpButton />);
    expect(screen.getByText('SOS')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('help-button'));
    expect(router.push).toHaveBeenCalledWith('/help');
  });

  it('demo banner opens the journey picker and hides outside demo mode', async () => {
    await render(<DemoBanner />);
    await fireEvent.press(screen.getByTestId('demo-banner'));
    expect(router.push).toHaveBeenCalledWith('/demo');
    await act(async () => useSession.setState({ demoMode: false }));
    expect(screen.queryByTestId('demo-banner')).toBeNull();
  });

  it('speak button reads text aloud', async () => {
    await render(<SpeakButton text="Halo" language="id" />);
    await fireEvent.press(screen.getByTestId('speak-button'));
    expect(Speech.speak).toHaveBeenCalledWith('Halo', expect.objectContaining({ language: expect.any(String) }));
  });
});

describe('Sheet', () => {
  it('renders title, body and footer, and closes from button and scrim', async () => {
    const onClose = jest.fn();
    await render(
      <Sheet visible onClose={onClose} title="Can't do" subtitle="Tell Mei Ling why" icon="help" footer={<Text>footer</Text>} testID="sh">
        <Text>reasons</Text>
      </Sheet>,
    );
    expect(screen.getByText("Can't do")).toBeTruthy();
    expect(screen.getByText('reasons')).toBeTruthy();
    expect(screen.getByText('footer')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sh-close'));
    await fireEvent.press(screen.getByTestId('sh-scrim', hidden));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('renders nothing when hidden', async () => {
    await render(<Sheet visible={false} onClose={jest.fn()} title="Hidden"><Text>x</Text></Sheet>);
    expect(screen.queryByText('Hidden')).toBeNull();
  });
});

describe('Toast', () => {
  function Trigger({ onUndo }: { onUndo: () => void }) {
    const toast = useToast();
    return (
      <>
        <Pressable testID="show" onPress={() => toast.show({ message: 'Marked done', actionLabel: 'Undo', onAction: onUndo, duration: 1000 })} />
        <Pressable testID="hide" onPress={toast.hide} />
      </>
    );
  }

  it('renders a standalone toast with an action', async () => {
    const onAction = jest.fn();
    await render(<Toast message="Saved" actionLabel="Undo" onAction={onAction} />);
    await fireEvent.press(screen.getByTestId('toast-action'));
    expect(onAction).toHaveBeenCalled();
  });

  it('shows through the provider, undoes, and auto-hides', async () => {
    jest.useFakeTimers();
    const onUndo = jest.fn();
    await render(<ToastProvider><Trigger onUndo={onUndo} /></ToastProvider>);
    await fireEvent.press(screen.getByTestId('show'));
    expect(screen.getByText('Marked done')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('toast-action'));
    expect(onUndo).toHaveBeenCalled();
    expect(screen.queryByText('Marked done')).toBeNull();

    await fireEvent.press(screen.getByTestId('show'));
    await act(async () => {
      jest.advanceTimersByTime(1100);
    });
    expect(screen.queryByText('Marked done')).toBeNull();

    await fireEvent.press(screen.getByTestId('show'));
    await fireEvent.press(screen.getByTestId('hide'));
    expect(screen.queryByText('Marked done')).toBeNull();
    jest.useRealTimers();
  });
});

describe('NowCard', () => {
  it('shows now/late label, action, more and next', async () => {
    const onAction = jest.fn();
    const onMore = jest.fn();
    const onNext = jest.fn();
    await render(
      <NowCard
        title="Give Ah Ma her medicine"
        subtitle="Metformin 500 mg"
        time="08:00"
        late
        icon="pill"
        actionLabel="Give"
        actionIcon="pill"
        onAction={onAction}
        onMore={onMore}
        next={{ time: '09:00', title: 'Walk Mochi', onPress: onNext }}
      />,
    );
    expect(screen.getByText(/Late · 08:00/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('now-card-action'));
    await fireEvent.press(screen.getByTestId('now-card-more'));
    await fireEvent.press(screen.getByTestId('now-card-next'));
    expect(onAction).toHaveBeenCalled();
    expect(onMore).toHaveBeenCalled();
    expect(onNext).toHaveBeenCalled();
    expect(screen.getByText(/Walk Mochi/)).toBeTruthy();
  });

  it('translates a user-written title', async () => {
    await render(<NowCard title="Masak nasi" titleLang="id" time="11:00" actionLabel="Done" onAction={jest.fn()} />);
    expect(screen.getByText('EN:Masak nasi')).toBeTruthy();
    expect(screen.getByText(/Now · 11:00/)).toBeTruthy();
  });
});

describe('TimelineRow', () => {
  it('opens on tap and completes after the pop + collapse', async () => {
    jest.useFakeTimers();
    const onComplete = jest.fn();
    const onPress = jest.fn();
    await render(
      <TimelineRow title="Hang laundry" time="10:00" subtitle="Balcony" icon="shirt" onPress={onPress} onComplete={onComplete} testID="row" />,
    );
    await fireEvent.press(screen.getByTestId('row-open'));
    expect(onPress).toHaveBeenCalled();
    await fireEvent(screen.getByTestId('row').children[0] as never, 'layout', { nativeEvent: { layout: { height: 72 } } });
    await fireEvent.press(screen.getByTestId('row-check'));
    expect(onComplete).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(COMPLETE_DELAY_MS + 10);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('row-check'));
    expect(onComplete).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('shows late and done states, translated titles and emoji tiles', async () => {
    await render(
      <>
        <TimelineRow title="Medicine" time="08:00" icon="pill" status="late" onComplete={jest.fn()} testID="late" />
        <TimelineRow title="Sweep" subtitle="Living room" translated icon="🧹" status="done" meta={<Text>meta</Text>} testID="done" />
      </>,
    );
    expect(screen.getByTestId('late-check')).toBeTruthy();
    expect(screen.getByText('Sweep')).toBeTruthy();
    expect(screen.getByTestId('icon-translate', hidden)).toBeTruthy();
    expect(screen.getByText('🧹')).toBeTruthy();
    expect(screen.getByText('meta')).toBeTruthy();
  });
});

describe('NeedsYouCard + inbox', () => {
  const item: InboxItem = {
    id: 'req1',
    source: 'tasks',
    kind: 'request',
    urgency: 'urgent',
    title: 'Boleh saya keluar jam 3?',
    body: 'Mau ke bank',
    authorLang: 'id',
    createdAt: new Date().toISOString(),
    persona: 'm_siti',
    href: '/tasks/requests',
    actions: [
      { id: 'approve', labelKey: 'actions.confirm', onPress: jest.fn() },
      { id: 'later', labelKey: 'actions.cancel', onPress: jest.fn() },
    ],
  };

  it('shows the translated body and runs actions', async () => {
    await render(<NeedsYouCard item={item} />);
    expect(screen.getByText('EN:Boleh saya keluar jam 3?')).toBeTruthy();
    expect(screen.getByText('EN:Mau ke bank')).toBeTruthy();
    expect(screen.getByText('Confirm')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('inbox-req1-approve'));
    expect(item.actions[0].onPress).toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('inbox-req1-open'));
    expect(router.push).toHaveBeenCalledWith('/tasks/requests');
    expect(screen.getByTestId('tile-ask', hidden)).toBeTruthy();
  });

  it('renders untranslated items without actions', async () => {
    await render(<NeedsYouCard item={{ ...item, authorLang: undefined, body: 'Plain', actions: [], kind: 'approval', urgency: 'normal' }} onOpen={jest.fn()} testID="c" />);
    expect(screen.getByText('Plain')).toBeTruthy();
    expect(screen.getByTestId('tile-wallet', hidden)).toBeTruthy();
  });

  it('formats times', () => {
    const today = new Date(2026, 10, 20, 12, 0);
    expect(inboxTime(new Date(2026, 10, 20, 9, 2).toISOString(), today)).toBe('09:02');
    expect(inboxTime(new Date(2026, 10, 18, 9, 2).toISOString(), today)).toBe('18/11');
    expect(inboxTime('nope', today)).toBe('');
  });
});

describe('WalletHero, HeroSurface, TranslatedText', () => {
  it('formats money', () => {
    expect(formatMoney(4250)).toBe('S$42.50');
    expect(formatMoney(-300)).toBe('−S$3.00');
  });

  it('shows the balance and actions on the hero surface', async () => {
    await render(<WalletHero label="Petty cash" balanceCents={4250} caption="Topped up Monday" actions={<Button label="Top up" onPress={jest.fn()} />} />);
    expect(screen.getByLabelText('Petty cash: S$42.50')).toBeTruthy();
    expect(screen.getByText('Top up')).toBeTruthy();
    await render(<HeroSurface testID="hero"><Text>inside</Text></HeroSurface>);
    expect(screen.getByText('inside')).toBeTruthy();
  });

  it('shows "Translated from … · See original" and toggles', async () => {
    await render(<TranslatedText text="Selamat pagi" lang="id" />);
    expect(screen.getByText('EN:Selamat pagi')).toBeTruthy();
    expect(screen.getByText('See original')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('translated-toggle'));
    expect(mockToggle).toHaveBeenCalled();
  });
});
