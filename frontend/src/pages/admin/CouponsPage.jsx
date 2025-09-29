import React, { useEffect, useState } from 'react'
import api from '../../api'
import toast from 'react-hot-toast'
import ConfirmDialog from '../../components/admin/Common/ConfirmDialog'
import CouponForm from '../../components/admin/Coupons/CouponForm'

export default function CouponsPage(){
  const [items,setItems] = useState([])
  const [loading,setLoading] = useState(false)
  const [showForm,setShowForm] = useState(false)
  const [editing,setEditing] = useState(null)
  const [confirmOpen,setConfirmOpen] = useState(false)
  const [confirmTarget,setConfirmTarget] = useState(null)
  const [confirmLoading,setConfirmLoading] = useState(false)
  const [saving,setSaving] = useState(false)
  const [formErrors,setFormErrors] = useState(null)
  const [lastError,setLastError] = useState(null)

  const load = async (force=false) => {
    setLoading(true)
    try{
  const r = await api.request('/admin/coupons')
      const data = (r && r.data) ? r.data : r
      setItems(Array.isArray(data) ? data : (data.data || []))
    }catch(e){
      console.error('Failed to load coupons', e)
      toast.error('Failed to load coupons')
    }
    setLoading(false)
  }

  useEffect(()=>{ load() }, [])

  const onSave = async (payload) => {
    setSaving(true)
    setFormErrors(null)
    try{
        if (editing) {
        await api.request(`/admin/coupons/${editing.coupon_id}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
        toast.success('Coupon updated')
      } else {
        await api.request('/admin/coupons', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
        toast.success('Coupon created')
      }
      setShowForm(false)
      setEditing(null)
      await load(true)
    }catch(e){
      console.error('coupon save failed', e)
      setLastError(e)
      // validation errors
      if (e && e.status === 422 && e.data && e.data.errors) {
        setFormErrors(e.data.errors)
        const msgs = Object.values(e.data.errors).flat().join(' ')
        toast.error(msgs)
      } else {
        toast.error((e && e.data && e.data.message) ? e.data.message : 'Save failed')
      }
    }
    setSaving(false)
  }

  const handleEdit = (c) => { setEditing(c); setShowForm(true) }
  const handleDelete = (c) => { setConfirmTarget(c); setConfirmOpen(true) }
  const doDelete = async () => {
    if (!confirmTarget) return
    setConfirmLoading(true)
    try{
  await api.request(`/admin/coupons/${confirmTarget.coupon_id}`, { method: 'DELETE' })
      toast.success('Coupon deleted')
      setConfirmOpen(false)
      setConfirmTarget(null)
      await load(true)
    }catch(e){
      toast.error('Delete failed')
    }
    setConfirmLoading(false)
  }

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">Coupons</h1>
        <div>
          <button className="px-3 py-2 bg-indigo-600 text-white rounded" onClick={()=>{ setEditing(null); setShowForm(true) }}>Add Coupon</button>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmOpen}
        title={confirmTarget ? `Delete ${confirmTarget.code}?` : 'Delete coupon?'}
        message={confirmTarget ? `This will permanently delete the coupon ${confirmTarget.code}.` : 'Are you sure?'}
        onConfirm={doDelete}
        onCancel={()=>{ setConfirmOpen(false); setConfirmTarget(null) }}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        loading={confirmLoading}
      />

      <div className="bg-white rounded-lg shadow overflow-x-auto">
        <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between border-b py-4'>
          <div className="px-6 py-4">
            <h2 className="text-lg font-semibold text-gray-900">Coupons</h2>
            <p className="mt-1 text-sm text-gray-600">Manage your site's coupons and discounts</p>
          </div>
          <div className="w-full sm:w-90 px-6 py-4">
            {/* Optionally add a search box later */}
          </div>
        </div>

        {loading ? <div className="p-6 text-center">Loading...</div> : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Code</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type / Value</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Min order</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Valid from</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Valid to</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Active</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {items.length === 0 ? (
                  <tr><td colSpan={8} className="px-6 py-4 text-center text-gray-500">No coupons</td></tr>
                ) : (
                  items.map(c => (
                    <tr key={c.coupon_id} className="border-b border-gray-200 hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{c.code}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{c.description || '—'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{c.discount_type} {c.discount_value}{c.discount_type === 'percentage' ? '%' : ''}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{c.min_order_amount || '0'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{c.valid_from || '—'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{c.valid_to || '—'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{c.is_active ? <span className="text-green-600">Yes</span> : <span className="text-gray-500">No</span>}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end space-x-2">
                          <button className="px-2 py-1 border rounded text-sm" onClick={()=>handleEdit(c)}>Edit</button>
                          <button className="px-2 py-1 border rounded text-sm text-red-600" onClick={()=>handleDelete(c)}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm && (
        <div className="mt-4 bg-white rounded shadow p-4">
          <CouponForm coupon={editing} onSave={onSave} onCancel={()=>{ setShowForm(false); setEditing(null) }} formErrors={formErrors} saving={saving} />
          {lastError ? (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 text-sm text-red-800 rounded">
              <div className="font-semibold">Server error (debug)</div>
              <pre className="text-xs mt-2 max-h-40 overflow-auto">{JSON.stringify(lastError, null, 2)}</pre>
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
