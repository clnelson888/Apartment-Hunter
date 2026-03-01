import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/layout/Layout'
import Dashboard from './pages/Dashboard'
import ApartmentList from './pages/ApartmentList'
import AddEditApartment from './pages/AddEditApartment'
import ApartmentDetail from './pages/ApartmentDetail'
import Compare from './pages/Compare'
import Settings from './pages/Settings'
import SearchListings from './pages/SearchListings'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="apartments" element={<ApartmentList />} />
          <Route path="apartments/new" element={<AddEditApartment />} />
          <Route path="apartments/:id" element={<ApartmentDetail />} />
          <Route path="apartments/:id/edit" element={<AddEditApartment />} />
          <Route path="compare" element={<Compare />} />
          <Route path="search" element={<SearchListings />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
