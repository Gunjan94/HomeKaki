import * as Clipboard from 'expo-clipboard';
import { Linking, Share } from 'react-native';

export async function shareText(message: string, title?: string): Promise<void> {
  try {
    await Share.share({ message, title });
  } catch {
    // user dismissed or share sheet unavailable — nothing to do
  }
}

/** Opens WhatsApp with the text; falls back to the system share sheet if WhatsApp isn't installed. */
export async function shareOnWhatsApp(message: string): Promise<void> {
  try {
    await Linking.openURL(`whatsapp://send?text=${encodeURIComponent(message)}`);
  } catch {
    await shareText(message);
  }
}

export async function copyText(text: string): Promise<void> {
  await Clipboard.setStringAsync(text);
}
