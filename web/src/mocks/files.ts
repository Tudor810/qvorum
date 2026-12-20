// Helpers for uploaded files in the mocks: photos become data: URLs, so no file server is needed.

/** The upload from a multipart field, or null. Checked by shape: in Node tests it is another File class. */
export function uploadedFile(entry: FormDataEntryValue | null): File | null {
  return typeof entry === 'object' && entry !== null && entry.size > 0 ? entry : null
}

export async function toDataUrl(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return `data:${file.type || 'image/jpeg'};base64,${btoa(binary)}`
}
