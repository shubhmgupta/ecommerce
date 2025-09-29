import React, { useState, useEffect } from 'react'

export default function CouponForm({ coupon, onSave, onCancel, formErrors, saving }){
  const [form, setForm] = useState({
    code: '',
    description: '',
    discount_type: 'percentage',
    discount_value: '0',
    max_discount_amount: '',
    min_order_amount: '',
    usage_limit: '',
    usage_per_user: '',
    valid_from: '',
    valid_to: '',
    is_active: true,
  })

  useEffect(()=>{
    if (coupon) {
      setForm({
        code: coupon.code || '',
        description: coupon.description || '',
        discount_type: coupon.discount_type || 'percentage',
        discount_value: (coupon.discount_value !== undefined && coupon.discount_value !== null) ? String(coupon.discount_value) : '0',
        max_discount_amount: coupon.max_discount_amount || '',
        min_order_amount: coupon.min_order_amount || '',
        usage_limit: coupon.usage_limit || '',
        usage_per_user: coupon.usage_per_user || '',
        // convert ISO/DB timestamp to local datetime-local input value (YYYY-MM-DDTHH:MM:SS)
        valid_from: coupon.valid_from ? (()=>{
          try{
            const d = new Date(coupon.valid_from)
            if (isNaN(d)) return ''
            const pad = n => String(n).padStart(2,'0')
            return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
          }catch(e){ return '' }
        })() : '',
        valid_to: coupon.valid_to ? (()=>{
          try{
            const d = new Date(coupon.valid_to)
            if (isNaN(d)) return ''
            const pad = n => String(n).padStart(2,'0')
            return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
          }catch(e){ return '' }
        })() : '',
        is_active: coupon.is_active === undefined ? true : !!coupon.is_active,
      })
    }
  },[coupon])

  const handle = (k,v) => setForm(f => ({ ...f, [k]: v }))
  const [localErrors, setLocalErrors] = useState(null)

  const submit = async () => {
    // Basic client validation: code is required when creating
    if (!coupon && !form.code) {
      setLocalErrors({ code: ['Code is required'] })
      return
    }
    setLocalErrors(null)

    const payload = { ...form }
    // Convert numeric-ish fields to numbers or null
    const toNumberOrNull = (v) => {
      if (v === '' || v === null || v === undefined) return null
      const n = Number(String(v))
      return Number.isNaN(n) ? null : n
    }
    payload.discount_value = toNumberOrNull(payload.discount_value) ?? 0
    payload.max_discount_amount = toNumberOrNull(payload.max_discount_amount)
    payload.min_order_amount = toNumberOrNull(payload.min_order_amount)
    payload.usage_limit = toNumberOrNull(payload.usage_limit)
    payload.usage_per_user = toNumberOrNull(payload.usage_per_user)

    // is_active boolean
    payload.is_active = !!payload.is_active

    // Convert datetime-local values like '2025-09-29T20:03:53' to 'YYYY-MM-DD HH:MM:SS'
    if (payload.valid_from && payload.valid_from.indexOf('T') !== -1) payload.valid_from = payload.valid_from.replace('T',' ').slice(0,19)
    if (payload.valid_to && payload.valid_to.indexOf('T') !== -1) payload.valid_to = payload.valid_to.replace('T',' ').slice(0,19)

    // When editing an existing coupon, avoid sending `code` (backend does not expect to change it)
    if (coupon && payload.code) delete payload.code

    await onSave(payload)
  }

  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700">Code</label>
          <input value={form.code} onChange={e=>handle('code', e.target.value)} className={`mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:ring-indigo-500 focus:border-indigo-500`} readOnly={!!coupon} />
          {coupon ? <div className="text-xs text-gray-500 mt-1">Coupon code cannot be changed after creation.</div> : null}
          {localErrors && localErrors.code ? <div className="text-xs text-red-600 mt-1">{localErrors.code.join(' ')}</div> : null}
          {formErrors && formErrors.code ? <div className="text-xs text-red-600 mt-1">{formErrors.code.join(' ')}</div> : null}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Active</label>
          <div className="mt-1">
            <label className="inline-flex items-center">
              <input type="checkbox" checked={!!form.is_active} onChange={e=>handle('is_active', e.target.checked)} className="h-4 w-4 text-indigo-600 border-gray-300 rounded" />
              <span className="ml-2 text-sm text-gray-700">Active</span>
            </label>
          </div>
        </div>

        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700">Description</label>
          <input value={form.description} onChange={e=>handle('description', e.target.value)} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:ring-indigo-500 focus:border-indigo-500" />
          {formErrors && formErrors.description ? <div className="text-xs text-red-600 mt-1">{formErrors.description.join(' ')}</div> : null}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Discount type</label>
          <select value={form.discount_type} onChange={e=>handle('discount_type', e.target.value)} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:ring-indigo-500 focus:border-indigo-500">
            <option value="percentage">Percentage</option>
            <option value="flat">Flat</option>
          </select>
          {formErrors && formErrors.discount_type ? <div className="text-xs text-red-600 mt-1">{formErrors.discount_type.join(' ')}</div> : null}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Discount value</label>
          <input type="number" value={form.discount_value} onChange={e=>handle('discount_value', e.target.value)} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:ring-indigo-500 focus:border-indigo-500" />
          {formErrors && formErrors.discount_value ? <div className="text-xs text-red-600 mt-1">{formErrors.discount_value.join(' ')}</div> : null}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Max discount amount</label>
          <input type="number" value={form.max_discount_amount} onChange={e=>handle('max_discount_amount', e.target.value)} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:ring-indigo-500 focus:border-indigo-500" />
          {formErrors && formErrors.max_discount_amount ? <div className="text-xs text-red-600 mt-1">{formErrors.max_discount_amount.join(' ')}</div> : null}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Min order amount</label>
          <input type="number" value={form.min_order_amount} onChange={e=>handle('min_order_amount', e.target.value)} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:ring-indigo-500 focus:border-indigo-500" />
          {formErrors && formErrors.min_order_amount ? <div className="text-xs text-red-600 mt-1">{formErrors.min_order_amount.join(' ')}</div> : null}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Usage limit</label>
          <input type="number" value={form.usage_limit} onChange={e=>handle('usage_limit', e.target.value)} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:ring-indigo-500 focus:border-indigo-500" />
          {formErrors && formErrors.usage_limit ? <div className="text-xs text-red-600 mt-1">{formErrors.usage_limit.join(' ')}</div> : null}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Usage per user</label>
          <input type="number" value={form.usage_per_user} onChange={e=>handle('usage_per_user', e.target.value)} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:ring-indigo-500 focus:border-indigo-500" />
          {formErrors && formErrors.usage_per_user ? <div className="text-xs text-red-600 mt-1">{formErrors.usage_per_user.join(' ')}</div> : null}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Valid from (local)</label>
          <input type="datetime-local" value={form.valid_from} onChange={e=>handle('valid_from', e.target.value)} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:ring-indigo-500 focus:border-indigo-500" />
          {formErrors && formErrors.valid_from ? <div className="text-xs text-red-600 mt-1">{formErrors.valid_from.join(' ')}</div> : null}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Valid to (local)</label>
          <input type="datetime-local" value={form.valid_to} onChange={e=>handle('valid_to', e.target.value)} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:ring-indigo-500 focus:border-indigo-500" />
          {formErrors && formErrors.valid_to ? <div className="text-xs text-red-600 mt-1">{formErrors.valid_to.join(' ')}</div> : null}
        </div>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button onClick={submit} disabled={saving} className={`inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white ${saving ? 'bg-gray-400' : 'bg-indigo-600 hover:bg-indigo-700'}`}>
          {saving ? 'Saving...' : (coupon ? 'Update coupon' : 'Create coupon')}
        </button>
        <button onClick={onCancel} className="px-4 py-2 border rounded-md text-sm">Cancel</button>
      </div>
    </div>
  )
}
