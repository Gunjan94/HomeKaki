import { fireEvent, render, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';

import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { FlaggableTranslatedText, SyncStatusIndicator, TranslationFeedbackButton } from '..';
import { MAX_ATTEMPTS } from '../domain/outbox';
import { useTranslationFeedback } from '../feedback/store';
import { useNotificationPrefs } from '../notifications/prefs-store';
import { FeedbackReviewScreen } from '../screens/FeedbackReviewScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { useOutbox } from '../sync/store';

jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, router: { push: jest.fn() } }));
jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getPermissionsAsync: jest.fn(async () => ({ granted: false })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
}));

const mockItems = [
  { id: 'sweep', source: 'tasks', icon: '🧹', title: 'Sweep floor', time: '09:00', status: 'todo' },
  { id: 'cook', source: 'tasks', icon: '🍲', title: 'Cook lunch', status: 'todo' },
];
jest.mock('@/core/today/registry', () => ({ useAllTodayItems: () => mockItems }));

const as = (id: string) => useSession.getState().switchMember(id);
const THURSDAY = new Date(2026, 10, 19, 6, 45);

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => THURSDAY);
  resetAllStores();
});
afterAll(resetClock);

describe('NotificationsScreen', () => {
  it('shows the helper today’s digest and reminders and saves her prefs', async () => {
    as(DEMO_IDS.helper);
    const s = await render(<NotificationsScreen />);
    await waitFor(() => expect(s.getByTestId('allow-notifications')).toBeTruthy());
    expect(s.getByText('Today: 2 to do')).toBeTruthy();
    expect(s.getByText('🧹 09:00 Sweep floor')).toBeTruthy();
    expect(s.getByText('08:45 · Starts in 15 min')).toBeTruthy();
    await fireEvent.press(s.getByTestId('lead-30'));
    expect(useNotificationPrefs.getState().byMember[DEMO_IDS.helper].reminderLeadMin).toBe(30);
    expect(s.getByText('08:30 · Starts in 30 min')).toBeTruthy();
    await fireEvent(s.getByTestId('toggle-dailyDigest'), 'valueChange', false);
    expect(s.queryByText('Today: 2 to do')).toBeNull();
    expect(s.queryByTestId('toggle-familyAlerts')).toBeNull();
  });

  it('asks for permission', async () => {
    as(DEMO_IDS.helper);
    const s = await render(<NotificationsScreen />);
    await waitFor(() => expect(s.getByTestId('allow-notifications')).toBeTruthy());
    await fireEvent.press(s.getByTestId('allow-notifications'));
    await waitFor(() => expect(s.getByText('Notifications are allowed on this phone.')).toBeTruthy());
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalled();
  });

  it('is silent on the helper’s rest day', async () => {
    setClock(() => new Date(2026, 10, 22, 6, 45));
    as(DEMO_IDS.helper);
    const s = await render(<NotificationsScreen />);
    expect(s.getByText('Rest day — no reminders today. Enjoy your day off!')).toBeTruthy();
    expect(s.queryByTestId('upcoming-list')).toBeNull();
  });

  it('shows family members the alerts toggle only', async () => {
    const s = await render(<NotificationsScreen />);
    expect(s.getByText('Quiet hours 22:00–06:30: no sounds or pings.')).toBeTruthy();
    expect(s.queryByTestId('toggle-dailyDigest')).toBeNull();
    await fireEvent(s.getByTestId('toggle-familyAlerts'), 'valueChange', false);
    expect(useNotificationPrefs.getState().byMember[DEMO_IDS.owner].familyAlerts).toBe(false);
  });
});

describe('FeedbackReviewScreen', () => {
  it('lets employers see every report and mark one fixed', async () => {
    const s = await render(<FeedbackReviewScreen />);
    expect(s.getByText('Translation feedback')).toBeTruthy();
    expect(s.getByTestId('feedback-fb_demo_porridge')).toBeTruthy();
    expect(s.getByTestId('feedback-fb_demo_medicine')).toBeTruthy();
    expect(s.queryByTestId('resolve-fb_demo_medicine')).toBeNull();
    await fireEvent.press(s.getByTestId('resolve-fb_demo_porridge'));
    expect(useTranslationFeedback.getState().items[0]).toMatchObject({ status: 'resolved', resolvedBy: DEMO_IDS.owner });
    expect(s.queryByTestId('resolve-fb_demo_porridge')).toBeNull();
  });

  it('shows the helper only her own reports, read-only', async () => {
    as(DEMO_IDS.helper);
    const s = await render(<FeedbackReviewScreen />);
    expect(s.getByText('My translation reports')).toBeTruthy();
    expect(s.getByTestId('feedback-fb_demo_porridge')).toBeTruthy();
    expect(s.queryByTestId('feedback-fb_demo_medicine')).toBeNull();
    expect(s.queryByTestId('resolve-fb_demo_porridge')).toBeNull();
  });

  it('formats report dates in the reader’s language', async () => {
    initI18n('zh-Hans');
    const s = await render(<FeedbackReviewScreen />);
    const created = useTranslationFeedback.getState().items[0].createdAt;
    const expected = new Intl.DateTimeFormat('zh-Hans', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(created));
    expect(s.getByText(new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))).toBeTruthy();
    await s.unmount();
    initI18n('en');
  });

  it('shows an empty state to members without reports', async () => {
    as(DEMO_IDS.family);
    const s = await render(<FeedbackReviewScreen />);
    expect(s.getByText('No translation reports yet.')).toBeTruthy();
  });
});

