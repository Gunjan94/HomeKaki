import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { spacing } from '@/core/theme/tokens';
import { Card, Chip, EmptyState, ListGroup, ListRow, TextField, type IconName } from '@/core/ui';
import { searchTemplates, TEMPLATE_CATEGORIES, templatesFor, type TaskTemplate, type TemplateCategory } from '../domain/templates';
import { CATEGORY_TONE, iconFor } from './icons';

const CATEGORY_ICON: Readonly<Record<TemplateCategory, IconName>> = {
  cleaning: 'sparkle', cooking: 'utensils', laundry: 'shirt', kids: 'school', elderly: 'heart', pets: 'paw', errands: 'cart',
};

/** B2 — browse the template library by category or search across every category. */
export function TemplatePicker({ onPick }: { readonly onPick: (t: TaskTemplate) => void }) {
  const { t } = useT('tasks');
  const care = useSession((s) => s.household?.care);
  const [category, setCategory] = useState<TemplateCategory>('cleaning');
  const [query, setQuery] = useState('');
  const available = useMemo(() => templatesFor(care), [care]);
  const categories = TEMPLATE_CATEGORIES.filter((c) => available.some((x) => x.category === c));
  const shown = query.trim()
    ? searchTemplates(available, query, (x) => t(x.nameKey))
    : available.filter((x) => x.category === category);
  return (
    <View style={styles.wrap}>
      <TextField label={t('templatesPicker.search')} value={query} onChangeText={setQuery} testID="template-search" />
      {query.trim() ? null : (
        <View style={styles.chips}>
          {categories.map((c) => (
            <Chip key={c} icon={CATEGORY_ICON[c]} label={t(`categories.${c}`)} selected={c === category} onPress={() => setCategory(c)} testID={`category-${c}`} />
          ))}
        </View>
      )}
      {shown.length === 0 ? (
        <Card padded={false}>
          <EmptyState icon="search" tone="sand" message={t('templatesPicker.none')} />
        </Card>
      ) : (
        <ListGroup>
          {shown.map((x) => (
            <ListRow
              key={x.id}
              icon={iconFor(x.icon, CATEGORY_ICON[x.category])}
              tone={CATEGORY_TONE[x.category]}
              title={t(x.nameKey)}
              subtitle={x.defaultSteps ? t('steps.count', { count: x.defaultSteps.length }) : undefined}
              onPress={() => onPick(x)}
              testID={`template-${x.id}`}
            />
          ))}
        </ListGroup>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
