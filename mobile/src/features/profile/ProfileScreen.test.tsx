// UC2 through the real routes. The rules themselves are tested in web/src/features/profile/utils.
import { strings } from '@qvorum/shared';
import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { tokenStore } from '@/lib/api';
import { resident } from '@/test/fixtures';
import { requests, respond } from '@/test/server';

const t = strings.profile;
const ana = { ...resident, phone: '+40 722 123 456' };

const type = async (label: string, text: string) => fireEvent.changeText(await screen.findByLabelText(label), text);
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const sent = (route: string) => requests.filter((r) => r.route === route);
const value = (label: string) => screen.getByLabelText(label).props.value;

beforeEach(() => {
  tokenStore.set('jwt-1');
  respond('GET /auth/me', 200, ana);
  respond('GET /me', 200, ana);
});

const openProfile = () => renderRouter('./src/app', { initialUrl: '/profile' });

it('shows the profile', async () => {
  await openProfile();
  await screen.findByLabelText(t.firstName);
  expect(value(t.firstName)).toBe('Ana');
  expect(value(t.lastName)).toBe('Popescu');
  expect(value(t.phone)).toBe(ana.phone);
});

it('can try again when the profile could not be loaded', async () => {
  respond('GET /me', 'offline');
  await openProfile();
  expect(await screen.findByText(strings.auth.networkError)).toBeTruthy();
  respond('GET /me', 200, ana);
  await press(strings.mobile.tryAgain);
  expect(await screen.findByLabelText(t.firstName)).toBeTruthy();
  expect(screen.queryByText(strings.auth.networkError)).toBeNull();
});

describe('personal details', () => {
  it('saves them and shows the new name on the More page', async () => {
    respond('PUT /me', 200, { ...ana, firstName: 'Maria' });
    await openProfile();
    await type(t.firstName, ' Maria ');
    await press(t.saveDetails);
    expect(await screen.findByText(t.detailsSaved)).toBeTruthy();
    expect(sent('PUT /me')[0].body).toEqual({ firstName: 'Maria', lastName: 'Popescu', phone: ana.phone });
    await testRouter.navigate('/more');
    expect(await screen.findByText('Maria Popescu')).toBeTruthy();
  });

  it('checks the fields before sending', async () => {
    await openProfile();
    await type(t.lastName, ' ');
    await type(t.phone, '12');
    await press(t.saveDetails);
    expect(await screen.findByText(t.lastNameRequired)).toBeTruthy();
    expect(screen.getByText(t.phoneInvalid)).toBeTruthy();
    expect(sent('PUT /me')).toHaveLength(0);
  });

  it("shows the server's message under the field", async () => {
    respond('PUT /me', 400, { message: 'Check the fields.', fields: { firstName: 'At most 100 characters.' } });
    await openProfile();
    await press(t.saveDetails);
    expect(await screen.findByText('At most 100 characters.')).toBeTruthy();
  });
});

describe('email and password', () => {
  it('needs the current password and something to change', async () => {
    await openProfile();
    await press(t.saveCredentials);
    expect(await screen.findByText(t.currentRequired)).toBeTruthy();
    expect(screen.getByText(t.nothingToChange)).toBeTruthy();
    expect(sent('PUT /me/credentials')).toHaveLength(0);
  });

  it('changes both, empties the form and shows the new email', async () => {
    respond('PUT /me/credentials', 204);
    await openProfile();
    await type(t.currentPassword, 'Secret123');
    await type(t.newEmail, 'ana@new.test');
    await type(t.newPassword, 'Better1234');
    await type(t.confirmPassword, 'Better1234');
    await press(t.saveCredentials);
    expect(await screen.findByText(t.credentialsSaved)).toBeTruthy();
    expect(sent('PUT /me/credentials')[0].body).toEqual({
      currentPassword: 'Secret123',
      newEmail: 'ana@new.test',
      newPassword: 'Better1234',
    });
    expect(value(t.currentPassword)).toBe('');
    expect(value(t.newPassword)).toBe('');
    expect(screen.getByText('ana@new.test')).toBeTruthy();
  });

  it.each([
    [401, { message: 'Wrong.' }, t.currentWrong],
    [409, { message: 'Used.' }, t.emailTaken],
    [502, { message: 'The confirmation could not be sent.' }, 'The confirmation could not be sent.'],
  ])('explains the answer %s and keeps the user logged in', async (status, body, message) => {
    respond('PUT /me/credentials', status, body);
    await openProfile();
    await type(t.currentPassword, 'Secret123');
    await type(t.newEmail, 'ana@new.test');
    await press(t.saveCredentials);
    expect(await screen.findByText(message)).toBeTruthy();
    expect(tokenStore.get()).toBe('jwt-1');
    expect(value(t.newEmail)).toBe('ana@new.test');
  });
});
