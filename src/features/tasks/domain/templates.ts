import type { CareArea, CareProfile } from '@/core/session/types';
import { TEMPLATE_ROWS, TEMPLATE_STEPS, type TemplateCategory } from './template-data';

export type { TemplateCategory };

export interface TaskTemplate {
  readonly id: string;
  readonly icon: string;
  /** i18n key in the `tasks` namespace. */
  readonly nameKey: string;
  /** i18n keys in the `tasks` namespace. */
  readonly defaultSteps?: readonly string[];
  readonly category: TemplateCategory;
  /** M — care-area templates only show when that care area is on for the household. */
  readonly careArea?: CareArea;
}

export const TEMPLATE_CATEGORIES: readonly TemplateCategory[] = ['cleaning', 'cooking', 'laundry', 'kids', 'elderly', 'pets', 'errands'];

const CARE_BY_CATEGORY: Partial<Record<TemplateCategory, CareArea>> = { kids: 'children', elderly: 'elderly', pets: 'pets' };

export const TEMPLATES: readonly TaskTemplate[] = TEMPLATE_ROWS.map(([id, icon, category]) => {
  const steps = TEMPLATE_STEPS[id];
  const careArea = CARE_BY_CATEGORY[category];
  return {
    id,
    icon,
    nameKey: `templates.${id}`,
    category,
    ...(steps ? { defaultSteps: steps.map((s) => `templateSteps.${id}_${s}`) } : {}),
    ...(careArea ? { careArea } : {}),
  };
});

export function findTemplate(id: string | undefined): TaskTemplate | undefined {
  return id ? TEMPLATES.find((t) => t.id === id) : undefined;
}

/** Templates for this household: care-area templates are hidden when that area is off. */
export function templatesFor(care: CareProfile | undefined, category?: TemplateCategory): TaskTemplate[] {
  return TEMPLATES.filter((t) => (!t.careArea || (care?.[t.careArea] ?? false)) && (!category || t.category === category));
}

/** Case-insensitive search over the (translated) names. */
export function searchTemplates(list: readonly TaskTemplate[], query: string, nameOf: (t: TaskTemplate) => string): TaskTemplate[] {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return [...list];
  return list.filter((t) => nameOf(t).toLocaleLowerCase().includes(q));
}
