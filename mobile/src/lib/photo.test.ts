import * as ImagePicker from 'expo-image-picker';
import { photoSrc, pickPhoto } from './photo';

jest.mock('expo-file-system', () => ({
  File: class {
    size = 1000;
    type = 'image/jpeg';
  },
}));
jest.mock('expo-image-picker', () => ({
  UIImagePickerPreferredAssetRepresentationMode: { Compatible: 'compatible' },
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: 'file:///a.jpg', mimeType: 'image/jpeg' }] })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));

it('takes a photo, compressed and as JPEG', async () => {
  expect(await pickPhoto('camera')).toMatchObject({ uri: 'file:///a.jpg', type: 'image/jpeg', size: 1000 });
  expect(ImagePicker.launchCameraAsync).toHaveBeenCalledWith(
    expect.objectContaining({ quality: 0.5, preferredAssetRepresentationMode: 'compatible' }),
  );
});

it('does not open the camera without permission', async () => {
  jest.mocked(ImagePicker.launchCameraAsync).mockClear();
  jest.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);
  expect(await pickPhoto('camera')).toBe('DENIED');
  expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
});

it('returns nothing when the user gives up', async () => {
  expect(await pickPhoto('gallery')).toBeNull();
});

it('completes the path the server sends', () => {
  const before = process.env.EXPO_PUBLIC_API_URL;
  process.env.EXPO_PUBLIC_API_URL = 'http://server.test:8080/';
  expect(photoSrc('/photos/readings/1.jpg?expires=1')).toBe('http://server.test:8080/photos/readings/1.jpg?expires=1');
  if (before === undefined) delete process.env.EXPO_PUBLIC_API_URL;
  else process.env.EXPO_PUBLIC_API_URL = before;
  expect(photoSrc('https://x.test/1.jpg')).toBe('https://x.test/1.jpg');
});
