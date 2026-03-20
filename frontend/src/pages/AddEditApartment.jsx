import { useState, useEffect } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Save, Loader2, Link as LinkIcon, ChevronDown, ChevronUp, X, Upload, ImageIcon, Pencil, CheckSquare } from 'lucide-react'
import {
  getApartment, createApartment, updateApartment, getSettings,
  getComplexes, createComplex, uploadApartmentImage, deleteApartmentImage,
} from '../api/client'
import ScrapeModal from '../components/ScrapeModal'

const EMPTY = {
  nickname: '', address: '', unit_number: '', floor: '', source_url: '', status: 'considering',
  complex_id: null,
  bedrooms: '', bathrooms: '', sqft: '', available_date: '', lease_term_months: '',
  application_fee: '', deposit: '', deposit_refundable: true, base_rent: '',
  fee_parking: '', fee_trash: '', fee_pet: '', fee_internet: '', fee_electricity: '',
  fee_gas: '', fee_water: '', fee_sewer: '', fee_renter_insurance: '', fee_storage: '',
  fee_amenity: '', fee_laundry: '', fee_other: '', fee_other_description: '',
  parking_type: '', parking_spots: '',
  pet_friendly: false, pet_deposit: '', pet_restrictions: '',
  has_gym: false, has_pool: false, has_in_unit_laundry: false, has_laundry_in_building: false,
  has_dishwasher: false, has_ac: false, has_heat: false, has_balcony: false, has_yard: false,
  has_storage: false, has_ev_charging: false, has_concierge: false, furnished: false, smoking_allowed: false,
  commute_work_address: '', commute_departure_time: '08:00',
  personal_rating: '', pros: '', cons: '', notes: '',
  images: [],
}

