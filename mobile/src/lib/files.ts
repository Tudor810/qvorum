// Getting documents out of the app: a CSV through the phone's share menu, a page through its print window.
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

/** Opens the share menu, where the file can be saved, sent or opened. In the browser it is downloaded. */
export async function shareCsv(text: string, fileName: string) {
  // The BOM makes Excel read the file as UTF-8. Reading a response may already have removed it.
  const content = `\uFEFF${text.replace(/^\uFEFF/, '')}`;
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    Object.assign(document.createElement('a'), { href: url, download: fileName }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); // some browsers read it only after the click
    return;
  }
  const file = new File(Paths.cache, fileName);
  await file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' });
}

/** Opens the phone's print window, which can also save as PDF. */
export async function printHtml(html: string) {
  try {
    await Print.printAsync({ html });
  } catch (err) {
    // iPhones report closing the window without printing as an error.
    if ((err as { code?: string } | null)?.code !== 'ERR_PRINT_INCOMPLETE') throw err;
  }
}
