// Answers for everything the home page asks, with nothing waiting. For the tests that only pass through it.
import { respond } from './server';

export function respondEmptyHome() {
  for (const path of ['/apartments/2/bills', '/apartments/2/meters', '/votes', '/announcements', '/issues?mine=true']) {
    respond(`GET ${path}`, 200, []);
  }
}
