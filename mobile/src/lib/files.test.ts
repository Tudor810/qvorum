import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { printHtml, shareCsv } from './files';

const mockFiles = new Map<string, string>();
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  File: class {
    uri: string;
    constructor(folder: string, name: string) {
      this.uri = `${folder}/${name}`;
    }
    async write(text: string) {
      mockFiles.set(this.uri, text);
    }
  },
}));
jest.mock('expo-print', () => ({ printAsync: jest.fn(async () => undefined) }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => undefined) }));

it.each(['Month;Amount', '\uFEFFMonth;Amount'])('shares a CSV file with exactly one BOM', async (text) => {
  await shareCsv(text, 'payments.csv');
  expect(mockFiles.get('file:///cache/payments.csv')).toBe('\uFEFFMonth;Amount');
  expect(Sharing.shareAsync).toHaveBeenLastCalledWith(
    'file:///cache/payments.csv',
    expect.objectContaining({ mimeType: 'text/csv' }),
  );
});

it('does not take a closed print window for an error, but reports the others', async () => {
  jest.mocked(Print.printAsync).mockRejectedValueOnce(Object.assign(new Error(), { code: 'ERR_PRINT_INCOMPLETE' }));
  await printHtml('<p>1</p>');
  jest.mocked(Print.printAsync).mockRejectedValueOnce(new Error('no printer'));
  await expect(printHtml('<p>1</p>')).rejects.toThrow('no printer');
});