function Section({ title, children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="card overflow-hidden">
      <button
        type="button"
        className="w-full flex items-center justify-between p-4 text-left hover:bg-slate-50 transition-colors"
        onClick={() => setOpen(!open)}
      >
        <span className="font-semibold text-slate-800">{title}</span>
        {open ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
      </button>
      {open && <div className="px-4 pb-4 border-t border-slate-100">{children}</div>}
    </div>
  )
}

function Field({ label, hint, children }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {hint && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
    </div>
  )
}

function NumberInput({ name, value, onChange, placeholder = '0', prefix = '$', min = 0 }) {
  return (
    <div className="relative">
      {prefix && (
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">{prefix}</span>
      )}
      <input
        type="number"
        name={name}
        min={min}
        step="0.01"
        className={`input ${prefix ? 'pl-7' : ''}`}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
      />
    </div>
  )
}

function CheckField({ label, name, checked, onChange }) {
  return (
    <label className="flex items-center gap-2 cursor-pointer select-none">
      <input
        type="checkbox"
        name={name}
        className="rounded border-slate-300 text-blue-600"
        checked={checked}
        onChange={onChange}
      />
      <span className="text-sm text-slate-700">{label}</span>
    </label>
  )
}

export default function AddEditApartment() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const isEdit = !!id

  const [form, setForm] = useState(EMPTY)
  const [showScrape, setShowScrape] = useState(false)
  const [localComplexes, setLocalComplexes] = useState(null) // null = use query data
  const [showNewComplex, setShowNewComplex] = useState(false)
  const [newComplexName, setNewComplexName] = useState('')
  const [newComplexAddr, setNewComplexAddr] = useState('')
  const [newImageUrl, setNewImageUrl] = useState('')
  const [imageUploading, setImageUploading] = useState(false)
  const [showApplyDefaults, setShowApplyDefaults] = useState(false)
  const [defaultGroups, setDefaultGroups] = useState({
    fees: true,
    oneTime: true,
    parking: true,
    petPolicy: true,
    amenities: true,
  })

  const { data: settings = {} } = useQuery({ queryKey: ['settings'], queryFn: getSettings })
  const { data: complexesData = [] } = useQuery({ queryKey: ['complexes'], queryFn: getComplexes })
  const complexes = localComplexes ?? complexesData

  const { data: existing, isLoading } = useQuery({
    queryKey: ['apartment', id],
    queryFn: () => getApartment(id),
    enabled: isEdit,
  })

  useEffect(() => {
    if (existing) {
      const f = {}
      Object.keys(EMPTY).forEach((k) => {
        const v = existing[k]
        if (k === 'images') {
          f[k] = Array.isArray(v) ? v : []
        } else if (k === 'complex_id') {
          f[k] = v ?? null
        } else if (v == null || v === '') {
          f[k] = EMPTY[k]
        } else if (typeof EMPTY[k] === 'boolean') {
          f[k] = Boolean(v)
        } else {
          f[k] = v
        }
      })
      setForm(f)
    }
  }, [existing])

  useEffect(() => {
    if (!isEdit && settings.default_work_address) {
      setForm((f) => ({ ...f, commute_work_address: settings.default_work_address }))
    }
    if (!isEdit && settings.default_departure_time) {
      setForm((f) => ({ ...f, commute_departure_time: settings.default_departure_time }))
    }
  }, [settings, isEdit])

  const mut = useMutation({
    mutationFn: (data) => isEdit ? updateApartment(id, data) : createApartment(data),
    onSuccess: (apt) => {
      qc.invalidateQueries({ queryKey: ['apartments'] })
      if (isEdit) qc.invalidateQueries({ queryKey: ['apartment', id] })
      navigate(`/apartments/${apt.id}`)
    },
  })

  function set(name, value) {
    setForm((f) => ({ ...f, [name]: value }))
  }

  function handleChange(e) {
    const { name, value, type, checked } = e.target
    set(name, type === 'checkbox' ? checked : value)
  }

  function handleScrapeApply(data) {
    setForm((f) => {
      const next = { ...f }
      Object.entries(data).forEach(([k, v]) => {
        if (k in EMPTY && v != null && v !== '') {
          if (typeof EMPTY[k] === 'boolean') next[k] = Boolean(v)
          else next[k] = v
        }
      })
      return next
    })
  }

  async function handleCreateComplex() {
    if (!newComplexName.trim()) return
    try {
      const created = await createComplex({ name: newComplexName.trim(), address: newComplexAddr.trim() })
      setLocalComplexes([...complexes, created])
      set('complex_id', created.id)
      if (created.address && !form.address) set('address', created.address)
      qc.invalidateQueries({ queryKey: ['complexes'] })
      setNewComplexName('')
      setNewComplexAddr('')
      setShowNewComplex(false)
    } catch {
      alert('Failed to create complex')
    }
  }

  function handleComplexChange(e) {
    const selectedId = Number(e.target.value) || null
    set('complex_id', selectedId)
    if (selectedId) {
      const c = complexes.find((cx) => cx.id === selectedId)
      if (c?.address && !form.address) set('address', c.address)
    }
  }

  const FIELD_GROUPS = {
    fees: ['fee_parking', 'fee_trash', 'fee_pet', 'fee_internet', 'fee_electricity',
           'fee_gas', 'fee_water', 'fee_sewer', 'fee_renter_insurance', 'fee_storage',
           'fee_amenity', 'fee_laundry', 'fee_other', 'fee_other_description'],
    oneTime: ['application_fee', 'deposit', 'deposit_refundable', 'pet_deposit'],
    parking: ['parking_type', 'parking_spots'],
    petPolicy: ['pet_friendly', 'pet_restrictions'],
    amenities: ['has_gym', 'has_pool', 'has_in_unit_laundry', 'has_laundry_in_building',
                'has_dishwasher', 'has_ac', 'has_heat', 'has_balcony', 'has_yard',
                'has_storage', 'has_ev_charging', 'has_concierge', 'furnished', 'smoking_allowed'],
  }

  function handleApplyComplexDefaults() {
    const selectedComplex = complexes.find((cx) => cx.id === form.complex_id)
    if (!selectedComplex?.template) return
    const tpl = selectedComplex.template
    setForm((f) => {
      const next = { ...f }
      Object.entries(FIELD_GROUPS).forEach(([group, fields]) => {
        if (!defaultGroups[group]) return
        fields.forEach((field) => {
          const val = tpl[field]
          if (val == null) return
          if (typeof EMPTY[field] === 'boolean') {
            next[field] = Boolean(val)
          } else {
            next[field] = val === 0 ? 0 : (val || EMPTY[field])
          }
        })
      })
      return next
    })
    setShowApplyDefaults(false)
  }

  function handleAddImageUrl() {
    if (!newImageUrl.trim()) return
    set('images', [...(form.images || []), newImageUrl.trim()])
    setNewImageUrl('')
  }

  function handleRemoveImage(url) {
    set('images', (form.images || []).filter((u) => u !== url))
    // If editing and it's a local upload, also delete from server
    if (isEdit && url.startsWith('/uploads/')) {
      deleteApartmentImage(id, url).catch(() => {})
    }
  }

  async function handleFileUpload(e) {
    if (!isEdit) return
    const files = Array.from(e.target.files)
    if (!files.length) return
    setImageUploading(true)
    try {
      for (const file of files) {
        const result = await uploadApartmentImage(id, file)
        set('images', result.images)
      }
      qc.invalidateQueries({ queryKey: ['apartment', id] })
    } catch {
      alert('Failed to upload image')
    } finally {
      setImageUploading(false)
      e.target.value = ''
    }
  }

  function preparePayload() {
    const payload = {}
    Object.entries(form).forEach(([k, v]) => {
      if (k === 'images') {
        payload[k] = v // already an array
      } else if (k === 'complex_id') {
        payload[k] = v // null or number
      } else if (v === '' || v === null || v === undefined) {
        payload[k] = null
      } else if (typeof v === 'boolean') {
        payload[k] = v ? 1 : 0
      } else {
        payload[k] = v
      }
    })
    if (!payload.nickname || !payload.nickname.trim()) {
      throw new Error('Apartment name is required')
    }
    return payload
  }

  function handleSubmit(e) {
    e.preventDefault()
    try {
      mut.mutate(preparePayload())
    } catch (err) {
      alert(err.message)
    }
  }

  const FEE_ROWS = [
    { name: 'fee_parking', label: 'Parking' },
    { name: 'fee_trash', label: 'Trash / Waste Removal' },
    { name: 'fee_pet', label: 'Pet Fee' },
    { name: 'fee_internet', label: 'Internet / WiFi' },
    { name: 'fee_electricity', label: 'Electricity (est.)' },
    { name: 'fee_gas', label: 'Gas / Heating (est.)' },
    { name: 'fee_water', label: 'Water (est.)' },
    { name: 'fee_sewer', label: 'Sewer (est.)' },
    { name: 'fee_renter_insurance', label: "Renter's Insurance" },
    { name: 'fee_storage', label: 'Storage Unit' },
    { name: 'fee_amenity', label: 'Amenity / Building Fee' },
    { name: 'fee_laundry', label: 'Laundry (coin-op est.)' },
  ]

  const currentImages = Array.isArray(form.images) ? form.images : []

  if (isLoading) return <div className="flex items-center justify-center h-64 text-slate-400">Loading…</div>

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-3xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">
          {isEdit ? 'Edit Apartment' : 'Add Apartment'}
        </h1>
        <button type="submit" className="btn-primary" disabled={mut.isPending}>
          {mut.isPending ? <><Loader2 size={16} className="animate-spin" /> Saving…</> : <><Save size={16} /> Save</>}
        </button>
      </div>

      {/* Error */}
      {mut.isError && (
        <div className="p-3 bg-red-50 text-red-700 rounded-xl text-sm">
          {mut.error?.response?.data?.error || mut.error?.message || 'Failed to save'}
        </div>
      )}

      {/* URL Scraper */}
      {!isEdit && (
        <div className="card p-4 bg-blue-50 border-blue-200">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-blue-900 flex items-center gap-2">
                <LinkIcon size={16} />
                Import from listing URL
              </div>
              <div className="text-sm text-blue-700 mt-0.5">
                Paste a link from Apartments.com, Zillow, Craigslist, etc.
              </div>
            </div>
            <button
              type="button"
              className="btn bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500"
              onClick={() => setShowScrape(true)}
            >
              Fetch Details
            </button>
          </div>
        </div>
      )}

      {/* Identity */}
      <Section title="Basic Information">
        <div className="mt-4 grid sm:grid-cols-2 gap-4">
          <Field label="Apartment Name / Nickname *" hint="e.g. 'Downtown 2BR' or 'Oak St Studio'">
            <input type="text" name="nickname" className="input" required value={form.nickname} onChange={handleChange} placeholder="My Apartment" />
          </Field>
          <Field label="Status">
            <select name="status" className="input" value={form.status} onChange={handleChange}>
              <option value="considering">Considering</option>
              <option value="visited">Visited</option>
              <option value="applied">Applied</option>
              <option value="rejected">Rejected</option>
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Complex / Building" hint="Group this listing under a building complex for easy comparison">
              <div className="flex gap-2">
                <select
                  className="input flex-1"
                  value={form.complex_id || ''}
                  onChange={handleComplexChange}
                >
                  <option value="">— No complex —</option>
                  {complexes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}{c.address ? ` — ${c.address}` : ''}</option>
                  ))}
                </select>
                {form.complex_id && (
                  <Link
                    to={`/complexes/${form.complex_id}/edit`}
                    className="btn-secondary text-sm whitespace-nowrap"
                    title="Edit complex"
                  >
                    <Pencil size={14} />
                  </Link>
                )}
                <button
                  type="button"
                  className="btn-secondary text-sm whitespace-nowrap"
                  onClick={() => setShowNewComplex((v) => !v)}
                >
                  + New
                </button>
              </div>

              {/* Apply Complex Defaults panel */}
              {form.complex_id && (() => {
                const sel = complexes.find((cx) => cx.id === form.complex_id)
                const hasTpl = sel?.template && Object.values(sel.template).some((v) => v != null && v !== '' && v !== 0 && v !== false)
                if (!hasTpl) return null
                return (
                  <div className="mt-2">
                    <button
                      type="button"
                      className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-800 font-medium"
                      onClick={() => setShowApplyDefaults((v) => !v)}
                    >
                      <CheckSquare size={14} />
                      Apply complex defaults
                      {showApplyDefaults ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    {showApplyDefaults && (
                      <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-lg space-y-2">
                        <p className="text-xs text-blue-700 font-medium">Select which defaults to apply from <span className="font-semibold">{sel.name}</span>:</p>
                        <div className="grid sm:grid-cols-2 gap-2">
                          {[
                            ['fees', 'Monthly Fees'],
                            ['oneTime', 'One-Time Costs'],
                            ['parking', 'Parking'],
                            ['petPolicy', 'Pet Policy'],
                            ['amenities', 'Amenities'],
                          ].map(([key, label]) => (
                            <label key={key} className="flex items-center gap-2 cursor-pointer text-sm text-blue-800">
                              <input
                                type="checkbox"
                                className="rounded border-blue-300 text-blue-600"
                                checked={defaultGroups[key]}
                                onChange={(e) => setDefaultGroups((g) => ({ ...g, [key]: e.target.checked }))}
                              />
                              {label}
                            </label>
                          ))}
                        </div>
                        <div className="flex gap-2 pt-1">
                          <button type="button" className="btn-primary text-sm" onClick={handleApplyComplexDefaults}>
                            Apply Selected
                          </button>
                          <button type="button" className="btn-secondary text-sm" onClick={() => setShowApplyDefaults(false)}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })()}

              {showNewComplex && (
                <div className="mt-2 p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                  <input
                    className="input"
                    placeholder="Complex name *"
                    value={newComplexName}
                    onChange={(e) => setNewComplexName(e.target.value)}
                  />
                  <input
                    className="input"
                    placeholder="Address (optional)"
                    value={newComplexAddr}
                    onChange={(e) => setNewComplexAddr(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <button type="button" className="btn-primary text-sm" onClick={handleCreateComplex}>
                      Create Complex
                    </button>
                    <button type="button" className="btn-secondary text-sm" onClick={() => setShowNewComplex(false)}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </Field>
          </div>
          <Field label="Street Address">
            <input type="text" name="address" className="input" value={form.address} onChange={handleChange} placeholder="123 Main St, City, ST 12345" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Unit #">
              <input type="text" name="unit_number" className="input" value={form.unit_number} onChange={handleChange} placeholder="2B" />
            </Field>
            <Field label="Floor">
              <input type="number" name="floor" className="input" min="1" value={form.floor} onChange={handleChange} placeholder="1" />
            </Field>
          </div>
          <Field label="Listing URL" hint="Source URL for reference">
            <input type="url" name="source_url" className="input" value={form.source_url} onChange={handleChange} placeholder="https://…" />
          </Field>
        </div>
      </Section>

      {/* Size & Availability */}
      <Section title="Size & Availability">
        <div className="mt-4 grid sm:grid-cols-2 gap-4">
          <Field label="Bedrooms">
            <select name="bedrooms" className="input" value={form.bedrooms} onChange={handleChange}>
              <option value="">—</option>
              <option value="0">Studio</option>
              <option value="1">1</option>
              <option value="1.5">1.5</option>
              <option value="2">2</option>
              <option value="2.5">2.5</option>
              <option value="3">3</option>
              <option value="3.5">3.5</option>
              <option value="4">4</option>
              <option value="5">5+</option>
            </select>
          </Field>
          <Field label="Bathrooms">
            <select name="bathrooms" className="input" value={form.bathrooms} onChange={handleChange}>
              <option value="">—</option>
              <option value="1">1</option>
              <option value="1.5">1.5</option>
              <option value="2">2</option>
              <option value="2.5">2.5</option>
              <option value="3">3</option>
              <option value="3.5">3.5</option>
            </select>
          </Field>
          <Field label="Square Footage">
            <input type="number" name="sqft" className="input" min="0" value={form.sqft} onChange={handleChange} placeholder="850" />
          </Field>
          <Field label="Available Date">
            <input type="date" name="available_date" className="input" value={form.available_date} onChange={handleChange} />
          </Field>
          <Field label="Lease Term (months)">
            <select name="lease_term_months" className="input" value={form.lease_term_months} onChange={handleChange}>
              <option value="">—</option>
              <option value="1">Month-to-month</option>
              <option value="3">3 months</option>
              <option value="6">6 months</option>
              <option value="9">9 months</option>
              <option value="12">12 months</option>
              <option value="18">18 months</option>
              <option value="24">24 months</option>
            </select>
          </Field>
        </div>
      </Section>

      {/* Financials */}
      <Section title="Financial — One-Time Costs">
        <div className="mt-4 grid sm:grid-cols-2 gap-4">
          <Field label="Application Fee">
            <NumberInput name="application_fee" value={form.application_fee} onChange={handleChange} placeholder="50" />
          </Field>
          <Field label="Security Deposit">
            <NumberInput name="deposit" value={form.deposit} onChange={handleChange} placeholder="1500" />
          </Field>
          <div className="sm:col-span-2">
            <CheckField label="Security deposit is refundable" name="deposit_refundable" checked={form.deposit_refundable} onChange={handleChange} />
          </div>
        </div>
      </Section>

      {/* Monthly Rent & Fees */}
      <Section title="Monthly Rent & Extra Fees">
        <div className="mt-4 space-y-4">
          <Field label="Base Rent (monthly) *">
            <NumberInput name="base_rent" value={form.base_rent} onChange={handleChange} placeholder="1500" />
          </Field>

          <p className="text-xs text-slate-400">
            Leave blank if a fee doesn't apply. Enter 0 if it's included in rent.
          </p>

          <div className="grid sm:grid-cols-2 gap-4">
            {FEE_ROWS.map(({ name, label }) => (
              <Field key={name} label={label}>
                <NumberInput name={name} value={form[name]} onChange={handleChange} />
              </Field>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Other Fee">
              <NumberInput name="fee_other" value={form.fee_other} onChange={handleChange} />
            </Field>
            <Field label="Other Fee Description">
              <input type="text" name="fee_other_description" className="input" value={form.fee_other_description} onChange={handleChange} placeholder="e.g. Admin fee" />
            </Field>
          </div>
        </div>
      </Section>

      {/* Parking */}
      <Section title="Parking" defaultOpen={false}>
        <div className="mt-4 grid sm:grid-cols-2 gap-4">
          <Field label="Parking Type">
            <select name="parking_type" className="input" value={form.parking_type} onChange={handleChange}>
              <option value="">—</option>
              <option value="street">Street</option>
              <option value="surface">Surface Lot</option>
              <option value="covered">Covered</option>
              <option value="garage">Garage</option>
              <option value="assigned">Assigned</option>
            </select>
          </Field>
          <Field label="Number of Spots">
            <input type="number" name="parking_spots" className="input" min="0" value={form.parking_spots} onChange={handleChange} placeholder="1" />
          </Field>
        </div>
      </Section>

      {/* Pet Policy */}
      <Section title="Pet Policy" defaultOpen={false}>
        <div className="mt-4 space-y-4">
          <CheckField label="Pet Friendly" name="pet_friendly" checked={form.pet_friendly} onChange={handleChange} />
          {form.pet_friendly && (
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Pet Deposit (one-time)">
                <NumberInput name="pet_deposit" value={form.pet_deposit} onChange={handleChange} />
              </Field>
              <Field label="Pet Restrictions">
                <input type="text" name="pet_restrictions" className="input" value={form.pet_restrictions} onChange={handleChange} placeholder="e.g. Cats only, max 25 lbs" />
              </Field>
            </div>
          )}
        </div>
      </Section>

      {/* Amenities */}
      <Section title="Amenities & Features" defaultOpen={false}>
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[
            ['has_gym', 'Gym / Fitness Center'],
            ['has_pool', 'Swimming Pool'],
            ['has_in_unit_laundry', 'In-Unit Laundry'],
            ['has_laundry_in_building', 'Laundry in Building'],
            ['has_dishwasher', 'Dishwasher'],
            ['has_ac', 'Air Conditioning'],
            ['has_heat', 'Heating Included'],
            ['has_balcony', 'Balcony / Patio'],
            ['has_yard', 'Yard / Outdoor Space'],
            ['has_storage', 'Storage Unit'],
            ['has_ev_charging', 'EV Charging'],
            ['has_concierge', 'Concierge / Doorman'],
            ['furnished', 'Furnished'],
            ['smoking_allowed', 'Smoking Allowed'],
          ].map(([name, label]) => (
            <CheckField key={name} label={label} name={name} checked={form[name]} onChange={handleChange} />
          ))}
        </div>
      </Section>

      {/* Commute */}
      <Section title="Commute" defaultOpen={false}>
        <div className="mt-4 grid sm:grid-cols-2 gap-4">
          <Field label="Work Address" hint="Used to calculate your commute time">
            <input type="text" name="commute_work_address" className="input" value={form.commute_work_address} onChange={handleChange} placeholder="456 Office Blvd, City, ST" />
          </Field>
          <Field label="Typical Departure Time">
            <input type="time" name="commute_departure_time" className="input" value={form.commute_departure_time} onChange={handleChange} />
          </Field>
        </div>
        <p className="text-xs text-slate-400 mt-2">
          Save the apartment, then open it to calculate the commute time using your address.
        </p>
      </Section>

      {/* Photos */}
      <Section title="Photos" defaultOpen={false}>
        <div className="mt-4 space-y-4">
          {/* Existing images */}
          {currentImages.length > 0 && (
            <div className="flex gap-2 flex-wrap">
              {currentImages.map((url, i) => (
                <div key={i} className="relative group">
                  <img src={url} alt={`Photo ${i + 1}`} className="h-24 w-24 object-cover rounded-lg border border-slate-200" />
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(url)}
                    className="absolute -top-1.5 -right-1.5 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Add by URL */}
          <div className="flex gap-2">
            <input
              type="url"
              className="input flex-1"
              placeholder="Paste image URL…"
              value={newImageUrl}
              onChange={(e) => setNewImageUrl(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddImageUrl() } }}
            />
            <button type="button" className="btn-secondary text-sm whitespace-nowrap" onClick={handleAddImageUrl}>
              <ImageIcon size={14} /> Add URL
            </button>
          </div>

          {/* File upload (edit mode only) */}
          {isEdit ? (
            <label className={`flex items-center gap-2 btn-secondary text-sm cursor-pointer w-fit ${imageUploading ? 'opacity-50 pointer-events-none' : ''}`}>
              <input type="file" className="sr-only" accept="image/*" multiple onChange={handleFileUpload} disabled={imageUploading} />
              <Upload size={14} />
              {imageUploading ? 'Uploading…' : 'Upload from Device'}
            </label>
          ) : (
            <p className="text-xs text-slate-400 flex items-center gap-1.5">
              <Upload size={12} />
              Save this listing first to upload photos from your device.
            </p>
          )}
        </div>
      </Section>

      {/* Notes & Rating */}
      <Section title="Your Notes & Rating" defaultOpen={false}>
        <div className="mt-4 space-y-4">
          <Field label="Personal Rating (1–10)">
            <div className="flex items-center gap-3">
              <input
                type="range"
                name="personal_rating"
                min="1"
                max="10"
                step="1"
                className="flex-1 accent-blue-600"
                value={form.personal_rating || 5}
                onChange={handleChange}
              />
              <span className="w-8 text-center font-bold text-blue-700">
                {form.personal_rating || '—'}
              </span>
            </div>
          </Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Pros">
              <textarea name="pros" className="input" rows="4" value={form.pros} onChange={handleChange} placeholder="One pro per line…" />
            </Field>
            <Field label="Cons">
              <textarea name="cons" className="input" rows="4" value={form.cons} onChange={handleChange} placeholder="One con per line…" />
            </Field>
          </div>
          <Field label="Notes">
            <textarea name="notes" className="input" rows="3" value={form.notes} onChange={handleChange} placeholder="Any other thoughts…" />
          </Field>
        </div>
      </Section>

      {/* Submit */}
      <div className="flex justify-end gap-3 pb-8">
        <button type="button" className="btn-secondary" onClick={() => navigate(-1)}>
          Cancel
        </button>
        <button type="submit" className="btn-primary" disabled={mut.isPending}>
          {mut.isPending ? <><Loader2 size={16} className="animate-spin" /> Saving…</> : <><Save size={16} /> {isEdit ? 'Save Changes' : 'Add Apartment'}</>}
        </button>
      </div>

      {showScrape && (
        <ScrapeModal onApply={handleScrapeApply} onClose={() => setShowScrape(false)} />
      )}
    </form>
  )
}
