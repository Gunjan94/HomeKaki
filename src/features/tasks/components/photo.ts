import * as ImagePicker from 'expo-image-picker';

export type PhotoResult = { readonly status: 'ok'; readonly uri: string } | { readonly status: 'denied' } | { readonly status: 'cancelled' };

/** Pick or take a photo (B5/B7), asking for permission first; never throws. */
export async function pickPhoto(source: 'camera' | 'library'): Promise<PhotoResult> {
  try {
    const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return { status: 'denied' };
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6, allowsEditing: false };
    const res = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    const uri = res.canceled ? undefined : res.assets?.[0]?.uri;
    return uri ? { status: 'ok', uri } : { status: 'cancelled' };
  } catch {
    return { status: 'denied' };
  }
}
