// The session through the real routes: login, first-login password, restore, log out.
import { strings } from '@qvorum/shared';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { session, tokenStore } from '@/lib/api';
import { resident } from '@/test/fixtures';
import { respondEmptyHome } from '@/test/home';
import { requests, respond } from '@/test/server';

const openApp = (initialUrl = '/') => renderRouter('./src/app', { initialUrl });
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const type = async (label: string, text: string) => fireEvent.changeText(await screen.findByLabelText(label), text);
const homeTab = () => screen.findByText(strings.mobile.tabs.more);

async function logIn(email = resident.email, password = 'Secret123') {
  await type(strings.auth.email, email);
  await type(strings.auth.password, password);
  await press(strings.auth.logIn);
}

beforeEach(respondEmptyHome);

describe('login', () => {
  it('checks the fields before asking the server', async () => {
    await openApp();
    await press(strings.auth.logIn);
    expect(await screen.findByText(strings.auth.emailRequired)).toBeTruthy();
    expect(screen.getByText(strings.auth.passwordRequired)).toBeTruthy();
    await type(strings.auth.email, 'ana');
    await press(strings.auth.logIn);
    expect(await screen.findByText(strings.auth.emailInvalid)).toBeTruthy();
    expect(requests).toHaveLength(0);
  });

  it('opens the tabs and saves the token', async () => {
    respond('POST /auth/login', 200, { token: 'jwt-1', user: resident });
    await openApp();
    await logIn(` ${resident.email} `);
    expect(await homeTab()).toBeTruthy();
    expect(screen).toHavePathname('/');
    expect(requests[0].body).toEqual({ email: resident.email, password: 'Secret123' });
    expect(tokenStore.get()).toBe('jwt-1');
  });

  it.each([
    [401, undefined, strings.auth.invalidCredentials],
    [403, { message: 'Confirm your email first.' }, 'Confirm your email first.'],
    [429, undefined, strings.auth.tooManyAttempts],
    [500, undefined, strings.common.genericError],
    ['offline', undefined, strings.auth.networkError],
  ] as const)('explains the answer %s', async (status, body, message) => {
    respond('POST /auth/login', status, body);
    await openApp();
    await logIn();
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(tokenStore.get()).toBeNull();
  });

  it('shows and hides the password', async () => {
    await openApp();
    expect((await screen.findByLabelText(strings.auth.password)).props.secureTextEntry).toBe(true);
    await press(strings.auth.showPassword);
    expect(screen.getByLabelText(strings.auth.password).props.secureTextEntry).toBe(false);
  });

  it('sends an administrator to the web app', async () => {
    respond('POST /auth/login', 200, { token: 'jwt-1', user: { ...resident, roles: ['ADMINISTRATOR'] } });
    respond('POST /auth/logout', 204);
    await openApp();
    await logIn();
    expect(await screen.findByText(strings.mobile.webOnlyTitle)).toBeTruthy();
    await press(strings.auth.logOut);
    expect(await screen.findByRole('button', { name: strings.auth.logIn })).toBeTruthy();
  });
});

describe('first login', () => {
  const fill = async (current: string, next: string, repeat = next) => {
    await type(strings.changePassword.currentPassword, current);
    await type(strings.changePassword.newPassword, next);
    await type(strings.changePassword.confirmPassword, repeat);
    await press(strings.changePassword.submit);
  };

  beforeEach(async () => {
    tokenStore.set('jwt-1');
    respond('GET /auth/me', 200, { ...resident, mustChangePassword: true });
    await openApp();
  });

  it('checks the new password', async () => {
    await fill('Temp1234', 'short', 'other');
    expect(await screen.findByText(strings.changePassword.newWeak)).toBeTruthy();
    expect(screen.getByText(strings.changePassword.mismatch)).toBeTruthy();
    await fill('Temp1234', 'Temp1234');
    expect(await screen.findByText(strings.changePassword.newSameAsCurrent)).toBeTruthy();
    expect(requests.map((r) => r.route)).toEqual(['GET /auth/me']);
  });

  it('opens the tabs after the password was changed', async () => {
    respond('PUT /me/password', 204);
    await fill('Temp1234', 'Better1234');
    expect(await homeTab()).toBeTruthy();
    expect(requests.find((r) => r.route === 'PUT /me/password')).toMatchObject({ body: { currentPassword: 'Temp1234', newPassword: 'Better1234' } });
  });

  it('keeps the user logged in when the temporary password is wrong', async () => {
    respond('PUT /me/password', 401, { message: 'Wrong password.' });
    await fill('Wrong1234', 'Better1234');
    expect(await screen.findByText(strings.changePassword.currentWrong)).toBeTruthy();
    expect(tokenStore.get()).toBe('jwt-1');
  });
});

describe('saved session', () => {
  beforeEach(() => tokenStore.set('jwt-1'));

  it('opens the app without a new login', async () => {
    respond('GET /auth/me', 200, resident);
    await openApp();
    expect(await homeTab()).toBeTruthy();
    expect(requests[0].token).toBe('jwt-1');
  });

  it('asks for a login when the token is no longer valid', async () => {
    respond('GET /auth/me', 401);
    await openApp();
    expect(await screen.findByRole('button', { name: strings.auth.logIn })).toBeTruthy();
    expect(tokenStore.get()).toBeNull();
  });

  it('keeps the token without a connection and tries again', async () => {
    respond('GET /auth/me', 'offline');
    await openApp();
    expect(await screen.findByText(strings.auth.networkError)).toBeTruthy();
    expect(tokenStore.get()).toBe('jwt-1');
    respond('GET /auth/me', 200, resident);
    await press(strings.mobile.tryAgain);
    expect(await homeTab()).toBeTruthy();
  });

  it('goes to the login page when the session ends while the app is open', async () => {
    respond('GET /auth/me', 200, resident);
    await openApp();
    await homeTab();
    respond('GET /auth/me', 401);
    session.onUnauthorized();
    expect(await screen.findByRole('button', { name: strings.auth.logIn })).toBeTruthy();
  });

  it('logs out at once, also without a connection', async () => {
    respond('GET /auth/me', 200, resident);
    respond('POST /auth/logout', 'offline');
    await openApp('/more');
    await press(strings.auth.logOut);
    expect(await screen.findByRole('button', { name: strings.auth.logIn })).toBeTruthy();
    await waitFor(() => expect(requests.find((r) => r.route === 'POST /auth/logout')?.token).toBe('jwt-1'));
    expect(tokenStore.get()).toBeNull();
  });
});
