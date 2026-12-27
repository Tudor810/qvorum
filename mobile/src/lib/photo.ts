// Photos: taking or choosing one to upload, and showing the ones on the server.
import type { PhotoInfo, UploadFile } from '@qvorum/shared';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

export interface Photo extends PhotoInfo {
  /** Where the photo is on the phone, to show it before sending. */
  uri: string;
  file: UploadFile;
}

export type PhotoSource = 'camera' | 'gallery';

const OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  // Compressed: a photo straight from the camera can pass the server's 5 MB limit.
  quality: 0.5,
  // iPhones keep photos as HEIC, which the server does not take: ask for JPEG.
  preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
};

/** Opens the camera or the gallery. 'DENIED': no permission for the camera; null: the user gave up. */
export async function pickPhoto(source: PhotoSource): Promise<Photo | 'DENIED' | null> {
  if (source === 'camera' && Platform.OS !== 'web') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return 'DENIED';
  }
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(OPTIONS)
      : await ImagePicker.launchImageLibraryAsync(OPTIONS);
  const asset = result.assets?.[0];
  if (!asset) return null;

  // asset.file exists only in the browser.
  const file = asset.file ?? new File(asset.uri);
  return { uri: asset.uri, file, type: asset.mimeType ?? file.type, size: file.size };
}

/** The full address of a photo; the server sends a path, already signed (contract, UC5). */
export function photoSrc(url: string): string {
  if (/^(https?|data|blob|file):/.test(url)) return url;
  return `${(process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '')}${url.startsWith('/') ? '' : '/'}${url}`;
}
