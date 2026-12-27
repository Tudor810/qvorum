// UC9 through the real routes.
import { strings, type Vote, type VoteResults } from '@qvorum/shared';
import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { tokenStore } from '@/lib/api';
import { resident } from '@/test/fixtures';
import { requests, respond } from '@/test/server';

const t = strings.votes;
const DAY = 24 * 60 * 60 * 1000;
const inDays = (n: number) => new Date(Date.now() + n * DAY).toISOString();
const paint: Vote = {
  id: 5,
  title: 'Repainting the staircase',
  description: 'Which option do you prefer?',
  options: [
    { id: 51, text: 'In spring' },
    { id: 52, text: 'In autumn' },
  ],
  deadline: inDays(10),
  validationThreshold: 50,
  status: 'ACTIVE',
  myOptionId: null,
};
const intercom: Vote = { ...paint, id: 3, title: 'New intercom', deadline: inDays(-10), status: 'APPROVED', myOptionId: 51 };
const late: Vote = { ...paint, id: 4, title: 'Bicycle parking', deadline: inDays(-1) };
const results: VoteResults = {
  voteId: 5,
  eligible: 6,
  ballots: 2,
  turnout: 33.33,
  thresholdMet: false,
  options: [
    { id: 51, text: 'In spring', ballots: 1, percent: 50 },
    { id: 52, text: 'In autumn', ballots: 1, percent: 50 },
  ],
  status: 'ACTIVE',
};
const POST = 'POST /votes/5/ballots';

const open = (initialUrl: string) => renderRouter('./src/app', { initialUrl });
const press = async (role: 'button' | 'link' | 'radio', name: string) =>
  fireEvent.press(await screen.findByRole(role, { name }));
const sent = () => requests.filter((r) => r.route === POST).map((r) => r.body);
const askedResults = () => requests.some((r) => r.route.endsWith('/results'));

beforeEach(() => {
  tokenStore.set('jwt-1');
  respond('GET /auth/me', 200, resident);
  respond('GET /votes', 200, [paint, late, intercom]);
  respond('GET /votes/5/results', 200, results);
  respond('GET /votes/4/results', 200, { ...results, voteId: 4 });
});

describe('votes', () => {
  it('lists the open votes first, then the finished ones, and opens one', async () => {
    await open('/votes');
    const names = (await screen.findAllByRole('link')).map((l) => l.props.accessibilityLabel as string);
    const ours = names.filter((n) => [paint, late, intercom].some((v) => n?.startsWith(v.title)));
    expect(ours).toEqual([`${paint.title}. ${t.notVoted}`, late.title, intercom.title]);
    expect(screen.getByText(t.ended)).toBeTruthy(); // past its deadline, but not closed yet
    await press('link', `${paint.title}. ${t.notVoted}`);
    expect(screen).toHavePathname('/votes/5');
  });

  it('says when no vote is open, or when there are none', async () => {
    respond('GET /votes', 200, [intercom]);
    await open('/votes');
    expect(await screen.findByText(t.noOpen)).toBeTruthy();
    respond('GET /votes', 200, []);
    await open('/votes');
    expect(await screen.findByText(t.empty)).toBeTruthy();
  });
});

describe('one vote', () => {
  it('sends the vote, then shows it with the results so far', async () => {
    respond(POST, 201, { ...paint, myOptionId: 52 });
    await open('/votes/5');
    await press('radio', 'In autumn');
    expect(await screen.findByRole('radio', { name: 'In autumn', checked: true })).toBeTruthy();
    expect(askedResults()).toBe(false); // hidden until the apartment votes
    await press('button', t.submit);
    expect(await screen.findByText(t.saved)).toBeTruthy();
    expect(sent()).toEqual([{ optionId: 52 }]);
    expect(screen.getByText(t.resultsSoFar)).toBeTruthy();
    expect(screen.getByText(t.turnout(2, 6, '33.3%'))).toBeTruthy();
    expect(screen.getByText(t.thresholdNotMetYet('50%'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.submit })).toBeNull();
  });

  it('needs an option before sending', async () => {
    await open('/votes/5');
    await press('button', t.submit);
    expect(await screen.findByText(t.optionRequired)).toBeTruthy();
    expect(sent()).toEqual([]);
  });

  it('shows the vote as it is now when it was closed meanwhile (409)', async () => {
    respond(POST, 409, { message: 'The vote is closed.' });
    await open('/votes/5');
    await press('radio', 'In spring');
    respond('GET /votes', 200, [{ ...paint, status: 'CLOSED' }]);
    respond('GET /votes/5/results', 200, { ...results, status: 'CLOSED' });
    await press('button', t.submit);
    expect(await screen.findByText('The vote is closed.')).toBeTruthy();
    expect(await screen.findByText(t.didNotVote)).toBeTruthy();
    expect(screen.getByText(t.thresholdNotMet('50%'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.submit })).toBeNull();
  });

  it('keeps the chosen option when the vote could not be sent', async () => {
    respond(POST, 'offline');
    await open('/votes/5');
    await press('radio', 'In spring');
    await press('button', t.submit);
    expect(await screen.findByText(strings.auth.networkError)).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'In spring', checked: true })).toBeTruthy();
  });

  it('does not accept votes after the deadline, even if the vote was not closed yet', async () => {
    await open('/votes/4');
    expect(await screen.findByText(t.didNotVote)).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.submit })).toBeNull();
    expect(screen.getByText(t.results)).toBeTruthy();
  });

  it('still shows the vote when the results could not be loaded', async () => {
    respond('GET /votes', 200, [{ ...paint, myOptionId: 51 }]);
    respond('GET /votes/5/results', 'offline');
    await open('/votes/5');
    expect(await screen.findByText(strings.auth.networkError)).toBeTruthy();
    expect(screen.getByText('In spring')).toBeTruthy();
  });

  it('does not let an account without an apartment vote', async () => {
    respond('GET /auth/me', 200, { ...resident, apartmentId: null });
    await open('/votes/5');
    expect(await screen.findByText(t.residentsOnly)).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.submit })).toBeNull();
  });

  it.each(['999', 'abc'])('says that vote %s does not exist', async (id) => {
    await open(`/votes/${id}`);
    expect(await screen.findByText(t.notFound)).toBeTruthy();
  });
});
