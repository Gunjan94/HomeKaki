import { Alert, Linking } from 'react-native';

import { formatPhone, telUrl } from '../domain/phone';

/** Opens the phone dialer; if the device cannot call (tablet, simulator) the number is shown so it can be dialled by hand. */
export async function dial(phone: string, failMessage: (number: string) => string): Promise<void> {
  try {
    await Linking.openURL(telUrl(phone));
  } catch {
    Alert.alert(failMessage(formatPhone(phone)));
  }
}
