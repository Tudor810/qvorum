import { strings, type User } from '@qvorum/shared'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { administrator, resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.apartments
const { common } = strings
const president: User = { ...resident, id: 3, roles: ['PRESIDENT'], apartmentId: null }

function open(path: string) {
  tokenStore.set('jwt-1')
  server.use(http.get('*/auth/me', () => HttpResponse.json(administrator)))
  return renderRoutes(routes, path)
}
const row = async (number: string) =>
  within((await screen.findByRole('rowheader', { name: number })).closest('tr') as HTMLElement)
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const type = async (label: string, value: string) => {
  await userEvent.clear(screen.getByLabelText(label))
  await userEvent.type(screen.getByLabelText(label), value)
}

describe('apartments (UC12)', () => {
  it('lists the apartments of the selected association', async () => {
    open('/admin/apartments')
    const first = await row('1')
    expect(first.getByText('Ana Popescu')).toBeInTheDocument()
    expect(first.getByText('26')).toBeInTheDocument()
    expect(first.getByText('Cold water: M3-1-CW')).toBeInTheDocument()
    expect(screen.queryByText(/add up to/)).not.toBeInTheDocument()

    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: strings.associations.selector }),
      'Asociatia de Proprietari Bloc T5',
    )
    expect(await screen.findByText(t.sharesOff('95'))).toBeInTheDocument()
    expect((await row('1')).getByText('Cold water: T5-1-CW')).toBeInTheDocument()
  })

  it('adds an apartment with a meter', async () => {
    const { router } = open('/admin/apartments')
    await userEvent.click(await screen.findByRole('link', { name: t.add }))
    await userEvent.click(await screen.findByRole('button', { name: t.addMeter }))
    await click(t.add)
    expect(screen.getByLabelText(t.number)).toHaveFocus()
    expect(screen.getByText(t.serialRequired)).toBeInTheDocument()

    await type(t.number, '1')
    await userEvent.selectOptions(screen.getByLabelText(t.staircase), 'B')
    await type(t.floor, '2')
    await type(t.area, '40')
    await type(t.share, '0')
    await type(t.meterSerial(1), 'M3-2-CW')
    await click(t.add)
    expect(await screen.findByRole('alert')).toHaveTextContent('Apartment 1 already exists.')
    await type(t.number, '5')
    await click(t.add)
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Meter M3-2-CW already exists.'))
    await type(t.meterSerial(1), 'M3-5-CW')
    await click(t.add)

    expect(await screen.findByText(t.saved('5'))).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin/apartments')
    const added = await row('5')
    expect(added.getByText('B')).toBeInTheDocument()
    expect(added.getByText('Cold water: M3-5-CW')).toBeInTheDocument()
  })

  it('edits an apartment and warns before removing a meter', async () => {
    open('/admin/apartments/4/edit') // apartment number 3
    expect(await screen.findByLabelText(t.share)).toHaveValue('24')
    await type(t.share, '20,5')
    await click(t.removeMeter(3))
    expect(screen.getByText(t.metersRemoved)).toBeInTheDocument()
    await click(common.save)

    const edited = await row('3')
    expect(edited.getByText('20.5')).toBeInTheDocument()
    expect(edited.queryByText(/Gas/)).not.toBeInTheDocument()
    expect(screen.getByText(t.sharesOff('96.5'))).toBeInTheDocument()
  })

  it('deletes only after confirming, and explains when it is not allowed', async () => {
    open('/admin/apartments')
    await userEvent.click((await row('4')).getByRole('button', { name: t.deleteFor('4') }))
    expect(screen.getByRole('button', { name: common.cancel })).toHaveFocus()
    await click(common.cancel)
    await click(t.deleteFor('4'))
    await userEvent.click((await row('4')).getByRole('button', { name: common.delete }))
    expect(await screen.findByText(t.deleted('4'))).toBeInTheDocument()
    expect(screen.queryByRole('rowheader', { name: '4' })).not.toBeInTheDocument()

    await click(t.deleteFor('1'))
    await userEvent.click((await row('1')).getByRole('button', { name: common.delete }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The apartment has payments, bills or an account.')
    expect(screen.queryByText(t.deleted('4'))).not.toBeInTheDocument()
    expect(screen.getByRole('rowheader', { name: '1' })).toBeInTheDocument()
  })

  it('handles an unknown apartment and a failed load', async () => {
    const page = open('/admin/apartments/999/edit')
    expect(await screen.findByRole('alert')).toHaveTextContent(t.notFound)
    page.unmount()

    server.use(http.get('*/apartments', () => HttpResponse.json({ message: 'Broken' }, { status: 500 })))
    open('/admin/apartments')
    expect(await screen.findByRole('alert')).toHaveTextContent('Broken')
    expect(screen.queryByText(t.empty)).not.toBeInTheDocument()
  })
})

describe('apartments for the president', () => {
  it('shows the apartments without any button to change them', async () => {
    tokenStore.set('jwt-1')
    server.use(
      http.get('*/auth/me', () => HttpResponse.json(president)),
      http.get('*/approvals', () => HttpResponse.json([])),
      http.get('*/apartments', () =>
        HttpResponse.json([
          {
            id: 2,
            staircaseId: 1,
            number: '1',
            floor: 0,
            area: 54.2,
            share: 0.26,
            occupants: 2,
            meters: [{ id: 1, type: 'COLD_WATER', serialNumber: 'M3-1-CW' }],
            residentName: 'Ana Popescu',
          },
        ]),
      ),
    )
    renderRoutes(routes, '/president')
    await userEvent.click(await screen.findByRole('link', { name: strings.presidentNav.apartments }))
    const first = await row('1')
    expect(first.getByText('Ana Popescu')).toBeInTheDocument()
    expect(first.getByText('Cold water: M3-1-CW')).toBeInTheDocument()
    expect(screen.getByText(t.sharesOff('26'))).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: t.add })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: t.actions })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: t.staircase })).not.toBeInTheDocument()
  })
})
