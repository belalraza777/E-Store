import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi } from 'vitest'
import { boy, parcel, pickup, shipment } from './fixtures'

// ---- mock the service layer (the network edge)
vi.mock('../services/shipmentService')
vi.mock('../services/clientService')
vi.mock('../services/deliveryService')
vi.mock('../services/pickupService')
vi.mock('../services/authService')

import RequireAuth from '../components/RequireAuth'
import BoysManager from '../components/BoysManager'
import Login from '../pages/auth/Login'
import Clients from '../pages/logistics/admin/Clients'
import Shipments from '../pages/logistics/admin/Shipments'
import Deliveries from '../pages/delivery/boy/Deliveries'
import Pickups from '../pages/pickup/boy/Pickups'
import * as shipmentService from '../services/shipmentService'
import * as clientService from '../services/clientService'
import * as deliveryService from '../services/deliveryService'
import * as pickupService from '../services/pickupService'
import * as authService from '../services/authService'
import { useAuthStore } from '../store/authStore'

const setup = (ui, path = '/') => {
  const user = userEvent.setup()
  render(<MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>)
  return user
}

beforeEach(() => vi.resetAllMocks())

describe('auth guard and login', () => {
  it('sends a logged-out visitor to the login page of that area', () => {
    useAuthStore.setState({ tokens: { logistics: '' } })
    setup(
      <Routes>
        <Route path="/login/:area" element={<p>LOGIN PAGE</p>} />
        <Route path="/secret" element={<RequireAuth area="logistics"><p>SECRET</p></RequireAuth>} />
      </Routes>, '/secret')
    expect(screen.getByText('LOGIN PAGE')).toBeInTheDocument()
  })

  it('shows the page when a token exists for that area', () => {
    useAuthStore.setState({ tokens: { logistics: 'abc' } })
    setup(<Routes><Route path="/secret" element={<RequireAuth area="logistics"><p>SECRET</p></RequireAuth>} /></Routes>, '/secret')
    expect(screen.getByText('SECRET')).toBeInTheDocument()
  })

  it('a token for one area does not unlock another', () => {
    useAuthStore.setState({ tokens: { logistics: 'abc', 'delivery-boy': '' } })
    setup(
      <Routes>
        <Route path="/login/:area" element={<p>LOGIN PAGE</p>} />
        <Route path="/d" element={<RequireAuth area="delivery-boy"><p>SECRET</p></RequireAuth>} />
      </Routes>, '/d')
    expect(screen.getByText('LOGIN PAGE')).toBeInTheDocument()
  })

  it('lists the five areas on /login', () => {
    setup(<Routes><Route path="/login" element={<Login />} /></Routes>, '/login')
    expect(screen.getAllByRole('link')).toHaveLength(5)
  })

  it('a boy logs in with phone + password, the token is saved, and he lands on his home', async () => {
    useAuthStore.setState({ tokens: { 'pickup-boy': '' } })
    authService.login.mockResolvedValue('TOKEN123')
    const user = setup(
      <Routes>
        <Route path="/login/:area" element={<Login />} />
        <Route path="/pickup/boy" element={<p>PICKUP BOY HOME</p>} />
      </Routes>, '/login/pickup-boy')

    expect(screen.queryByLabelText('Login ID')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Phone number'), ' 9000000001 ')
    await user.type(screen.getByLabelText('Password'), 'secret pass ')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    // the phone is trimmed, the password is NOT
    expect(authService.login).toHaveBeenCalledWith('pickup-boy', { phone: '9000000001', password: 'secret pass ' })
    expect(await screen.findByText('PICKUP BOY HOME')).toBeInTheDocument()
    expect(localStorage.getItem('ops.pickup-boy')).toBe('TOKEN123') // boys: kept on the phone
  })

  it('staff token goes to sessionStorage, and a wrong password shows the server message', async () => {
    useAuthStore.setState({ tokens: { logistics: '' } })
    authService.login.mockRejectedValueOnce(new Error('Invalid credentials'))
    const user = setup(<Routes><Route path="/login/:area" element={<Login />} /></Routes>, '/login/logistics')
    await user.type(screen.getByLabelText('Login ID'), 'admin')
    await user.type(screen.getByLabelText('Password'), 'bad')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('Invalid credentials')).toBeInTheDocument()
    expect(sessionStorage.getItem('ops.logistics')).toBeNull()
  })
})

