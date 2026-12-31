import { createApi } from '../services/api/createApi'
import { useAuthStore } from '../store/authStore'

// Replace the network with a fake adapter so we can test the interceptors for real.
const fakeServer = (api, reply) => {
  api.defaults.adapter = async (config) => {
    const response = { data: reply.data, status: reply.status, statusText: '', headers: {}, config }
    if (reply.status >= 400) {
      const error = new Error('fail'); error.config = config; error.response = response; error.isAxiosError = true
      throw error
    }
    return response
  }
}

describe('createApi', () => {
  it('adds only the token of its own area', async () => {
    useAuthStore.setState({ tokens: { 'delivery-boy': 'BOY', 'delivery-admin': 'ADMIN' } })
    const api = createApi('/x', 'delivery-boy')
    let seen
    api.defaults.adapter = async (config) => { seen = config.headers.Authorization; return { data: {}, status: 200, headers: {}, config } }
    await api.get('/me')
    expect(seen).toBe('Bearer BOY')
  })

  it('returns response.data directly', async () => {
    const api = createApi('/x', 'logistics')
    fakeServer(api, { status: 200, data: [1, 2] })
    expect(await api.get('/a')).toEqual([1, 2])
  })

  it('uses the server message for errors', async () => {
    const api = createApi('/x', 'logistics')
    fakeServer(api, { status: 409, data: { message: 'Status already changed' } })
    await expect(api.get('/a')).rejects.toThrow('Status already changed')
  })

  it('a 401 clears ONLY that area token', async () => {
    useAuthStore.setState({ tokens: { logistics: 'A', 'delivery-boy': 'B' } })
    const api = createApi('/x', 'logistics')
    fakeServer(api, { status: 401, data: { message: 'Unauthorized' } })
    await expect(api.get('/a')).rejects.toThrow('Unauthorized')
    expect(useAuthStore.getState().tokens.logistics).toBe('')
    expect(useAuthStore.getState().tokens['delivery-boy']).toBe('B')
  })

  it('gives a friendly message when the server is unreachable', async () => {
    const api = createApi('/x', 'logistics')
    api.defaults.adapter = async (config) => { const e = new Error('Network Error'); e.config = config; e.isAxiosError = true; throw e }
    await expect(api.get('/a')).rejects.toThrow('Cannot reach the server')
  })
})
