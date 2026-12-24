import { strings } from '@qvorum/shared'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { api, selectedAssociation, tokenStore } from '../../../lib/api'
import { administrator, resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.associations
const M3 = 'Asociatia de Proprietari Bloc M3'
const T5 = 'Asociatia de Proprietari Bloc T5'

function open(path: string, user = administrator) {
  tokenStore.set('jwt-1')
  server.use(http.get('*/auth/me', () => HttpResponse.json(user)))
  return renderRoutes(routes, path)
}
const selector = () => screen.findByRole('combobox', { name: t.selector })
const type = async (label: string, value: string) => {
  await userEvent.clear(screen.getByLabelText(label))
  await userEvent.type(screen.getByLabelText(label), value)
}

describe('administrator pages (UC11)', () => {
  it('opens the first association, with its settings', async () => {
    open('/')

    expect(await screen.findByRole('heading', { name: M3 })).toBeInTheDocument()
    expect(screen.getByText('RON 5,000.00')).toBeInTheDocument()
    expect(screen.getByText(t.penaltyValue(0.2, 30))).toBeInTheDocument()
  })

  it('switches the association: page, X-Association-Id header, and after a refresh', async () => {
    const first = open('/admin')
    await userEvent.selectOptions(await selector(), T5)
    expect(await screen.findByRole('heading', { name: T5 })).toBeInTheDocument()

    let header: string | null = null
    server.use(
      http.get('*/apartments', ({ request }) => {
        header = request.headers.get('X-Association-Id')
        return HttpResponse.json([])
      }),
    )
    await api.get('/apartments')
    expect(header).toBe('2')

    first.unmount()
    expect(selectedAssociation.id).toBeNull()
    open('/admin')
    expect(await screen.findByRole('heading', { name: T5 })).toBeInTheDocument()
  })

  it('keeps residents out', async () => {
    const { router } = open('/admin/associations', resident)
    await waitFor(() => expect(router.state.location.pathname).toBe('/home'))
  })

  it('adds an association and selects it', async () => {
    const { router } = open('/admin/associations')
    await userEvent.click(await screen.findByRole('link', { name: t.add }))
    await type(t.name, 'Bloc Nou')
    await type(t.address, 'Str. Noua 1')
    await type(t.fiscalCode, 'RO12345678')
    await type(t.iban, 'RO49AAAA1B31007593840000')
    await type(t.staircase(1), 'A')
    await userEvent.click(screen.getByRole('button', { name: t.add }))
    expect(await screen.findByRole('alert')).toHaveTextContent('This fiscal code is already registered.')

    await type(t.fiscalCode, 'RO555666')
    await userEvent.click(screen.getByRole('button', { name: t.add }))
    expect(await screen.findByRole('heading', { name: 'Bloc Nou' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin')
    expect(within(await selector()).getByRole('option', { name: 'Bloc Nou', selected: true })).toBeInTheDocument()
  })

  it('edits the settings and the staircases', async () => {
    open('/admin/associations/1/edit')
    await userEvent.click(await screen.findByRole('button', { name: t.removeStaircase(2) }))
    await userEvent.click(screen.getByRole('button', { name: strings.common.save }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Staircase B still has apartments.')

    await userEvent.click(screen.getByRole('button', { name: t.addStaircase }))
    await type(t.staircase(2), 'B')
    await type(t.penaltyRate, '0.5')
    await userEvent.click(screen.getByRole('button', { name: strings.common.save }))
    expect(screen.getByLabelText(t.penaltyRate)).toHaveFocus()
    expect(screen.getByText(t.penaltyInvalid)).toBeInTheDocument()
  })

  it('saves a new name everywhere', async () => {
    open('/admin/associations/1/edit')
    await screen.findByLabelText(t.name)
    await type(t.name, 'Bloc M3 bis')
    await userEvent.click(screen.getByRole('button', { name: strings.common.save }))

    expect(await screen.findByText(t.saved)).toBeInTheDocument()
    expect(within(await selector()).getByRole('option', { name: 'Bloc M3 bis' })).toBeInTheDocument()
  })

  it('says so for an unknown association, and lets a failed load be tried again', async () => {
    const page = open('/admin/associations/999/edit')
    expect(await screen.findByRole('alert')).toHaveTextContent(t.notFound)
    page.unmount()

    server.use(http.get('*/associations', () => HttpResponse.json({ message: 'Broken' }, { status: 500 }), { once: true }))
    open('/admin')
    await userEvent.click(await screen.findByRole('button', { name: t.retry }))
    expect(await screen.findByRole('heading', { name: M3 })).toBeInTheDocument()
  })
})
