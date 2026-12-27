// UC10 through the real routes. The camera is played by a fake pickPhoto().
import { strings, type IssueReport } from '@qvorum/shared';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { tokenStore } from '@/lib/api';
import { pickPhoto, type Photo } from '@/lib/photo';
import { resident } from '@/test/fixtures';
import { requests, respond } from '@/test/server';

jest.mock('@/lib/photo', () => ({ ...jest.requireActual('@/lib/photo'), pickPhoto: jest.fn() }));

const t = strings.issues;
const leak: IssueReport = {
  id: 8,
  apartmentNumber: '14',
  category: 'PLUMBING',
  description: 'Water leaking on the 3rd floor.',
  photoUrl: '/photos/issues/8.jpg',
  status: 'IN_PROGRESS',
  serviceCompany: { id: 1, name: 'AquaFix', domain: 'PLUMBING', email: 'a@aqua.test', phone: '+40 722 000 111' },
  createdAt: '2026-12-20T08:00:00Z',
  history: [
    { status: 'NEW', comment: null, changedAt: '2026-12-20T08:00:00Z' },
    { status: 'IN_PROGRESS', comment: 'They come on Monday.', changedAt: '2026-12-21T08:00:00Z' },
  ],
};
const fresh: IssueReport = {
  ...leak,
  id: 9,
  category: 'ELECTRICAL',
  description: 'No light in the hall.',
  photoUrl: null,
  status: 'NEW',
  serviceCompany: null,
  history: [leak.history[0]],
};
const photo: Photo = { uri: 'file:///leak.jpg', type: 'image/jpeg', size: 1000, file: new Blob(['x']) };
const LIST = 'GET /issues?mine=true';
const POST = 'POST /issues';

const open = (initialUrl: string) => renderRouter('./src/app', { initialUrl });
const press = async (role: 'button' | 'link' | 'radio', name: string | RegExp) =>
  fireEvent.press(await screen.findByRole(role, { name }));
const describeIt = async (text: string) => fireEvent.changeText(await screen.findByLabelText(t.description), text);
const sent = () => requests.filter((r) => r.route === POST);

beforeEach(() => {
  tokenStore.set('jwt-1');
  jest.mocked(pickPhoto).mockReset().mockResolvedValue(photo);
  respond('GET /auth/me', 200, resident);
  respond(LIST, 200, [fresh, leak]);
  respond('GET /issues/8', 200, leak);
  respond('GET /issues/9', 200, fresh);
});

describe('my issues', () => {
  it('lists them with their status and company, and opens one', async () => {
    await open('/issues');
    expect(await screen.findByText('AquaFix')).toBeTruthy();
    expect(screen.getByText(t.statuses.NEW)).toBeTruthy();
    await press('link', /^Plumbing, In progress/);
    expect(screen).toHavePathname('/issues/8');
  });

  it('says when there are none, and still offers to report one', async () => {
    respond(LIST, 200, []);
    await open('/issues');
    expect(await screen.findByText(t.empty)).toBeTruthy();
    await press('button', t.report);
    expect(screen).toHavePathname('/issues/new');
  });

  it('shows why an account without an apartment has none (403)', async () => {
    respond(LIST, 403, { message: 'Your account is not linked to an apartment.' });
    await open('/issues');
    expect(await screen.findByText('Your account is not linked to an apartment.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.report })).toBeNull();
  });
});

describe('one issue', () => {
  it('shows the photo, the company and the whole status history', async () => {
    await open('/issues/8');
    expect(await screen.findByText('They come on Monday.')).toBeTruthy();
    expect(screen.getByLabelText(t.photoAlt).props.source.uri).toMatch(/\/photos\/issues\/8\.jpg$/);
    expect(screen.getByText(/\+40 722 000 111/)).toBeTruthy();
    expect(screen.getAllByText(t.statuses.IN_PROGRESS)).toHaveLength(2); // now, and in the history
    expect(screen.queryByText(t.sent)).toBeNull();
  });

  it("shows the server message for a neighbour's issue (403)", async () => {
    respond('GET /issues/7', 403, { message: 'This is not your issue.' });
    await open('/issues/7');
    expect(await screen.findByText('This is not your issue.')).toBeTruthy();
  });

  it('says that a wrong address has no issue, without asking the server', async () => {
    await open('/issues/abc');
    expect(await screen.findByText(t.notFound)).toBeTruthy();
    expect(requests.some((r) => r.route === 'GET /issues/abc')).toBe(false);
  });
});

describe('reporting', () => {
  it('needs the category and the description', async () => {
    await open('/issues/new');
    await describeIt('   ');
    await press('button', t.submit);
    expect(await screen.findByText(t.categoryRequired)).toBeTruthy();
    expect(screen.getByText(t.descriptionRequired)).toBeTruthy();
    expect(sent()).toHaveLength(0);
  });

  it('sends the report and opens it; back from it is the list', async () => {
    respond(POST, 201, fresh);
    await open('/issues');
    await press('button', t.report);
    await press('radio', t.categories.ELECTRICAL);
    await describeIt(' No light in the hall. ');
    await press('button', t.submit);
    expect(await screen.findByText(t.sent)).toBeTruthy();
    expect(screen).toHavePathname('/issues/9');
    const form = sent()[0].body as FormData;
    expect([form.get('category'), form.get('description'), form.has('photo')]).toEqual([
      'ELECTRICAL',
      'No light in the hall.',
      false,
    ]);
    await testRouter.back();
    expect(screen).toHavePathname('/issues');
  });

  it('can add a photo, remove it, and send another one', async () => {
    respond(POST, 201, fresh);
    await open('/issues/new');
    await press('button', strings.mobile.takePhoto);
    expect(await screen.findByLabelText(t.photoPreview)).toBeTruthy();
    await press('button', t.removePhoto);
    await waitFor(() => expect(screen.queryByLabelText(t.photoPreview)).toBeNull());
    await press('button', strings.mobile.choosePhoto);
    await screen.findByLabelText(t.photoPreview);
    await press('radio', t.categories.OTHER);
    await describeIt('Broken window');
    await press('button', t.submit);
    await screen.findByText(t.sent);
    expect((sent()[0].body as FormData).has('photo')).toBe(true);
  });

  it('refuses a wrong photo as soon as it is chosen', async () => {
    jest.mocked(pickPhoto).mockResolvedValue({ ...photo, type: 'image/heic' });
    await open('/issues/new');
    await press('button', strings.mobile.choosePhoto);
    expect(await screen.findByText(t.photoType)).toBeTruthy();
  });

  it.each([
    [413, { message: 'The photo is too large.' }, 'The photo is too large.'],
    [400, { message: 'Check.', fields: { description: 'Too long.' } }, 'Too long.'],
    [500, undefined, strings.common.genericError],
  ])('explains the answer %s and keeps what was entered', async (status, body, message) => {
    respond(POST, status, body);
    await open('/issues/new');
    await press('radio', t.categories.OTHER);
    await describeIt('Broken window');
    await press('button', t.submit);
    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.getByLabelText(t.description).props.value).toBe('Broken window');
  });
});