describe('TranslationFeedbackButton', () => {
  it('is hidden when the text is already in the reader’s language', async () => {
    const s = await render(<TranslationFeedbackButton text="Sweep" lang="en" />);
    expect(s.queryByTestId('flag-translation')).toBeNull();
  });

  it('records the original, both languages and the suggestion', async () => {
    const s = await render(<TranslationFeedbackButton text="Lap meja" lang="id" shownText="Mop table" context="tasks" />);
    await fireEvent.press(s.getByTestId('flag-translation'));
    expect(s.getByText('Original · Bahasa Indonesia')).toBeTruthy();
    expect(s.getByText('Mop table')).toBeTruthy();
    await fireEvent.changeText(s.getByTestId('flag-translation-suggestion'), 'Wipe the table');
    await fireEvent.press(s.getByTestId('flag-translation-send'));
    expect(s.getByText('Thank you! The family will check it.')).toBeTruthy();
    expect(useTranslationFeedback.getState().items[0]).toMatchObject({
      originalText: 'Lap meja', sourceLang: 'id', readerLang: 'en', shownText: 'Mop table', suggestion: 'Wipe the table', context: 'tasks', reporterId: DEMO_IDS.owner,
    });
  });

  it('explains duplicates and can be cancelled', async () => {
    as(DEMO_IDS.helper);
    const s = await render(<TranslationFeedbackButton text="Lap meja" lang="id" />);
    expect(s.queryByTestId('flag-translation')).toBeNull();
    const s2 = await render(<TranslationFeedbackButton text="帮奶奶煮粥，少盐，不要太稠。" lang="zh-Hans" testID="dup" />);
    await fireEvent.press(s2.getByTestId('dup'));
    await fireEvent.press(s2.getByTestId('dup-send'));
    expect(s2.getByText('You already reported this text.')).toBeTruthy();
    await fireEvent.press(s2.getByTestId('dup-cancel'));
    expect(s2.queryByText('You already reported this text.')).toBeNull();
  });

  it('is available through FlaggableTranslatedText', async () => {
    const s = await render(<FlaggableTranslatedText text="Nenek tidur" lang="id" testID="ft" />);
    expect(s.getByText('Nenek tidur')).toBeTruthy();
    expect(s.getByTestId('ft-flag')).toBeTruthy();
  });
});

describe('SyncStatusIndicator', () => {
  it('renders nothing when online and synced', async () => {
    const s = await render(<SyncStatusIndicator />);
    expect(s.queryByTestId('sync-indicator')).toBeNull();
  });

  it('shows offline and pending counts', async () => {
    useOutbox.getState().setOnline(false);
    useOutbox.getState().enqueue({ kind: 'tasks.complete', payload: { id: 't1' } });
    useOutbox.getState().enqueue({ kind: 'tasks.complete', payload: { id: 't2' } });
    const s = await render(<SyncStatusIndicator />);
    expect(s.getByText('📴 Offline · 2 waiting to sync')).toBeTruthy();
    expect(s.queryByTestId('sync-retry')).toBeNull();
  });

  it('offers a retry for entries that gave up', async () => {
    const now = new Date().toISOString();
    useOutbox.setState({
      entries: [{ id: 'o1', kind: 'tasks.complete', payload: {}, status: 'failed', attempts: MAX_ATTEMPTS, createdAt: now, nextAttemptAt: now }],
    });
    const s = await render(<SyncStatusIndicator />);
    expect(s.getByText('1 could not sync')).toBeTruthy();
    await fireEvent.press(s.getByTestId('sync-retry'));
    expect(useOutbox.getState().entries[0]).toMatchObject({ status: 'queued', attempts: 0 });
    expect(s.getByText('1 waiting to sync')).toBeTruthy();
  });
});
