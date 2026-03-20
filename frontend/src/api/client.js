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

export const duplicateApartment = (id) =>
  api.post(`/apartments/${id}/duplicate`).then((r) => r.data)

// ─── Images ───────────────────────────────────────────────────────────────────

export const uploadApartmentImage = (id, file) => {
  const form = new FormData()
  form.append('image', file)
  return api.post(`/apartments/${id}/images/upload`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }).then((r) => r.data)
}

export const deleteApartmentImage = (id, url) =>
  api.delete(`/apartments/${id}/images`, { data: { url } }).then((r) => r.data)

// ─── Complexes ────────────────────────────────────────────────────────────────

export const getComplexes = () => api.get('/complexes').then((r) => r.data)

export const getComplex = (id) => api.get(`/complexes/${id}`).then((r) => r.data)

export const createComplex = (data) => api.post('/complexes', data).then((r) => r.data)

export const updateComplex = (id, data) => api.put(`/complexes/${id}`, data).then((r) => r.data)

export const deleteComplex = (id) => api.delete(`/complexes/${id}`).then((r) => r.data)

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

// ─── Geocode ──────────────────────────────────────────────────────────────────

export const geocodeSingle = (address) =>
  api.post('/geocode/single', { address }).then((r) => r.data)

export const batchGeocode = (ids) =>
  api.post('/geocode/batch', ids ? { ids } : {}).then((r) => r.data)

// ─── Common Locations ─────────────────────────────────────────────────────────

export const getCommonLocations = () =>
  api.get('/common-locations').then((r) => r.data)

export const createCommonLocation = (data) =>
  api.post('/common-locations', data).then((r) => r.data)

export const updateCommonLocation = (id, data) =>
  api.put(`/common-locations/${id}`, data).then((r) => r.data)

export const deleteCommonLocation = (id) =>
  api.delete(`/common-locations/${id}`).then((r) => r.data)

export const calculateLocationCommutes = (id) =>
  api.post(`/common-locations/${id}/calculate-commutes`).then((r) => r.data)

export const getLocationRoute = (locationId, apartmentId, mode = 'driving') =>
  api.get(`/common-locations/${locationId}/route`, {
    params: { apartmentId, mode },
  }).then((r) => r.data)
