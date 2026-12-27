import { strings } from '@qvorum/shared';
import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { tokenStore } from '@/lib/api';
import { resident } from '@/test/fixtures';
import { respondEmptyHome } from '@/test/home';
import { respond } from '@/test/server';

const openApp = (initialUrl: string) => renderRouter('./src/app', { initialUrl });

beforeEach(() => {
  tokenStore.set('jwt-1');
  respond('GET /auth/me', 200, resident);
});

it('shows who is logged in', async () => {
  await openApp('/more');
  expect(await screen.findByText('Ana Popescu')).toBeTruthy();
  expect(screen.getByText(resident.email)).toBeTruthy();
});

it.each([
  [strings.residentNav.meters, '/meters'],
  [strings.residentNav.occupants, '/occupants'],
  [strings.residentNav.issues, '/issues'],
  [strings.residentNav.notifications, '/notifications'],
  [strings.residentNav.profile, '/profile'],
])('opens %s', async (name, path) => {
  await openApp('/more');
  await fireEvent.press(await screen.findByRole('link', { name }));
  expect(screen).toHavePathname(path);
});

it('has the tabs behind a page that was opened directly', async () => {
  respond('GET /me', 200, resident);
  respondEmptyHome();
  await openApp('/profile');
  await screen.findByText(strings.profile.detailsTitle);
  await testRouter.back();
  expect(screen).toHavePathname('/');
});
