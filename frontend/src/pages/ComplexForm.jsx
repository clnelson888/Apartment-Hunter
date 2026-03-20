import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Save, Loader2, ChevronDown, ChevronUp } from 'lucide-react'
import { getComplex, createComplex, updateComplex } from '../api/client'

// Fields that belong in the template (shared across all units in a complex)
const EMPTY_TEMPLATE = {
  // Monthly fees
  fee_parking: '', fee_trash: '', fee_pet: '', fee_internet: '',
  fee_electricity: '', fee_gas: '', fee_water: '', fee_sewer: '',
  fee_renter_insurance: '', fee_storage: '', fee_amenity: '', fee_laundry: '',
  fee_other: '', fee_other_description: '',
  // One-time costs
  application_fee: '', deposit: '', deposit_refundable: true, pet_deposit: '',
  // Parking
  parking_type: '', parking_spots: '',
  // Pet policy
  pet_friendly: false, pet_restrictions: '',
  // Amenities
  has_gym: false, has_pool: false, has_in_unit_laundry: false, has_laundry_in_building: false,
  has_dishwasher: false, has_ac: false, has_heat: false, has_balcony: false, has_yard: false,
  has_storage: false, has_ev_charging: false, has_concierge: false, furnished: false, smoking_allowed: false,
}

