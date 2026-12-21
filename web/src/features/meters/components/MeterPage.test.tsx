// Runs against the app's own mock handlers (src/mocks/meters.ts); only GET /auth/me is faked here.
// Sending a reading is multipart, which jsdom cannot hand to the mocks (src/test/setup.ts): those tests
// replace POST /meters/:id/readings; src/mocks/meters.test.ts tests the real multipart path.
import { strings, type MeterReading } from '@qvorum/shared'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.meters
const jpeg = () => new File([new Uint8Array(500)], 'meter.jpg', { type: 'image/jpeg' })
const thisMonth = new Date().toISOString().slice(0, 7)

beforeEach(() => {
  tokenStore.set('jwt-1')
  server.use(http.get('*/auth/me', () => HttpResponse.json(resident)))
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:preview'), revokeObjectURL: vi.fn() }))
})
afterEach(() => vi.unstubAllGlobals())

async function openMeter(id = 101) {
  renderRoutes(routes, `/meters/${id}`)
  const form = within(await screen.findByRole('form', { name: t.formTitle }))
  const history = within(screen.getByRole('region', { name: t.history }))
  const user = userEvent.setup()
  const send = async (value: string) => {
    if (value) await user.type(form.getByLabelText(`${t.value} (${t.unit})`), value)
    await user.upload(form.getByLabelText(t.photo), jpeg())
    await user.click(form.getByRole('button', { name: t.submit }))
  }
  return { form, history, user, send }
}

describe('MeterPage', () => {
  it('shows the meter and its readings, newest first', async () => {
    const { history } = await openMeter()
    expect(screen.getByRole('heading', { name: t.types.COLD_WATER })).toBeInTheDocument()
    const rows = await history.findAllByRole('row')
    expect(rows).toHaveLength(4) // header + 3 months
    expect(rows[1]).toHaveTextContent('November 2026')
    expect(rows[1]).toHaveTextContent('227.9')
    expect(rows[1]).toHaveTextContent('6.42')
    expect(rows[3]).toHaveTextContent('September 2026')
  })

  it('shows the photo of a reading in the page and hides it again', async () => {
    const { history, user } = await openMeter()
    await user.click(await history.findByRole('button', { name: t.showPhoto('October 2026') }))
    const photo = history.getByRole('img', { name: t.photoAlt('October 2026') })
    expect(photo.getAttribute('src')).toMatch(/^data:image\//)
    await user.click(history.getByRole('button', { name: t.hidePhoto }))
    expect(history.queryByRole('img')).not.toBeInTheDocument()
  })

  it('needs the value and the photo before sending', async () => {
    const { form, user } = await openMeter()
    await user.click(form.getByRole('button', { name: t.submit }))
    expect(form.getByText(t.valueRequired)).toBeInTheDocument()
    expect(form.getByText(t.photoRequired)).toBeInTheDocument()
  })

  it('sends the reading, shows the consumption and adds it to the history', async () => {
    let sent: string | null = null
    server.use(
      http.post('*/meters/101/readings', ({ request }) => {
        sent = request.headers.get('content-type')
        const reading: MeterReading = {
          id: 9001,
          meterId: 101,
          month: thisMonth,
          value: 233.5,
          consumption: 5.6,
          photoUrl: 'data:image/jpeg;base64,AAAA',
          submittedAt: new Date().toISOString(),
        }
        return HttpResponse.json(reading, { status: 201 })
      }),
    )
    const { form, history, send } = await openMeter()
    await history.findAllByRole('row')
    await send('233,5')

    expect(await form.findByText(t.saved('5.6'))).toBeInTheDocument()
    expect(sent).toMatch(/^multipart\/form-data/)
    expect(form.getByLabelText(`${t.value} (${t.unit})`)).toHaveValue('')
    const rows = history.getAllByRole('row')
    expect(rows).toHaveLength(5)
    expect(rows[1]).toHaveTextContent('233.5')
  })

  it('shows "The reading period is closed." (409)', async () => {
    server.use(
      http.post('*/meters/101/readings', () =>
        HttpResponse.json({ message: 'The reading period is closed.' }, { status: 409 }),
      ),
    )
    const { form, send } = await openMeter()
    await send('240')
    expect(await form.findByRole('alert')).toHaveTextContent('The reading period is closed.')
  })

  it('shows a lower reading error next to the value (400)', async () => {
    server.use(
      http.post('*/meters/101/readings', () =>
        HttpResponse.json(
          { message: 'The reading cannot be lower than the previous one.', fields: { value: 'The reading cannot be lower than the previous one.' } },
          { status: 400 },
        ),
      ),
    )
    const { form, send } = await openMeter()
    await send('100')
    expect(await form.findByText('The reading cannot be lower than the previous one.')).toBeInTheDocument()
  })

  it('says the meter was not found when it is not one of the apartment', async () => {
    renderRoutes(routes, '/meters/999')
    expect(await screen.findByRole('alert')).toHaveTextContent(t.notFound)
  })
})
