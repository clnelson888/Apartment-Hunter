import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

// ─── Apartments ───────────────────────────────────────────────────────────────

export const getApartments = () => api.get('/apartments').then((r) => r.data)

export const getApartment = (id) => api.get(`/apartments/${id}`).then((r) => r.data)

export const createApartment = (data) => api.post('/apartments', data).then((r) => r.data)

export const updateApartment = (id, data) => api.put(`/apartments/${id}`, data).then((r) => r.data)

export const deleteApartment = (id) => api.delete(`/apartments/${id}`).then((r) => r.data)

export const compareApartments = (ids) =>
  api.post('/apartments/compare', { ids }).then((r) => r.data)

// ─── Scraper ──────────────────────────────────────────────────────────────────

export const scrapeUrl = (url) => api.post('/scrape', { url }).then((r) => r.data)

// ─── Commute ──────────────────────────────────────────────────────────────────

export const calculateCommute = ({ origin, destination, departureTime, apartmentId }) =>
  api.post('/commute', { origin, destination, departureTime, apartmentId }).then((r) => r.data)

// ─── Search ───────────────────────────────────────────────────────────────────

export const searchRentCast = (params) =>
  api.post('/search/rentcast', params).then((r) => r.data)

// ─── Settings ─────────────────────────────────────────────────────────────────

export const getSettings = () => api.get('/settings').then((r) => r.data)

export const updateSettings = (data) => api.put('/settings', data).then((r) => r.data)
