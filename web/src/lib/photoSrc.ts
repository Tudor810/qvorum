/**
 * Where to load a photo from. The contract does not fix the URL format yet: a full address (or a data:
 * URL from the mocks) is used as is; a path like /files/issues/7.jpg is taken as relative to the server.
 */
export function photoSrc(url: string): string {
  if (/^(https?:|data:|blob:)/.test(url)) return url
  return `${import.meta.env.VITE_API_URL.replace(/\/+$/, '')}${url.startsWith('/') ? '' : '/'}${url}`
}
