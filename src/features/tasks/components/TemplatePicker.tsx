import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { useT } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { spacing } from '@/core/theme/tokens';
import { Card, Chip, ListRow, Row, TextField } from '@/core/ui';
import { searchTemplates, TEMPLATE_CATEGORIES, templatesFor, type TaskTemplate, type TemplateCategory } from '../domain/templates';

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
    <View style={{ gap: spacing.md }}>
      <TextField label={t('templatesPicker.search')} value={query} onChangeText={setQuery} testID="template-search" />
      {query.trim() ? null : (
        <Row wrap>
          {categories.map((c) => (
            <Chip key={c} label={t(`categories.${c}`)} selected={c === category} onPress={() => setCategory(c)} testID={`category-${c}`} />
          ))}
        </Row>
      )}
      <Card>
        {shown.map((x) => (
          <ListRow key={x.id} icon={x.icon} title={t(x.nameKey)} subtitle={x.defaultSteps ? t('steps.count', { count: x.defaultSteps.length }) : undefined}
            onPress={() => onPick(x)} testID={`template-${x.id}`} />
        ))}
      </Card>
    </View>
  );
}
