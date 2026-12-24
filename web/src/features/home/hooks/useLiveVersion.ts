// Changes every time a live notification arrives (not when it is dismissed), so the page can load its data again.
import { useState } from 'react'
import { useNotifications } from '../../notifications'

export function useLiveVersion(): number {
  const { live } = useNotifications()
  const [version, setVersion] = useState(live?.id ?? 0)
  if (live && live.id !== version) setVersion(live.id)
  return version
}
