import { Linking } from 'react-native';

import { useT } from '@/core/i18n';
import { Button, ListGroup, ListRow } from '@/core/ui';
import type { DoctorContact } from '../domain/types';

const dial = (phone: string) => void Linking.openURL(`tel:${phone.replace(/[^+\d]/g, '')}`);

/** Doctor and clinic, each with a one-tap call button. Renders nothing when neither is set. */
export function ContactRows({ contacts }: { contacts: DoctorContact }) {
  const { t } = useT('careElderly');
  const rows = [
    contacts.doctorName || contacts.doctorPhone
      ? { key: 'doctor', icon: 'medical' as const, tone: 'teal' as const, name: contacts.doctorName ?? t('profile.doctorName'), phone: contacts.doctorPhone, sub: contacts.clinicName }
      : null,
    contacts.clinicName || contacts.clinicPhone
      ? { key: 'clinic', icon: 'building' as const, tone: 'sky' as const, name: contacts.clinicName ?? t('profile.clinicName'), phone: contacts.clinicPhone, sub: contacts.clinicPhone }
      : null,
  ].filter((r) => r !== null);
  if (rows.length === 0) return null;
  return (
    <ListGroup testID="ce-contacts">
      {rows.map((r) => (
        <ListRow
          key={r.key}
          icon={r.icon}
          tone={r.tone}
          title={r.name}
          subtitle={r.key === 'doctor' ? (r.phone ?? r.sub) : r.sub}
          right={r.phone ? (
            <Button
              kind="secondary"
              icon="phone"
              iconOnly
              label={t('ui.callName', { name: r.name })}
              onPress={() => dial(r.phone as string)}
              testID={r.key === 'clinic' ? 'ce-call-clinic' : 'ce-call-doctor'}
            />
          ) : undefined}
        />
      ))}
    </ListGroup>
  );
}