const EMPTY = {
  name: '',
  address: '',
  website: '',
  template: EMPTY_TEMPLATE,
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

export default function ComplexForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const isEdit = !!id

  const [form, setForm] = useState(EMPTY)

  const { data: existing, isLoading } = useQuery({
    queryKey: ['complex', id],
    queryFn: () => getComplex(id),
    enabled: isEdit,
  })

  useEffect(() => {
    if (existing) {
      setForm({
        name: existing.name || '',
        address: existing.address || '',
        website: existing.website || '',
        template: { ...EMPTY_TEMPLATE, ...(existing.template || {}) },
      })
    }
  }, [existing])

  const mut = useMutation({
    mutationFn: (data) => isEdit ? updateComplex(id, data) : createComplex(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['complexes'] })
      if (isEdit) qc.invalidateQueries({ queryKey: ['complex', id] })
      navigate('/complexes')
    },
  })

  function setTop(name, value) {
    setForm((f) => ({ ...f, [name]: value }))
  }

  function setTpl(name, value) {
    setForm((f) => ({ ...f, template: { ...f.template, [name]: value } }))
  }

  function handleTopChange(e) {
    const { name, value } = e.target
    setTop(name, value)
  }

  function handleTplChange(e) {
    const { name, value, type, checked } = e.target
    setTpl(name, type === 'checkbox' ? checked : value)
  }

  function preparePayload() {
    const template = {}
    Object.entries(form.template).forEach(([k, v]) => {
      if (v === '' || v === null || v === undefined) {
        template[k] = null
      } else if (typeof v === 'boolean') {
        template[k] = v ? 1 : 0
      } else {
        template[k] = v
      }
    })
    return {
      name: form.name.trim(),
      address: form.address.trim(),
      website: form.website.trim(),
      template,
    }
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!form.name.trim()) { alert('Complex name is required'); return }
    mut.mutate(preparePayload())
  }

  const tpl = form.template

  if (isLoading) return <div className="flex items-center justify-center h-64 text-slate-400">Loading…</div>

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-3xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isEdit ? 'Edit Complex' : 'New Complex'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Set shared defaults for all listings in this complex. These can be applied to any apartment you assign here.
          </p>
        </div>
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

      {/* Basic Info */}
      <Section title="Complex Information">
        <div className="mt-4 grid sm:grid-cols-2 gap-4">
          <Field label="Complex Name *">
            <input
              type="text"
              name="name"
              className="input"
              required
              value={form.name}
              onChange={handleTopChange}
              placeholder="Oakwood Apartments"
            />
          </Field>
          <Field label="Website">
            <input
              type="url"
              name="website"
              className="input"
              value={form.website}
              onChange={handleTopChange}
              placeholder="https://…"
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Address" hint="Used to auto-fill apartment addresses when this complex is selected">
              <input
                type="text"
                name="address"
                className="input"
                value={form.address}
                onChange={handleTopChange}
                placeholder="123 Main St, City, ST 12345"
              />
            </Field>
          </div>
        </div>
      </Section>

      {/* Monthly Fees */}
      <Section title="Monthly Fees">
        <p className="text-xs text-slate-400 mt-3 mb-4">
          Set the monthly fees that are consistent across all units. Leave blank if not applicable. Enter 0 if included in rent.
        </p>
        <div className="grid sm:grid-cols-2 gap-4">
          {FEE_ROWS.map(({ name, label }) => (
            <Field key={name} label={label}>
              <NumberInput name={name} value={tpl[name]} onChange={handleTplChange} />
            </Field>
          ))}
        </div>
        <div className="grid sm:grid-cols-2 gap-4 mt-4">
          <Field label="Other Fee">
            <NumberInput name="fee_other" value={tpl.fee_other} onChange={handleTplChange} />
          </Field>
          <Field label="Other Fee Description">
            <input
              type="text"
              name="fee_other_description"
              className="input"
              value={tpl.fee_other_description}
              onChange={handleTplChange}
              placeholder="e.g. Admin fee"
            />
          </Field>
        </div>
      </Section>

      {/* One-Time Costs */}
      <Section title="One-Time Costs" defaultOpen={false}>
        <div className="mt-4 grid sm:grid-cols-2 gap-4">
          <Field label="Application Fee">
            <NumberInput name="application_fee" value={tpl.application_fee} onChange={handleTplChange} placeholder="50" />
          </Field>
          <Field label="Security Deposit">
            <NumberInput name="deposit" value={tpl.deposit} onChange={handleTplChange} placeholder="1500" />
          </Field>
          <div className="sm:col-span-2">
            <CheckField
              label="Security deposit is refundable"
              name="deposit_refundable"
              checked={Boolean(tpl.deposit_refundable)}
              onChange={handleTplChange}
            />
          </div>
        </div>
      </Section>

      {/* Parking */}
      <Section title="Parking" defaultOpen={false}>
        <div className="mt-4 grid sm:grid-cols-2 gap-4">
          <Field label="Parking Type">
            <select name="parking_type" className="input" value={tpl.parking_type} onChange={handleTplChange}>
              <option value="">—</option>
              <option value="street">Street</option>
              <option value="surface">Surface Lot</option>
              <option value="covered">Covered</option>
              <option value="garage">Garage</option>
              <option value="assigned">Assigned</option>
            </select>
          </Field>
          <Field label="Number of Spots">
            <input
              type="number"
              name="parking_spots"
              className="input"
              min="0"
              value={tpl.parking_spots}
              onChange={handleTplChange}
              placeholder="1"
            />
          </Field>
        </div>
      </Section>

      {/* Pet Policy */}
      <Section title="Pet Policy" defaultOpen={false}>
        <div className="mt-4 space-y-4">
          <CheckField
            label="Pet Friendly"
            name="pet_friendly"
            checked={Boolean(tpl.pet_friendly)}
            onChange={handleTplChange}
          />
          {tpl.pet_friendly && (
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Pet Deposit (one-time)">
                <NumberInput name="pet_deposit" value={tpl.pet_deposit} onChange={handleTplChange} />
              </Field>
              <Field label="Pet Restrictions">
                <input
                  type="text"
                  name="pet_restrictions"
                  className="input"
                  value={tpl.pet_restrictions}
                  onChange={handleTplChange}
                  placeholder="e.g. Cats only, max 25 lbs"
                />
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
            <CheckField
              key={name}
              label={label}
              name={name}
              checked={Boolean(tpl[name])}
              onChange={handleTplChange}
            />
          ))}
        </div>
      </Section>

      {/* Actions */}
      <div className="flex justify-end gap-3 pb-8">
        <button type="button" className="btn-secondary" onClick={() => navigate('/complexes')}>
          Cancel
        </button>
        <button type="submit" className="btn-primary" disabled={mut.isPending}>
          {mut.isPending
            ? <><Loader2 size={16} className="animate-spin" /> Saving…</>
            : <><Save size={16} /> {isEdit ? 'Save Changes' : 'Create Complex'}</>
          }
        </button>
      </div>
    </form>
  )
}
