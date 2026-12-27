// UC5 through the real routes. The camera is played by a fake pickPhoto().
import { strings, type Meter, type MeterReading } from '@qvorum/shared';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { tokenStore } from '@/lib/api';
import { pickPhoto, type Photo } from '@/lib/photo';
import { resident } from '@/test/fixtures';
import { respondEmptyHome } from '@/test/home';
import { requests, respond } from '@/test/server';

jest.mock('@/lib/photo', () => ({ ...jest.requireActual('@/lib/photo'), pickPhoto: jest.fn() }));

const t = strings.meters;
const november: MeterReading = {
  id: 1,
  meterId: 3,
  month: '2026-11',
  value: 1610.35,
  consumption: 4.5,
  photoUrl: '/photos/readings/1.jpg',
  submittedAt: '2026-11-20T08:00:00Z',
};
const december: MeterReading = { ...november, id: 2, month: '2026-12', value: 1615, consumption: 4.65 };
const cold: Meter = { id: 3, type: 'COLD_WATER', serialNumber: 'CW-1', lastReading: november };
const gas: Meter = { id: 4, type: 'GAS', serialNumber: 'G-1', lastReading: null };
const photo: Photo = { uri: 'file:///meter.jpg', type: 'image/jpeg', size: 1000, file: new Blob(['x']) };

const open = (initialUrl: string) => renderRouter('./src/app', { initialUrl });
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const typeValue = async (text: string) =>
  fireEvent.changeText(await screen.findByLabelText(`${t.value} (${t.unit})`), text);
const POST = 'POST /meters/3/readings';
const sent = () => requests.filter((r) => r.route === POST);

beforeEach(() => {
  tokenStore.set('jwt-1');
  jest.mocked(pickPhoto).mockReset().mockResolvedValue(photo);
  respond('GET /auth/me', 200, resident);
  respond('GET /apartments/2/meters', 200, [cold, gas]);
  respond('GET /meters/3/readings', 200, [november]);
});

describe('meters', () => {
  it('lists them with the last reading, and opens one', async () => {
    await open('/meters');
    expect(await screen.findByText(/1,610\.35 m³/)).toBeTruthy();
    expect(screen.getByText(t.noReading)).toBeTruthy();
    await press(`${t.submitFor}: ${t.types.COLD_WATER}`);
    expect(screen).toHavePathname('/meters/3');
  });

  it('explains that an account without an apartment has no meters', async () => {
    respond('GET /auth/me', 200, { ...resident, apartmentId: null });
    await open('/meters');
    expect(await screen.findByText(t.noApartment)).toBeTruthy();
    expect(requests.some((r) => r.route.includes('/meters'))).toBe(false);
  });
});

describe('one meter', () => {
  it('needs the value and the photo', async () => {
    await open('/meters/3');
    await press(t.submit);
    expect(await screen.findByText(t.valueRequired)).toBeTruthy();
    expect(screen.getByText(t.photoRequired)).toBeTruthy();
    expect(sent()).toHaveLength(0);
  });

  it('sends the reading, shows the consumption, adds it to the history and empties the form', async () => {
    respond(POST, 201, december);
    await open('/meters/3');
    await typeValue('1615,0');
    await press(strings.mobile.takePhoto);
    expect(await screen.findByLabelText(strings.issues.photoPreview)).toBeTruthy();
    await press(t.submit);
    expect(await screen.findByText(t.saved('4.65'))).toBeTruthy();
    expect(sent()[0].body).toBeInstanceOf(FormData);
    expect(screen.getByText('December 2026')).toBeTruthy();
    expect(screen.getByLabelText(`${t.value} (${t.unit})`).props.value).toBe('');
    expect(screen.queryByLabelText(strings.issues.photoPreview)).toBeNull();
  });

  it('refuses a photo that is too large', async () => {
    jest.mocked(pickPhoto).mockResolvedValue({ ...photo, size: 6 * 1024 * 1024 });
    await open('/meters/3');
    await press(strings.mobile.choosePhoto);
    expect(await screen.findByText(strings.issues.photoTooLarge)).toBeTruthy();
  });

  it('explains that the camera is not allowed', async () => {
    jest.mocked(pickPhoto).mockResolvedValue('DENIED');
    await open('/meters/3');
    await press(strings.mobile.takePhoto);
    expect(await screen.findByText(strings.mobile.cameraDenied)).toBeTruthy();
  });

  it.each([
    [409, { message: 'The reading period is closed.' }, 'The reading period is closed.'],
    [400, { message: 'Check.', fields: { value: 'Lower than the previous one.' } }, 'Lower than the previous one.'],
    [413, { message: 'The photo is too large.' }, 'The photo is too large.'],
  ])('explains the answer %s and keeps what was entered', async (status, body, message) => {
    respond(POST, status, body);
    await open('/meters/3');
    await typeValue('1615');
    await press(strings.mobile.takePhoto);
    await screen.findByLabelText(strings.issues.photoPreview);
    await press(t.submit);
    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.getByLabelText(`${t.value} (${t.unit})`).props.value).toBe('1615');
    expect(screen.getByLabelText(strings.issues.photoPreview)).toBeTruthy();
  });

  it('shows and hides the photo of a reading', async () => {
    await open('/meters/3');
    await press(t.showPhoto('November 2026'));
    expect((await screen.findByLabelText(t.photoAlt('November 2026'))).props.source.uri).toMatch(/\/photos\/readings\/1\.jpg$/);
    await press(t.hidePhoto);
    await waitFor(() => expect(screen.queryByLabelText(t.photoAlt('November 2026'))).toBeNull());
  });

  it('says it was not found when it is not a meter of the apartment', async () => {
    respondEmptyHome();
    await open('/meters/99');
    expect(await screen.findByText(t.notFound)).toBeTruthy();
    await testRouter.back();
    expect(screen).toHavePathname('/');
  });
});