describe('Logistics shipments page', () => {
  const list = [
    shipment({ _id: 's1', clientReference: 'ORD-CREATED', status: 'created' }),
    shipment({ _id: 's2', clientReference: 'ORD-WAREHOUSE', status: 'at_warehouse' }),
    shipment({ _id: 's3', clientReference: 'ORD-PACKED', status: 'packed' }),
    shipment({ _id: 's4', clientReference: 'ORD-FAILED', status: 'failed', failReason: 'Customer not home', deliveryBoyName: 'Amit', deliveryBoyPhone: '900' }),
    shipment({ _id: 's5', clientReference: 'ORD-DONE', status: 'delivered', codCollected: true }),
  ]
  const card = (reference) => screen.getByRole('heading', { name: reference }).closest('article')

  beforeEach(() => shipmentService.listShipments.mockResolvedValue(list))

  it('shows the right buttons for each status', async () => {
    setup(<Shipments />)
    await screen.findByText('ORD-CREATED')

    expect(within(card('ORD-CREATED')).getByRole('button', { name: 'Assign pickup boy' })).toBeInTheDocument()
    expect(within(card('ORD-CREATED')).getByRole('button', { name: 'Show pickup label' })).toBeInTheDocument()
    expect(within(card('ORD-CREATED')).getByText(/Delivery code: DL-A1B2C3D4/)).toBeInTheDocument()
    expect(within(card('ORD-WAREHOUSE')).getByRole('button', { name: 'Pack and print delivery label' })).toBeInTheDocument()
    expect(within(card('ORD-PACKED')).getByRole('button', { name: 'Assign delivery boy' })).toBeInTheDocument()
    expect(within(card('ORD-FAILED')).getByRole('button', { name: 'Change delivery boy' })).toBeInTheDocument()
    expect(within(card('ORD-FAILED')).getByText(/Customer not home/)).toBeInTheDocument()
    expect(within(card('ORD-DONE')).queryAllByRole('button')).toHaveLength(0)
  })

  it('assigning a pickup boy asks for boys in the SENDER city, then assigns', async () => {
    shipmentService.getAvailableBoys.mockResolvedValue([{ id: 'b1', name: 'Amit', phone: '900', openPickups: 1 }])
    shipmentService.assignPickup.mockResolvedValue({})
    const user = setup(<Shipments />)
    await screen.findByText('ORD-CREATED')

    await user.click(within(card('ORD-CREATED')).getByRole('button', { name: 'Assign pickup boy' }))
    expect(shipmentService.getAvailableBoys).toHaveBeenCalledWith('pickup', 'gaya')
    await user.selectOptions(await within(card('ORD-CREATED')).findByRole('combobox'), 'b1')
    await user.click(within(card('ORD-CREATED')).getByRole('button', { name: 'Assign' }))

    expect(shipmentService.assignPickup).toHaveBeenCalledWith('s1', 'b1')
    expect(await screen.findByText('Pickup boy assigned.')).toBeInTheDocument()
    expect(shipmentService.listShipments.mock.calls.length).toBeGreaterThan(1) // list reloaded
  })

  it('shows a clear message when nobody is on duty', async () => {
    shipmentService.getAvailableBoys.mockResolvedValue([])
    const user = setup(<Shipments />)
    await screen.findByText('ORD-PACKED')
    await user.click(within(card('ORD-PACKED')).getByRole('button', { name: 'Assign delivery boy' }))
    expect(shipmentService.getAvailableBoys).toHaveBeenCalledWith('delivery', 'patna')
    expect(await screen.findByText(/No delivery boy is on duty in Patna/)).toBeInTheDocument()
  })

  it('packing opens the delivery QR label with the delivery code', async () => {
    shipmentService.packShipment.mockResolvedValue({ deliveryCode: 'DL-AAAA1111' })
    const user = setup(<Shipments />)
    await screen.findByText('ORD-WAREHOUSE')
    await user.click(within(card('ORD-WAREHOUSE')).getByRole('button', { name: 'Pack and print delivery label' }))
    expect(shipmentService.packShipment).toHaveBeenCalledWith('s2')
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('DL-AAAA1111')).toBeInTheDocument()
    expect(dialog.querySelector('svg')).not.toBeNull() // the QR picture
  })

  it('reprints the delivery label after a failed delivery attempt', async () => {
    shipmentService.packShipment.mockResolvedValue({ deliveryCode: 'DL-AAAA1111' })
    const user = setup(<Shipments />)
    await screen.findByText('ORD-FAILED')
    await user.click(within(card('ORD-FAILED')).getByRole('button', { name: 'Print delivery label' }))

    expect(shipmentService.packShipment).toHaveBeenCalledWith('s4')
    expect(within(await screen.findByRole('dialog')).getByText('DL-AAAA1111')).toBeInTheDocument()
  })

  it('receive at warehouse sends the typed pickup code', async () => {
    shipmentService.receiveShipment.mockResolvedValue({})
    const user = setup(<Shipments />)
    await screen.findByText('ORD-CREATED')
    const receive = screen.getByRole('button', { name: 'Receive' })
    expect(receive).toBeDisabled()
    await user.type(screen.getByPlaceholderText('PK-XXXXXXXX'), 'pk-9f3a21c7') // typed in lower case
    await user.click(receive)
    expect(shipmentService.receiveShipment).toHaveBeenCalledWith('PK-9F3A21C7')
    expect(await screen.findByText('Shipment received at the warehouse.')).toBeInTheDocument()
  })

  it('shows a server error in the message bar', async () => {
    shipmentService.receiveShipment.mockRejectedValue(new Error('Shipment has not been picked up'))
    const user = setup(<Shipments />)
    await screen.findByText('ORD-CREATED')
    await user.type(screen.getByPlaceholderText('PK-XXXXXXXX'), 'PK-9F3A21C7')
    await user.click(screen.getByRole('button', { name: 'Receive' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Shipment has not been picked up')
  })

  it('filters are sent only when filled in', async () => {
    const user = setup(<Shipments />)
    await screen.findByText('ORD-CREATED')
    expect(shipmentService.listShipments).toHaveBeenLastCalledWith({})
    await user.selectOptions(screen.getByLabelText('Status'), 'packed')
    await user.type(screen.getByLabelText('Delivery city'), ' Patna ')
    await user.click(screen.getByRole('button', { name: 'Search' }))
    await waitFor(() => expect(shipmentService.listShipments).toHaveBeenLastCalledWith({ status: 'packed', city: 'Patna' }))
  })
})

describe('Delivery boy deliveries', () => {
  it('"Out for delivery" needs the code and sends it', async () => {
    deliveryService.listMyParcels.mockResolvedValue([parcel({ status: 'assigned' })])
    deliveryService.updateParcelStatus.mockResolvedValue({})
    const user = setup(<Deliveries />)
    const button = await screen.findByRole('button', { name: 'Out for delivery' })
    expect(button).toBeDisabled()
    await user.type(screen.getByPlaceholderText('DL-XXXXXXXX'), 'DL-0A1B2C3D')
    await user.click(button)
    expect(deliveryService.updateParcelStatus).toHaveBeenCalledWith('p1', { status: 'out_for_delivery', code: 'DL-0A1B2C3D' })
  })

  it('a COD parcel cannot be delivered until the cash box is ticked, and then sends cashCollected', async () => {
    deliveryService.listMyParcels.mockResolvedValue([parcel({ status: 'out_for_delivery', codAmount: 500 })])
    deliveryService.updateParcelStatus.mockResolvedValue({})
    const user = setup(<Deliveries />)
    expect(await screen.findByText(/Collect cash/)).toBeInTheDocument()
    await user.type(screen.getByPlaceholderText('DL-XXXXXXXX'), 'DL-0A1B2C3D')
    const delivered = screen.getByRole('button', { name: 'Delivered' })
    expect(delivered).toBeDisabled() // code typed, cash not ticked
    await user.click(screen.getByRole('checkbox'))
    expect(delivered).toBeEnabled()
    await user.click(delivered)
    expect(deliveryService.updateParcelStatus).toHaveBeenCalledWith('p1', { status: 'delivered', cashCollected: true, code: 'DL-0A1B2C3D' })
  })

  it('a non-COD parcel has no cash box', async () => {
    deliveryService.listMyParcels.mockResolvedValue([parcel({ status: 'out_for_delivery', codAmount: 0 })])
    setup(<Deliveries />)
    await screen.findByRole('button', { name: 'Delivered' })
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  it('failing needs a reason and sends failReason', async () => {
    deliveryService.listMyParcels.mockResolvedValue([parcel({ status: 'out_for_delivery' })])
    deliveryService.updateParcelStatus.mockResolvedValue({})
    const user = setup(<Deliveries />)
    await user.type(await screen.findByPlaceholderText('DL-XXXXXXXX'), 'DL-0A1B2C3D')
    await user.click(screen.getByRole('button', { name: 'Could not deliver' }))
    const confirm = screen.getByRole('button', { name: 'Confirm failed' })
    expect(confirm).toBeDisabled()
    await user.type(screen.getByPlaceholderText('Customer not at home'), '  Door locked ')
    await user.click(confirm)
    expect(deliveryService.updateParcelStatus).toHaveBeenCalledWith('p1', { status: 'failed', failReason: 'Door locked', code: 'DL-0A1B2C3D' })
  })

  it('shows the server message when the code is wrong', async () => {
    deliveryService.listMyParcels.mockResolvedValue([parcel({ status: 'assigned' })])
    deliveryService.updateParcelStatus.mockRejectedValue(new Error('Delivery code does not match this parcel'))
    const user = setup(<Deliveries />)
    await user.type(await screen.findByPlaceholderText('DL-XXXXXXXX'), 'DL-00000000')
    await user.click(screen.getByRole('button', { name: 'Out for delivery' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Delivery code does not match this parcel')
  })

  it('finished parcels are listed separately and never offer buttons', async () => {
    deliveryService.listMyParcels.mockResolvedValue([parcel({ _id: 'p9', status: 'failed', failReason: 'Door locked' })])
    setup(<Deliveries />)
    expect(await screen.findByText('Door locked')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delivered' })).not.toBeInTheDocument()
  })
})

describe('Pickup boy pickups', () => {
  it('sends the pickup code with "Picked up"', async () => {
    pickupService.listMyPickups.mockResolvedValue([pickup()])
    pickupService.markPickedUp.mockResolvedValue({})
    const user = setup(<Pickups />)
    const button = await screen.findByRole('button', { name: 'Picked up' })
    expect(button).toBeDisabled()
    await user.type(screen.getByPlaceholderText('PK-XXXXXXXX'), 'PK-9F3A21C7')
    await user.click(button)
    expect(pickupService.markPickedUp).toHaveBeenCalledWith('k1', 'PK-9F3A21C7')
  })
})

describe('Boys admin (shared by Pickup and Delivery)', () => {
  const props = (overrides = {}) => ({
    title: 'Delivery boys', openKey: 'openParcels', openLabel: 'Open parcels',
    listBoys: vi.fn().mockResolvedValue([boy()]),
    createBoy: vi.fn().mockResolvedValue({}),
    updateBoy: vi.fn().mockResolvedValue({}),
    ...overrides,
  })

  it('creates a boy with trimmed fields', async () => {
    const p = props()
    const user = setup(<BoysManager {...p} />)
    await screen.findByText('Amit')
    await user.type(screen.getByLabelText('Name'), '  Sunil ')
    await user.type(screen.getByLabelText('Phone (login)'), ' 9111111111 ')
    await user.type(screen.getByLabelText('City'), ' Patna ')
    await user.type(screen.getByLabelText('Password (8+ characters)'), 'longenough1')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(p.createBoy).toHaveBeenCalledWith({ name: 'Sunil', phone: '9111111111', city: 'Patna', password: 'longenough1' })
    expect(await screen.findByText('Boy created.')).toBeInTheDocument()
  })

  it('deactivates a boy and shows the server refusal', async () => {
    const p = props({ updateBoy: vi.fn().mockRejectedValue(new Error('Boy has open parcels')) })
    const user = setup(<BoysManager {...p} />)
    await user.click(await screen.findByRole('button', { name: 'Deactivate' }))
    expect(p.updateBoy).toHaveBeenCalledWith('b1', { isActive: false })
    expect(await screen.findByRole('alert')).toHaveTextContent('Boy has open parcels')
  })

  it('resets a password only when it is 8+ characters', async () => {
    const p = props()
    const user = setup(<BoysManager {...p} />)
    await user.click(await screen.findByRole('button', { name: 'Reset password' }))
    const save = screen.getByRole('button', { name: 'Save' })
    await user.type(screen.getByPlaceholderText('New password'), 'short')
    expect(save).toBeDisabled()
    await user.type(screen.getByPlaceholderText('New password'), 'er-and-longer')
    await user.click(save)
    expect(p.updateBoy).toHaveBeenCalledWith('b1', { password: 'shorter-and-longer' })
  })
})

describe('Clients page', () => {
  it('shows the API key and webhook secret once after creating a client', async () => {
    clientService.listClients.mockResolvedValue([])
    clientService.createClient.mockResolvedValue({ id: 'c1', name: 'E-Store', webhookUrl: 'https://x.test/webhooks/courier', isActive: true, apiKey: 'logistics_live_KEY', webhookSecret: 'whsec_SECRET' })
    const user = setup(<Clients />)
    await screen.findByText('No clients yet.')
    await user.type(screen.getByLabelText('Name'), ' E-Store ')
    await user.type(screen.getByLabelText(/Webhook URL/), 'https://x.test/webhooks/courier')
    await user.click(screen.getByRole('button', { name: 'Create client' }))
    expect(clientService.createClient).toHaveBeenCalledWith({ name: 'E-Store', webhookUrl: 'https://x.test/webhooks/courier' })
    expect(await screen.findByText('logistics_live_KEY')).toBeInTheDocument()
    expect(screen.getByText('whsec_SECRET')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'I saved them' }))
    expect(screen.queryByText('logistics_live_KEY')).not.toBeInTheDocument()
  })
})
