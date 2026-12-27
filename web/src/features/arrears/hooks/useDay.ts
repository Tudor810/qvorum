// The day the arrears are calculated at. It lives in the address, so the details page and a refresh keep it.
import { useSearchParams } from 'react-router'
import { parseDay } from '../utils/date'

export function useDay() {
  const [searchParams, setSearchParams] = useSearchParams()
  return {
    day: parseDay(searchParams.get('date')),
    changeDay: (day: string) => setSearchParams({ date: day }, { replace: true }),
  }
}
