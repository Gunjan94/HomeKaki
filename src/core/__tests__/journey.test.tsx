import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Text } from 'react-native';

import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { currentStep, findJourney, JourneyPicker, JourneyProvider, JourneyTarget, JOURNEYS, useJourney } from '@/core/journey';
import { useSession } from '@/core/session/session-store';

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(), back: jest.fn(), replace: jest.fn(), dismissAll: jest.fn(),
    canDismiss: jest.fn(() => true), canGoBack: jest.fn(() => false),
  },
}));

const sample = JOURNEYS[0];
const persona = () => useSession.getState().currentMemberId;

beforeAll(() => initI18n('en'));
beforeEach(() => {
  resetAllStores();
  useJourney.getState().exit();
  jest.clearAllMocks();
});

describe('journey data', () => {
  it('every journey has steps with a persona, route and narration', () => {
    for (const j of JOURNEYS) {
      expect(j.steps.length).toBeGreaterThan(0);
      expect(j.personas.length).toBeGreaterThan(0);
      for (const s of j.steps) {
        expect(Object.values(DEMO_IDS)).toContain(s.persona);
        expect(s.route.startsWith('/')).toBe(true);
        expect(s.narrationKey).toMatch(/^journey\./);
      }
    }
    expect(findJourney('nope')).toBeUndefined();
  });
});

describe('journey store', () => {
  it('start resets demo data, switches persona, runs setup and navigates', () => {
    useSession.getState().switchMember(DEMO_IDS.family);
    useSession.getState().setLargeText(DEMO_IDS.family, true);
    useJourney.getState().start(sample.id);
    expect(useJourney.getState()).toMatchObject({ journeyId: sample.id, step: 0 });
    expect(persona()).toBe(sample.steps[0].persona);
    expect(useSession.getState().members.find((m) => m.id === DEMO_IDS.family)?.largeText).toBeFalsy();
    expect(router.dismissAll).toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith(sample.steps[0].route);
  });

  it('next / back walk the steps; next on the last step exits', () => {
    const { start, next, back } = useJourney.getState();
    start(sample.id);
    back();
    expect(useJourney.getState().step).toBe(0);
    next();
    expect(useJourney.getState().step).toBe(1);
    expect(persona()).toBe(sample.steps[1].persona);
    back();
    expect(useJourney.getState().step).toBe(0);
    for (let i = 0; i < sample.steps.length; i += 1) next();
    expect(useJourney.getState().journeyId).toBeNull();
  });

  it('only the current target advances; unknown journeys are ignored', () => {
    const { start, tapTarget, next } = useJourney.getState();
    start('missing');
    expect(useJourney.getState().journeyId).toBeNull();
    next();
    start(sample.id);
    tapTarget('home-progress');
    expect(useJourney.getState().step).toBe(0);
    next();
    expect(currentStep(useJourney.getState())?.targetId).toBe('home-progress');
    tapTarget('home-progress');
    expect(useJourney.getState().step).toBe(2);
  });

  it('runs a step setup', () => {
    const setup = jest.fn();
    const j = { ...sample, id: 'tmp', steps: [{ ...sample.steps[0], setup }] };
    (JOURNEYS as unknown as typeof j[]).push(j);
    useJourney.getState().start('tmp');
    expect(setup).toHaveBeenCalled();
    (JOURNEYS as unknown as typeof j[]).pop();
  });
});

describe('JourneyTarget + StoryBar', () => {
  it('rings the current target, and the bar shows step, person and narration', async () => {
    await render(
      <JourneyProvider>
        <JourneyTarget id="home-progress"><Text>progress</Text></JourneyTarget>
      </JourneyProvider>,
    );
    expect(screen.queryByTestId('storybar')).toBeNull();
    await act(async () => useJourney.getState().start(sample.id));
    expect(screen.getByText('1/3')).toBeTruthy();
    expect(screen.getByText('Siti')).toBeTruthy();
    expect(screen.getByText(/Siti starts her day/)).toBeTruthy();
    expect(screen.queryByTestId('journey-target-home-progress')).toBeNull();

    await fireEvent.press(screen.getByTestId('storybar-next'));
    expect(screen.getByText('2/3')).toBeTruthy();
    expect(screen.getByText('Mei Ling (Mum)')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('journey-target-home-progress'));
    expect(screen.getByText('3/3')).toBeTruthy();
    expect(screen.getByText('Finish')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('storybar-back'));
    expect(screen.getByText('2/3')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('storybar-exit'));
    expect(screen.queryByTestId('storybar')).toBeNull();
    expect(screen.getByText('progress')).toBeTruthy();
  });
});

describe('JourneyPicker (/demo)', () => {
  it('lists journeys and starts one', async () => {
    await render(<JourneyPicker />);
    expect(screen.getByText('Try a story')).toBeTruthy();
    expect(screen.getByText("Siti's first morning")).toBeTruthy();
    expect(screen.getByText('1 min')).toBeTruthy();
    await fireEvent.press(screen.getByTestId(`journey-${sample.id}`));
    expect(useJourney.getState().journeyId).toBe(sample.id);
  });

  it('switches person and lands on their first tab', async () => {
    useJourney.getState().start(sample.id);
    await render(<JourneyPicker />);
    expect(screen.getByTestId(`current-${persona()}`, { includeHiddenElements: true })).toBeTruthy();
    await fireEvent.press(screen.getByTestId(`view-as-${DEMO_IDS.viewer}`));
    expect(persona()).toBe(DEMO_IDS.viewer);
    expect(useJourney.getState().journeyId).toBeNull();
    expect(router.replace).toHaveBeenLastCalledWith('/viewer');
  });

  it('resets demo data and closes', async () => {
    useSession.getState().switchMember(DEMO_IDS.helper);
    await render(<JourneyPicker />);
    await fireEvent.press(screen.getByTestId('demo-reset'));
    expect(persona()).toBe(DEMO_IDS.owner);
    await fireEvent.press(screen.getByTestId('screen-back'));
    expect(router.replace).toHaveBeenLastCalledWith('/');
    (router.canGoBack as jest.Mock).mockReturnValueOnce(true);
    await fireEvent.press(screen.getByTestId('screen-back'));
    expect(router.back).toHaveBeenCalled();
  });
});
