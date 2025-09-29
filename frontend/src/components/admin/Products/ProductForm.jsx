import React, { useState, useRef, useEffect } from 'react'
import Modal from '../../common/Modal'
import Input from '../../UI/Input'
import Select from '../../UI/Select'
import Button from '../../UI/Button'
import toast from 'react-hot-toast'
import api from '../../../api'

export default function ProductForm({ product = null, categories = [], onSave, onCancel }){
  const [form, setForm] = useState({
    category_id: product?.category_id || '',
    name: product?.name || '',
    slug: product?.slug || '',
    description: product?.description || '',
    brand: product?.brand || '',
    base_price: product?.base_price || 0,
    tax_rate: product?.tax_rate ?? 0,
  })
  const [productAttributes, setProductAttributes] = useState(product?.product_attributes || [])
  const [variants, setVariants] = useState(product?.variants || [])
  const [images, setImages] = useState(product?.images?.map(i=>({ image_url: i.image_url, is_primary: !!i.is_primary, variant_sku: i.variant?.sku ?? null })) || [])
  const [skuShortCode, setSkuShortCode] = useState('')
  const [skuStartNumber, setSkuStartNumber] = useState(1)
  const [skuPad, setSkuPad] = useState(3)
  const fileRefs = useRef({})

  useEffect(()=>{
    if (product) {
      setForm({
        category_id: product.category_id || '',
        name: product.name || '',
        slug: product.slug || '',
        description: product.description || '',
        brand: product.brand || '',
        base_price: product.base_price || 0,
        tax_rate: product.tax_rate ?? 0,
      })
      setProductAttributes(product.product_attributes || deriveAttributesFromVariants(product.variants || []))
      setVariants(product.variants || [])
      setImages(product.images?.map(i=>({ image_url: i.image_url, is_primary: !!i.is_primary, variant_sku: i.variant?.sku ?? null })) || [])
    }
  }, [product])

  const change = (k,v) => setForm(prev=>({...prev,[k]:v}))

  const addVariant = () => setVariants(prev=>[...prev,{ sku: '', price: 0, stock: 0, tax_rate: form.tax_rate || 0 }])
  // update variant with discounts and attributes
  const updateVariant = (idx, key, val) => setVariants(prev=> prev.map((v,i)=> i===idx ? {...v,[key]:val} : v))
  const removeVariant = (idx) => setVariants(prev=> prev.filter((_,i)=>i!==idx))

  const addImage = () => setImages(prev=>[...prev,{ image_url: '', is_primary: false, variant_sku: '' }])
  const updateImage = (idx, key, val) => setImages(prev=> prev.map((v,i)=> i===idx ? {...v,[key]:val} : v))
  const removeImage = (idx) => { setImages(prev=> prev.filter((_,i)=>i!==idx)); delete fileRefs.current[idx]; }

  const handleFile = (e, idx) => {
    const f = e.target.files && e.target.files[0]
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => updateImage(idx, 'image_url', reader.result)
    reader.readAsDataURL(f)
  }

  const submit = async (e) => {
    e?.preventDefault()
    try{
      const token = localStorage.getItem('token')
      const productPayload = {
        category_id: form.category_id || null,
        name: form.name,
        slug: form.slug,
        description: form.description,
        brand: form.brand,
        base_price: Number(form.base_price) || 0,
        tax_rate: Number(form.tax_rate) || 0,
      }
      const payload = {
        product: productPayload,
        product_attributes: productAttributes,
        variants: variants.map(v=>({ sku: v.sku, price: Number(v.price)||0, stock: Number(v.stock)||0, tax_rate: Number(v.tax_rate)||0, discount_type: v.discount_type||null, discount_value: v.discount_value||null, attributes: v.attributes||{} })),
        images: images.map(img=>({ image_url: img.image_url, is_primary: !!img.is_primary, variant_sku: img.variant_sku || null }))
      }
      let url = '/admin/products/full'
      let method = 'POST'
      if (product && product.product_id) {
        // include product_id so backend can route to updateFull when using POST as well
        payload.product.product_id = product.product_id
        url = `/admin/products/${product.product_id}/full`
        method = 'PUT'
      }

      // Debug: log outgoing payload and request details to console
      console.debug('[ProductForm] submitting payload:', payload)
      console.debug('[ProductForm] request:', { url, method })

      const res = await api.request(url, { method, headers: {'Content-Type':'application/json','Authorization': token? 'Bearer '+token : ''}, body: JSON.stringify(payload) })
      console.debug('[ProductForm] server response:', res)

      toast.success(product ? 'Product updated' : 'Product created')
      onSave && onSave()
    }catch(err){
      // Detailed logging for debugging server-side errors (including array->string)
      console.error('[ProductForm] submit error:', err)
      // If error thrown by api.request, it usually has {status, data}
      if (err && err.data) console.debug('[ProductForm] error data:', err.data)
      toast.error((err && err.data && err.data.message) ? err.data.message : 'Save failed')
    }
  }

  // SKU generation helpers (must be inside component to access state)
  const buildSkusForList = (list) => {
    let next = Number(skuStartNumber) || 1
    const pad = Number(skuPad) || 3
    const padNum = (n) => String(n).padStart(pad, '0')
    const generated = list.map(v => {
      let sku = ''
      if (skuShortCode && skuShortCode.trim()){
        sku = `${skuShortCode.trim().toUpperCase()}${padNum(next)}`
      }else{
        const namePart = (form.name || 'PRD').toString().trim().toUpperCase().replace(/\s+/g,'-')
        const attrPart = v.attributes ? Object.values(v.attributes).map(a=> (''+a).toString().trim().toUpperCase().replace(/\s+/g,'-')) .join('-') : ''
        sku = [namePart, attrPart, padNum(next)].filter(Boolean).join('-')
      }
      next++
      return {...v, sku, tax_rate: v.tax_rate ?? form.tax_rate ?? 0}
    })
    return generated
  }

  const generateSKUs = () => {
    const withSkus = buildSkusForList(variants)
    setVariants(withSkus)
  }


  return (
    <Modal title={product ? 'Edit Product' : 'Create Product'} onClose={onCancel} isOpen={true} showFooter={false} size="full">
  <form onSubmit={submit} className="space-y-4 p-2">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Select label="Category" name="category_id" value={form.category_id} onChange={(e)=>change('category_id', e.target.value)} options={[{value:'',label:'Select category'}, ...categories.map(c=>({ value: c.category_id, label: c.name }))]} required className="w-full" />
            <Input label="Name" name="name" value={form.name} onChange={(e)=>change('name', e.target.value)} required className="mt-2 w-full" />
            <Input label="Slug" name="slug" value={form.slug} onChange={(e)=>change('slug', e.target.value)} required className="mt-2 w-full" />
            <Input label="Brand" name="brand" value={form.brand} onChange={(e)=>change('brand', e.target.value)} className="mt-2 w-full" />
            <Input label="Base Price" name="base_price" type="number" value={form.base_price} onChange={(e)=>change('base_price', e.target.value)} className="mt-2 w-full" required />
            <div className="mt-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <textarea value={form.description} onChange={(e)=>change('description', e.target.value)} rows="4" className="w-full p-2 border rounded" />
            </div>
          </div>

          <div>
            <div className="mb-2">
              <h4 className="font-medium">Attributes</h4>
              <AttributesEditor
                attributes={productAttributes}
                onChange={setProductAttributes}
              />
              <div className="mt-2">
                <Button type="button" variant="secondary" onClick={() => {
                  // generate variants from attributes and immediately build SKUs
                  const generated = generateVariantsFromAttributes(productAttributes, form.base_price, variants)
                  const withSkus = buildSkusForList(generated)
                  setVariants(withSkus)
                }}>Generate Variants</Button>
              </div>
            </div>

            <div className="mb-4">
              <h4 className="font-medium">Variants</h4>
              <div className="space-y-2 mt-2">
                {variants.map((v, idx) => (
                  <div key={idx} className="p-2 border rounded">
                    <div className="flex flex-wrap gap-2 items-center">
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-gray-600">{renderVariantAttributes(v.attributes)}</div>
                        <div className="mt-1 grid grid-cols-1 sm:grid-cols-6 gap-2">
                          <div className="flex flex-col">
                            <label className="text-xs text-gray-600">SKU</label>
                            <Input placeholder="SKU" value={v.sku} onChange={(e)=>updateVariant(idx,'sku',e.target.value)} className="w-full" />
                          </div>
                          <div className="flex flex-col">
                            <label className="text-xs text-gray-600">Price</label>
                            <Input placeholder="Price" type="number" value={v.price} onChange={(e)=>updateVariant(idx,'price',e.target.value)} className="w-full" />
                          </div>
                          <div className="flex flex-col">
                            <label className="text-xs text-gray-600">Stock</label>
                            <Input placeholder="Stock" type="number" value={v.stock} onChange={(e)=>updateVariant(idx,'stock',e.target.value)} className="w-full" />
                          </div>
                          <div className="flex flex-col">
                            <label className="text-xs text-gray-600">Tax rate (%)</label>
                            <Input placeholder="Tax rate" type="number" value={v.tax_rate ?? form.tax_rate ?? 0} onChange={(e)=>updateVariant(idx,'tax_rate',e.target.value)} className="w-full" />
                          </div>
                          <div className="flex flex-col">
                            <label className="text-xs text-gray-600">Discount type</label>
                            <Select value={v.discount_type||''} onChange={(e)=>updateVariant(idx,'discount_type', e.target.value)} options={[{value:'',label:'No discount'},{value:'flat',label:'Flat'},{value:'percent',label:'Percent'}]} className="w-full" />
                          </div>
                          {v.discount_type ? (
                            <div className="flex flex-col">
                              <label className="text-xs text-gray-600">Discount value</label>
                              <Input placeholder="Discount" type="number" value={v.discount_value||0} onChange={(e)=>updateVariant(idx,'discount_value',e.target.value)} className="w-full" />
                            </div>
                          ) : (
                            <div />
                          )}
                          <div className="flex items-end">
                            <button type="button" onClick={()=>removeVariant(idx)} className="text-red-600">Remove</button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                <div>
                  <Button type="button" variant="secondary" onClick={addVariant}>Add Variant</Button>
                </div>
              </div>
            </div>

            <div>
              <h4 className="font-medium">Images</h4>
              <div className="space-y-2 mt-2">
                {images.map((img, idx) => (
                  <div key={idx} className="p-2 border rounded">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <input ref={el => fileRefs.current[idx]=el} type="file" accept="image/*" onChange={(e)=>handleFile(e, idx)} className="w-full sm:w-auto" />
                      <input placeholder="Or image URL" value={img.image_url} onChange={(e)=>updateImage(idx,'image_url',e.target.value)} className="flex-1 p-2 border rounded w-full" />
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-1"><input type="checkbox" checked={img.is_primary} onChange={(e)=>updateImage(idx,'is_primary',e.target.checked)} /> Primary</label>
                        <button type="button" onClick={()=>removeImage(idx)} className="text-red-600">Remove</button>
                      </div>
                    </div>
                    {img.image_url && <img src={img.image_url} className="mt-2 h-28 object-contain" alt="preview" />}
                  </div>
                ))}
                <div>
                  <Button type="button" variant="secondary" onClick={addImage}>Add Image</Button>
                </div>
              </div>
            </div>
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700">Tax rate (%)</label>
              <Input type="number" value={form.tax_rate} onChange={(e)=>change('tax_rate', e.target.value)} className="w-32 mt-1" />
              <div className="text-xs text-gray-500 mt-1">Tax will be applied during billing; final prices will include tax.</div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
          <Button type="submit" variant="primary">Save Product</Button>
        </div>
      </form>
    </Modal>
  )
}

// Helpers
function deriveAttributesFromVariants(variants){
  const map = {}
  variants.forEach(v => {
    if (!v.attributes) return
    // attributes may be an object map { name: value } or an array of { name, value }
    if (Array.isArray(v.attributes)){
      v.attributes.forEach(av => {
        const k = av.name || av.attribute || av.attribute?.name || av.attribute_name || av.attribute_id
        const val = av.value || av.display_value || av.displayValue || av
        if (!k) return
        map[k] = map[k] || new Set()
        map[k].add(val)
      })
    } else if (typeof v.attributes === 'object'){
      Object.entries(v.attributes).forEach(([k,val])=>{
        map[k] = map[k] || new Set()
        map[k].add(val)
      })
    }
  })
  return Object.entries(map).map(([name, set])=>({ name, values: Array.from(set) }))
}

function generateVariantsFromAttributes(attributes, basePrice = 0, existingVariants = []){
  // attributes: [{name, values: []}]
  if (!attributes || attributes.length === 0) return existingVariants
  // cartesian product
  const combos = [[]]
  attributes.forEach(attr => {
    const vals = attr.values && attr.values.length ? attr.values : ['']
    const newCombos = []
    combos.forEach(c => {
      vals.forEach(v => newCombos.push([...c, { [attr.name]: v }]))
    })
    combos.splice(0, combos.length, ...newCombos)
  })
  // turn combos into variant objects
  return combos.map((c, idx) => {
    const attrs = Object.assign({}, ...c)
    const sku = 'VAR-' + Math.random().toString(36).substring(2,8).toUpperCase()
    return { sku, price: basePrice, stock: 0, attributes: attrs, tax_rate: undefined }
  })
}

function renderVariantAttributes(attrs){
  if (!attrs) return null
  // build array of JSX nodes with bolded keys and separators
  const parts = []
  const pushPair = (key, val, idx) => {
    parts.push(
      <span key={"attr-"+key+"-"+idx} className="text-sm text-gray-700">
        <strong className="font-semibold">{key}:</strong>
        <span className="ml-1">{val}</span>
      </span>
    )
  }

  if (Array.isArray(attrs)){
    attrs.forEach((a, i) => {
      const key = a.name || a.attribute?.name || a.attribute_name || a.attribute_id
      const val = a.value || a.display_value || a.displayValue || ''
      if (key) pushPair(key, val, i)
    })
  } else if (typeof attrs === 'object'){
    Object.entries(attrs).forEach(([k,v], i) => pushPair(k, v, i))
  } else {
    parts.push(<span key="attr-single" className="text-sm text-gray-700">{String(attrs)}</span>)
  }

  // intersperse separators
  const interspersed = []
  parts.forEach((p, i) => {
    if (i > 0) interspersed.push(<span key={"sep-"+i} className="text-gray-400 mx-2">|</span>)
    interspersed.push(p)
  })
  return <div className="flex flex-wrap items-center gap-1">{interspersed}</div>
}

  

function AttributesEditor({ attributes = [], onChange }){
  const [local, setLocal] = React.useState(() => attributes && attributes.length ? attributes.map(a=>({ name: a.name || '', values: Array.isArray(a.values) ? a.values.slice() : [] })) : [])
  useEffect(()=> setLocal(attributes && attributes.length ? attributes.map(a=>({ name: a.name || '', values: Array.isArray(a.values) ? a.values.slice() : [] })) : []), [attributes])

  const updateName = (idx, name) => {
    const clone = local.map((a,i)=> i===idx ? {...a, name} : a)
    setLocal(clone); onChange(clone)
  }
  const updateValue = (idx, valIdx, value) => {
    const clone = local.map((a,i)=> {
      if (i !== idx) return a
      const vals = (a.values||[]).slice()
      vals[valIdx] = value
      return {...a, values: vals}
    })
    setLocal(clone); onChange(clone)
  }
  const addValue = (idx) => {
    const clone = local.map((a,i)=> i===idx ? {...a, values: [...(a.values||[]), '']} : a)
    setLocal(clone); onChange(clone)
  }
  const removeValue = (idx, valIdx) => {
    const clone = local.map((a,i)=> {
      if (i !== idx) return a
      const vals = (a.values||[]).slice(); vals.splice(valIdx,1)
      return {...a, values: vals}
    })
    setLocal(clone); onChange(clone)
  }

  const addAttr = () => { const clone=[...local, { name:'', values:[''] }]; setLocal(clone); onChange(clone) }
  const removeAttr = (idx) => { const clone = local.filter((_,i)=>i!==idx); setLocal(clone); onChange(clone) }

  return (
    <div className="space-y-3">
      {local.map((a, idx) => (
        <div key={idx} className="p-2 border rounded">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <label className="text-sm font-medium w-full sm:w-48">Attribute name</label>
            <input value={a.name} onChange={(e)=>updateName(idx, e.target.value)} placeholder="e.g., Color, Size, RAM" className="p-1 border rounded w-full sm:w-auto" />
            <div className="ml-auto">
              <button type="button" onClick={()=>removeAttr(idx)} className="text-red-600">Remove attribute</button>
            </div>
          </div>

          <div className="mt-2 space-y-2">
            <div className="text-xs text-gray-500">Enter one value per row. Example: for Color use "Blue" then "Black" then "Green" — do not separate with commas.</div>
            {(a.values || []).map((v, vi) => (
              <div key={vi} className="flex gap-2 items-center">
                <label className="text-sm w-16">Value {vi+1}</label>
                <input value={v} onChange={(e)=>updateValue(idx, vi, e.target.value)} placeholder={`e.g. Blue`} className="p-1 border rounded flex-1" />
                <button type="button" onClick={()=>removeValue(idx, vi)} className="text-red-600">Remove</button>
              </div>
            ))}
            <div>
              <button type="button" onClick={()=>addValue(idx)} className="px-2 py-1 bg-gray-100 rounded">Add value</button>
            </div>
          </div>
        </div>
      ))}
      <div>
        <button type="button" onClick={addAttr} className="px-2 py-1 bg-gray-100 rounded">Add Attribute</button>
      </div>
    </div>
  )
}
