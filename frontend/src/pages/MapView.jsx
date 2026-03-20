import { useState, useEffect, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Map, Table2, Loader2 } from 'lucide-react'
import {
  getApartments,
  getSettings,
  getCommonLocations,
  geocodeSingle,
  batchGeocode,
  getLocationRoute,
} from '../api/client'
import { calculateScore, parseWeights } from '../utils/scoring'
import { ROUTE_COLORS } from '../utils/mapColors'
import ApartmentMap from '../components/map/ApartmentMap'
import MapControls from '../components/map/MapControls'
import CommonLocationsPanel from '../components/map/CommonLocationsPanel'
import CommonLocationsTable from '../components/map/CommonLocationsTable'

export default function MapView() {
  const qc = useQueryClient()

  // ─── Data queries ──────────────────────────────────────────────────────────
  const { data: apartments = [], isLoading: aptsLoading } = useQuery({
    queryKey: ['apartments'],
    queryFn: getApartments,
  })

  const { data: settings = {} } = useQuery({
    queryKey: ['settings'],
    queryFn: getSettings,
  })

  const { data: commonLocations = [], isLoading: locsLoading } = useQuery({
    queryKey: ['common-locations'],
    queryFn: getCommonLocations,
  })

  const workAddress = settings.default_work_address || ''

  const { data: workCoords } = useQuery({
    queryKey: ['geocode', workAddress],
    queryFn: () => geocodeSingle(workAddress),
    enabled: !!workAddress,
    staleTime: Infinity,
    retry: false,
  })

  // ─── UI state ──────────────────────────────────────────────────────────────
  const [colorMode, setColorMode] = useState('score')
  const [selectedLocationId, setSelectedLocationId] = useState(null)
  const [routeMode, setRouteMode] = useState('driving')
  const [activeTab, setActiveTab] = useState('map')  // 'map' | 'table'
  const [showLocationsPanel, setShowLocationsPanel] = useState(false)
  const [routes, setRoutes] = useState(new Map())
  const [routesLoading, setRoutesLoading] = useState(false)
  const [isBatchGeocoding, setIsBatchGeocoding] = useState(false)

  // ─── Scoring ───────────────────────────────────────────────────────────────
  const weights = useMemo(() => parseWeights(settings), [settings])
  const scoredApartments = useMemo(() => {
    return apartments.map((apt) => ({
      ...apt,
      _score: calculateScore(apt, weights, apartments),
    }))
  }, [apartments, weights])

  // ─── Route colors — fixed per apartment index ──────────────────────────────
  const apartmentColors = useMemo(
    () => scoredApartments.map((_, i) => ROUTE_COLORS[i % ROUTE_COLORS.length]),
    [scoredApartments]
  )

  // ─── Load routes when location or mode changes ─────────────────────────────
  useEffect(() => {
    if (selectedLocationId == null) {
      setRoutes(new Map())
      return
    }

    const geocodedApts = scoredApartments.filter((a) => a.latitude != null && a.longitude != null)
    if (geocodedApts.length === 0) return

    setRoutesLoading(true)
    const newRoutes = new Map()

    Promise.allSettled(
      geocodedApts.map(async (apt) => {
        try {
          const route = await getLocationRoute(selectedLocationId, apt.id, routeMode)
          newRoutes.set(apt.id, route)
        } catch (_) {
          // Route unavailable — just skip
        }
      })
    ).finally(() => {
      setRoutes(new Map(newRoutes))
      setRoutesLoading(false)
    })
  }, [selectedLocationId, routeMode]) // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Batch geocode ─────────────────────────────────────────────────────────
  async function handleBatchGeocode() {
    setIsBatchGeocoding(true)
    try {
      await batchGeocode()
      qc.invalidateQueries({ queryKey: ['apartments'] })
    } finally {
      setIsBatchGeocoding(false)
    }
  }

  // ─── Derived stats ─────────────────────────────────────────────────────────
  const ungeocodedCount = scoredApartments.filter(
    (a) => a.latitude == null && a.address
  ).length

  const isLoading = aptsLoading || locsLoading

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96 text-slate-400">
        <Loader2 className="animate-spin mr-2" size={20} />
        Loading map data…
      </div>
    )
  }

  return (
    <div className="-mx-4 sm:-mx-6 lg:-mx-8 -my-6">
      {/* Tab bar */}
      <div className="flex items-center gap-1 px-4 sm:px-6 lg:px-8 py-3 border-b border-slate-200 bg-white">
        <button
          onClick={() => setActiveTab('map')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'map'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Map size={15} />
          Map
        </button>
        <button
          onClick={() => setActiveTab('table')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'table'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Table2 size={15} />
          Commute Table
        </button>

        {routesLoading && (
          <div className="ml-auto flex items-center gap-1.5 text-xs text-slate-500">
            <Loader2 size={12} className="animate-spin" />
            Loading routes…
          </div>
        )}
      </div>

      {/* Map tab */}
      {activeTab === 'map' && (
        <div className="flex" style={{ height: 'calc(100vh - 64px - 49px)' }}>
          {/* Sidebar */}
          <div className="w-64 flex-shrink-0 bg-white border-r border-slate-200 p-4 overflow-y-auto">
            <MapControls
              colorMode={colorMode}
              onColorModeChange={setColorMode}
              routeMode={routeMode}
              onRouteModeChange={setRouteMode}
              selectedLocationId={selectedLocationId}
              onLocationSelect={setSelectedLocationId}
              commonLocations={commonLocations}
              onManageLocations={() => setShowLocationsPanel(true)}
              ungeocodedCount={ungeocodedCount}
              onBatchGeocode={handleBatchGeocode}
              isBatchGeocoding={isBatchGeocoding}
              apartments={scoredApartments}
              apartmentColors={apartmentColors}
            />
          </div>

          {/* Map */}
          <div className="flex-1 relative">
            {scoredApartments.filter((a) => a.latitude != null).length === 0 &&
             commonLocations.filter((l) => l.latitude != null).length === 0 &&
             !workCoords && (
              <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
                <div className="bg-white/90 rounded-xl p-6 text-center shadow max-w-sm">
                  <Map size={32} className="mx-auto text-slate-300 mb-2" />
                  <p className="text-slate-600 font-medium mb-1">No locations to show</p>
                  <p className="text-slate-400 text-sm">
                    Apartments are geocoded automatically when you add or edit them.
                    {ungeocodedCount > 0 && ' Use "Batch Geocode" in the sidebar to locate existing apartments.'}
                  </p>
                </div>
              </div>
            )}
            <ApartmentMap
              apartments={scoredApartments}
              commonLocations={commonLocations}
              colorMode={colorMode}
              selectedLocationId={selectedLocationId}
              routeMode={routeMode}
              routes={routes}
              workCoords={workCoords ?? null}
              workAddress={workAddress}
              apartmentColors={apartmentColors}
            />
          </div>
        </div>
      )}

      {/* Commute table tab */}
      {activeTab === 'table' && (
        <div className="bg-white">
          <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 py-3 border-b border-slate-200">
            <h2 className="font-semibold text-slate-900">Common Location Commutes</h2>
            <button
              onClick={() => setShowLocationsPanel(true)}
              className="text-sm text-blue-600 hover:text-blue-800 font-medium"
            >
              + Manage Locations
            </button>
          </div>
          <CommonLocationsTable
            apartments={scoredApartments}
            commonLocations={commonLocations}
          />
        </div>
      )}

      {/* Common locations panel (slide-in) */}
      {showLocationsPanel && (
        <CommonLocationsPanel
          onClose={() => setShowLocationsPanel(false)}
          locations={commonLocations}
        />
      )}
    </div>
  )
}
