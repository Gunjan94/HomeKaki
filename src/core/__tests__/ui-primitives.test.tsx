import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

import { initI18n } from '@/core/i18n';
import {
  colors, elevation, fontSize, helperMinTouch, minTouch, motion, radius, ramp, roleColors, semantic, tones, typeScale,
} from '@/core/theme/tokens';
import { fontFamilyFor, fontsBundled, NOTO_FAMILY, WEB_STACK } from '@/core/theme/fonts';
import {
  AppText, Avatar, AvatarStack, Button, Card, Chip, EmptyState, Glyph, Icon, ICON_NAMES, IconTile, isIconName, ListGroup, ListRow,
  Pill, ProgressRing, SectionHeader, SegmentedControl, StatusPill, TextField,
} from '@/core/ui';
import { initials } from '@/core/ui/Avatar';
import { ringOffset } from '@/core/ui/ProgressRing';
import { textStyleFor } from '@/core/ui/AppText';
import { ICONS } from '@/core/ui/icons/paths';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), replace: jest.fn() } }));

const hidden = { includeHiddenElements: true };
const flat = (s: unknown) => StyleSheet.flatten(s as never) as Record<string, unknown>;

beforeAll(() => initI18n('en'));

describe('tokens', () => {
  it('matches direction A brand colours', () => {
    expect(colors.primary).toBe('#136B62');
    expect(colors.accent).toBe('#DC6A47');
    expect(colors.background).toBe('#F7F2EB');
    expect(ramp.teal[50]).toBe('#EEF7F5');
    expect(semantic.danger.text).toBe('#B3392A');
  });

  it('keeps legacy keys used by feature screens', () => {
    for (const k of ['primary', 'accent', 'background', 'surface', 'text', 'textMuted', 'border', 'danger', 'dangerSoft', 'success', 'warning'] as const) {
      expect(typeof colors[k]).toBe('string');
    }
    expect(fontSize.body).toBe(16);
    expect(fontSize.bodyLarge).toBe(18);
  });

  it('has the touch targets, radii, motion and elevation the POC uses', () => {
    expect(minTouch).toBe(48);
    expect(helperMinTouch).toBe(56);
    expect(radius.lg).toBe(20);
    expect(motion.toastVisible).toBe(4000);
    expect(elevation[0]).toEqual({});
    expect(elevation[3].elevation).toBeGreaterThan(elevation[1].elevation ?? 0);
    expect(typeScale.display).toMatchObject({ size: 34, line: 41 });
  });

  it('gives every role and tone a colour pair', () => {
    for (const role of ['owner', 'coEmployer', 'family', 'helper', 'viewer'] as const) {
      expect(roleColors[role].bg).toMatch(/^#/);
    }
    for (const tone of Object.values(tones)) expect(tone.fg).toMatch(/^#/);
  });
});

describe('fonts', () => {
  it('falls back to the system font when Noto Sans is not bundled', () => {
    expect(fontsBundled()).toBe(false);
    expect(NOTO_FAMILY.bold).toMatch(/NotoSans/);
    expect(WEB_STACK).toMatch(/Noto Sans/);
    expect(fontFamilyFor('regular')).toBeUndefined();
  });
});

describe('icons', () => {
  it('ports every POC icon with a typed name', () => {
    expect(ICON_NAMES.length).toBeGreaterThanOrEqual(70);
    for (const n of ['home', 'sos', 'check', 'speak', 'chev-r', 'wallet', 'pill'] as const) expect(ICONS[n]).toBeDefined();
    expect(isIconName('home')).toBe(true);
    expect(isIconName('🛒')).toBe(false);
  });

  it('renders Icon, IconTile and an emoji Glyph fallback', async () => {
    await render(
      <>
        <Icon name="home" />
        <IconTile name="pill" tone="plum" size="lg" />
        <Glyph icon="cart" />
        <Glyph icon="🛒" />
      </>,
    );
    expect(screen.getByTestId('icon-home', hidden)).toBeTruthy();
    expect(screen.getByTestId('tile-pill', hidden)).toBeTruthy();
    expect(screen.getByTestId('icon-cart', hidden)).toBeTruthy();
    expect(screen.getByText('🛒')).toBeTruthy();
  });
});

describe('AppText', () => {
  it('maps variants to the type scale and supports tabular + eyebrow', async () => {
    await render(
      <>
        <AppText variant="title1">Big</AppText>
        <AppText tabular>09:30</AppText>
        <AppText eyebrow>Friday</AppText>
      </>,
    );
    expect(flat(screen.getByText('Big').props.style).fontSize).toBe(28);
    expect(flat(screen.getByText('09:30').props.style).fontVariant).toEqual(['tabular-nums']);
    expect(flat(screen.getByText('Friday').props.style).textTransform).toBe('uppercase');
  });

  it('scales sizes with large text', () => {
    expect(textStyleFor('body', undefined, 1.3).fontSize).toBeCloseTo(16 * 1.3);
  });
});

describe('Avatar', () => {
  it('derives initials', () => {
    expect(initials('Mei Ling (Mum)')).toBe('ML');
    expect(initials('Siti')).toBe('S');
    expect(initials('')).toBe('?');
  });

  it('renders role colours and stacks', async () => {
    await render(
      <>
        <Avatar name="Siti" role="helper" testID="av" />
        <AvatarStack people={[{ name: 'Mei Ling', role: 'owner' }, { name: 'Ethan' }]} />
      </>,
    );
    expect(flat(screen.getByTestId('av').props.style).backgroundColor).toBe(roleColors.helper.bg);
    expect(screen.getByText('ML')).toBeTruthy();
    expect(screen.getByText('E')).toBeTruthy();
  });
});

describe('Button', () => {
  it('fires onPress and shows label + icon', async () => {
    const onPress = jest.fn();
    await render(<Button label="Give medicine" icon="pill" size="lg" onPress={onPress} testID="b" />);
    await fireEvent.press(screen.getByTestId('b'));
    expect(onPress).toHaveBeenCalled();
    expect(screen.getByTestId('icon-pill', hidden)).toBeTruthy();
    expect(flat(screen.getByTestId('b').props.style).minHeight).toBe(56);
  });

  it('is blocked while loading or disabled', async () => {
    const onPress = jest.fn();
    await render(
      <>
        <Button label="Save" loading onPress={onPress} testID="l" />
        <Button label="Save" disabled kind="danger" onPress={onPress} testID="d" />
      </>,
    );
    await fireEvent.press(screen.getByTestId('l'));
    await fireEvent.press(screen.getByTestId('d'));
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByTestId('l').props.accessibilityState).toMatchObject({ busy: true });
  });

  it('supports icon-only buttons and legacy emoji icons', async () => {
    await render(
      <>
        <Button label="More" icon="more" iconOnly kind="glass" onPress={jest.fn()} />
        <Button label="Reset" icon="↺" kind="ghost" compact onPress={jest.fn()} />
      </>,
    );
    expect(screen.getByLabelText('More')).toBeTruthy();
    expect(screen.queryByText('More')).toBeNull();
    expect(screen.getByText('↺')).toBeTruthy();
  });
});

describe('Card', () => {
  it('renders elevation and tone, and becomes pressable with onPress', async () => {
    const onPress = jest.fn();
    await render(
      <>
        <Card testID="c1" elevation={3} tone="warning"><Text>A</Text></Card>
        <Card testID="c2" onPress={onPress} accessibilityLabel="Open"><Text>B</Text></Card>
      </>,
    );
    expect(flat(screen.getByTestId('c1').props.style).borderRadius).toBe(20);
    await fireEvent.press(screen.getByLabelText('Open'));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('ListRow + ListGroup', () => {
  it('shows tile, title, subtitle, value and chevron', async () => {
    const onPress = jest.fn();
    await render(
      <ListGroup testID="g">
        <ListRow icon="wallet" tone="amber" title="Petty cash" subtitle="This week" value="S$40" chevron onPress={onPress} testID="r1" />
        <ListRow icon="👵" title="Ah Ma" />
      </ListGroup>,
    );
    expect(screen.getByTestId('tile-wallet', hidden)).toBeTruthy();
    expect(screen.getByText('S$40')).toBeTruthy();
    expect(screen.getByTestId('icon-chev-r', hidden)).toBeTruthy();
    expect(screen.getByText('👵')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('r1'));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('SectionHeader, Chip, StatusPill, EmptyState', () => {
  it('section header shows a count and action', async () => {
    const onAction = jest.fn();
    await render(<SectionHeader title="Morning" icon="sun" count="3 left" actionLabel="See all" onAction={onAction} />);
    expect(screen.getByText('Morning')).toBeTruthy();
    expect(screen.getByText(/3 left/)).toBeTruthy();
    await fireEvent.press(screen.getByText('See all'));
    expect(onAction).toHaveBeenCalled();
  });

  it('chip toggles selection state', async () => {
    const onPress = jest.fn();
    await render(<Chip label="Milk" selected onPress={onPress} testID="chip" />);
    expect(screen.getByTestId('chip').props.accessibilityState).toMatchObject({ selected: true });
    await fireEvent.press(screen.getByTestId('chip'));
    expect(onPress).toHaveBeenCalled();
  });

  it('status pill and legacy pill render labels', async () => {
    await render(
      <>
        <StatusPill label="Late" tone="danger" icon="alert" testID="sp" />
        <Pill label="OK" tone="success" />
      </>,
    );
    expect(screen.getByText('Late')).toBeTruthy();
    expect(screen.getByTestId('icon-alert', hidden)).toBeTruthy();
    expect(screen.getByText('OK')).toBeTruthy();
  });

  it('empty state shows message and action', async () => {
    const onAction = jest.fn();
    await render(<EmptyState title="All clear" message="Nothing needs you" actionLabel="Add" onAction={onAction} testID="es" />);
    expect(screen.getByText('Nothing needs you')).toBeTruthy();
    await fireEvent.press(screen.getByText('Add'));
    expect(onAction).toHaveBeenCalled();
  });
});

describe('SegmentedControl', () => {
  it('selects a segment', async () => {
    const onChange = jest.fn();
    await render(
      <SegmentedControl
        options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }]}
        value="day"
        onChange={onChange}
        accessibilityLabel="Range"
      />,
    );
    expect(screen.getByTestId('segment-day').props.accessibilityState).toMatchObject({ selected: true });
    await fireEvent.press(screen.getByTestId('segment-week'));
    expect(onChange).toHaveBeenCalledWith('week');
  });
});

describe('ProgressRing', () => {
  it('computes the dash offset, clamped', () => {
    expect(ringOffset(0, 10, 100)).toBe(100);
    expect(ringOffset(5, 10, 100)).toBe(50);
    expect(ringOffset(20, 10, 100)).toBe(0);
    expect(ringOffset(1, 0, 100)).toBe(100);
  });

  it('renders children and an accessible value', async () => {
    await render(<ProgressRing value={3} max={8} accessibilityLabel="3 of 8 done"><Text>3/8</Text></ProgressRing>);
    expect(screen.getByLabelText('3 of 8 done')).toBeTruthy();
    expect(screen.getByText('3/8')).toBeTruthy();
  });
});

describe('TextField', () => {
  it('edits text and shows errors', async () => {
    const onChangeText = jest.fn();
    await render(<TextField label="Name" value="" onChangeText={onChangeText} error="Required" testID="tf" />);
    await fireEvent.changeText(screen.getByTestId('tf'), 'Siti');
    await fireEvent(screen.getByTestId('tf'), 'focus');
    await fireEvent(screen.getByTestId('tf'), 'blur');
    expect(onChangeText).toHaveBeenCalledWith('Siti');
    expect(screen.getByText('Required')).toBeTruthy();
  });
});
