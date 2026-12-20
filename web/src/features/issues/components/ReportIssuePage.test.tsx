// Runs against the app's own mock handlers (src/mocks/issues.ts); only GET /auth/me is faked here.
import { strings } from '@qvorum/shared'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.issues
const jpeg = (size = 2000) => new File([new Uint8Array(size)], 'leak.jpg', { type: 'image/jpeg' })

beforeEach(() => {
  tokenStore.set('jwt-1')
  server.use(http.get('*/auth/me', () => HttpResponse.json(resident)))
  // jsdom has no object URLs; the preview only needs some address.
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:preview'), revokeObjectURL: vi.fn() }))
})
afterEach(() => vi.unstubAllGlobals())

async function openForm() {
  const { router } = renderRoutes(routes, '/issues/new')
  const form = await screen.findByRole('form', { name: t.newTitle })
  return { router, form: within(form), user: userEvent.setup({ applyAccept: false }) }
}

describe('ReportIssuePage', () => {
  it('asks for the category and the description before sending', async () => {
    const { form, user } = await openForm()
    await user.click(form.getByRole('button', { name: t.submit }))

    expect(form.getByText(t.categoryRequired)).toBeInTheDocument()
    expect(form.getByText(t.descriptionRequired)).toBeInTheDocument()
  })

  it('refuses a photo that is not JPEG or PNG as soon as it is chosen', async () => {
    const { form, user } = await openForm()
    await user.upload(form.getByLabelText(t.photo), new File(['x'], 'doc.pdf', { type: 'application/pdf' }))
    expect(form.getByText(t.photoType)).toBeInTheDocument()
  })

  it('refuses a photo over 5 MB', async () => {
    const { form, user } = await openForm()
    await user.upload(form.getByLabelText(t.photo), jpeg(5 * 1024 * 1024 + 1))
    expect(form.getByText(t.photoTooLarge)).toBeInTheDocument()
  })

  it('shows a preview of the photo and can remove it', async () => {
    const { form, user } = await openForm()
    await user.upload(form.getByLabelText(t.photo), jpeg())
    expect(form.getByRole('img', { name: t.photoPreview })).toBeInTheDocument()

    await user.click(form.getByRole('button', { name: t.removePhoto }))
    expect(form.queryByRole('img', { name: t.photoPreview })).not.toBeInTheDocument()
  })

  it('sends the report as multipart data and opens the saved issue', async () => {
    // jsdom cannot hand a multipart body to the mocks (see src/test/setup.ts), so this handler only checks
    // the request's type; src/mocks/issues.test.ts tests the multipart content itself.
    let contentType: string | null = null
    server.use(
      http.post('*/issues', ({ request }) => {
        contentType = request.headers.get('content-type')
        return HttpResponse.json(
          {
            id: 1000,
            apartmentNumber: '12',
            category: 'PLUMBING',
            description: 'Water leaking on the 3rd floor stairs.',
            photoUrl: 'data:image/jpeg;base64,AAAA',
            status: 'NEW',
            serviceCompany: null,
            createdAt: '2026-12-20T10:00:00Z',
            history: [{ status: 'NEW', comment: null, changedAt: '2026-12-20T10:00:00Z' }],
          },
          { status: 201 },
        )
      }),
      http.get('*/issues/1000', () => HttpResponse.json({ id: 1000, apartmentNumber: '12', category: 'PLUMBING',
        description: 'Water leaking on the 3rd floor stairs.', photoUrl: 'data:image/jpeg;base64,AAAA', status: 'NEW',
        serviceCompany: null, createdAt: '2026-12-20T10:00:00Z',
        history: [{ status: 'NEW', comment: null, changedAt: '2026-12-20T10:00:00Z' }] })),
    )
    const { router, form, user } = await openForm()
    await user.selectOptions(form.getByLabelText(t.category), t.categories.PLUMBING)
    await user.type(form.getByLabelText(t.description), 'Water leaking on the 3rd floor stairs.')
    await user.upload(form.getByLabelText(t.photo), jpeg())
    await user.click(form.getByRole('button', { name: t.submit }))

    expect(await screen.findByText(t.sent)).toBeInTheDocument()
    expect(contentType).toMatch(/^multipart\/form-data/)
    expect(router.state.location.pathname).toBe('/issues/1000')
    expect(screen.getByText('Water leaking on the 3rd floor stairs.')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: t.photoAlt })).toHaveAttribute('src', 'data:image/jpeg;base64,AAAA')
  })

  it('shows the server field errors (400)', async () => {
    server.use(
      http.post('*/issues', () =>
        HttpResponse.json({ message: 'Invalid data.', fields: { description: 'Too short.' } }, { status: 400 }),
      ),
    )
    const { form, user } = await openForm()
    await user.selectOptions(form.getByLabelText(t.category), t.categories.OTHER)
    await user.type(form.getByLabelText(t.description), 'x')
    await user.click(form.getByRole('button', { name: t.submit }))

    await waitFor(() => expect(form.getByText('Too short.')).toBeInTheDocument())
  })
})
