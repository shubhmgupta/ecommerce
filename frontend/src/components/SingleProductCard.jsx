import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import * as api from '../api'
import ErrorBoundary from './common/ErrorBoundary'

const SingleProductCard = ({ product }) => {
  // State for selected attributes
  const [selectedAttributes, setSelectedAttributes] = useState({});
  
  // State for current variant and primary image
  const [currentVariant, setCurrentVariant] = useState(null);
  const [primaryImage, setPrimaryImage] = useState('');
  
  const { cart, refresh, setCart, addItemOptimistic, removeItemOptimistic } = useCart()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  const [buying, setBuying] = useState(false)
  
  // Initialize component with product data
  useEffect(() => {
    if (product && productVariants && productVariants.length > 0) {
      // choose a representative variant: prefer in-stock then lowest price
      const getStock = (v) => Number(v.stock ?? v.qty ?? v.quantity ?? v.inventory ?? v.inventory_qty ?? 0) || 0
      const getPrice = (v) => Number(v.final_price ?? v.price ?? v.base_price ?? 0) || 0
      const inStock = productVariants.filter(v => getStock(v) > 0)
      const candidates = inStock.length ? inStock : productVariants
      const rep = candidates.reduce((a,b) => getPrice(a) <= getPrice(b) ? a : b)
  const initialAttributes = {}
  const repMap = variantAttributesMap(rep || productVariants[0])
  Object.entries(repMap).forEach(([k,v]) => { initialAttributes[k] = normalizeVal(v) })
      setSelectedAttributes(initialAttributes)
      setCurrentVariant(rep || productVariants[0])
      
      // Set primary image
      const primaryImg = (product.images || []).find(img => img.is_primary === 1 || img.is_primary === true);
      if (primaryImg) {
        setPrimaryImage(primaryImg.image_url || primaryImg.url);
      } else if (product.images && product.images.length > 0) {
        setPrimaryImage(product.images[0].image_url || product.images[0].url);
      }
    }
  }, [product]);

  // Dev-time check: warn if any variant lacks a variant_id
  useEffect(() => {
    try {
      if (process.env.NODE_ENV !== 'production') {
        const missing = (product.variants || []).filter(v => !v || (v.variant_id === undefined || v.variant_id === null));
        if (missing.length > 0) {
          // eslint-disable-next-line no-console
          console.warn('SingleProductCard: Some variants are missing variant_id:', missing);
        }
      }
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('SingleProductCard: error checking variant ids', e);
    }
  }, [product]);
  // Update current variant when attributes change
  useEffect(() => {
    if (product && productVariants && Object.keys(selectedAttributes).length > 0) {
      const variant = (productVariants || []).find(v => {
        const vmap = variantAttributesMap(v);
        return Object.entries(selectedAttributes).every(([k,val]) => {
          if (val === '' || val === undefined || val === null) return true;
          // compare normalized to tolerate case/format differences
          return normalizeVal(vmap[k]) === normalizeVal(val);
        });
      });
      setCurrentVariant(variant || null);
    }
  }, [selectedAttributes, product]);

  // Handle attribute selection
  const handleAttributeSelect = (attribute, value) => {
    setSelectedAttributes(prev => ({
      ...prev,
      [attribute]: normalizeVal(value)
    }));
  };

  // Handle image selection
  const handleImageSelect = (imageUrl) => {
    setPrimaryImage(imageUrl);
  };

  // Normalize a variant's attributes into a name => value map.
  // Backend may return variant.attributes as an array of { attribute_id, value }
  // or as an object map { AttributeName: value } depending on endpoint.
  const variantAttributesMap = (variant) => {
    if (!variant) return {};
    const raw = variant.attributes;
    if (!raw) return {};
    if (!Array.isArray(raw) && typeof raw === 'object') return raw;
    const map = {};
    // build local attribute defs (prefer product.product_attributes if populated)
    const attributeDefs = (product && product.product_attributes && Array.isArray(product.product_attributes) && product.product_attributes.length) ? product.product_attributes : (product && product.attributes ? product.attributes : []);

    (raw || []).forEach(av => {
      const attrName = attributeDefs && Array.isArray(attributeDefs) ? (attributeDefs.find(a => a.attribute_id == av.attribute_id)?.name) : null;
      if (attrName) map[attrName] = av.value;
      else if (av.name) map[av.name] = av.value;
      else if (av.attribute_id) map[av.attribute_id] = av.value;
    });
    return map;
  }

  // Build attribute definitions for rendering: prefer prepared product.product_attributes (primitive values).
  const attributeDefs = (product && product.product_attributes && Array.isArray(product.product_attributes) && product.product_attributes.length)
    ? product.product_attributes
    : ((product && product.attributes && Array.isArray(product.attributes)) ? product.attributes.map(a => ({ attribute_id: a.attribute_id, name: a.name, display_name: a.display_name, values: (a.values || []).map(v => (v && v.value) ? v.value : v) })) : []);

  // Only consider variants that belong to this product. Some API responses may include variants from other products by mistake,
  // so we filter to variants where product_id matches (or where product_id is absent we assume it belongs).
  const productIdCanonical = product?.product_id ?? product?.id ?? product?.productId;
  const productVariants = Array.isArray(product?.variants)
    ? product.variants.filter(v => {
      if (!v) return false;
      const vPid = v.product_id ?? v.productId ?? v.product_id;
      if (vPid === undefined || vPid === null) return true; // no product_id present -> assume belongs
      return String(vPid) === String(productIdCanonical);
    })
    : [];

  // Helpers to canonicalize variant id and stock across different API shapes
  const getVariantId = (v) => v?.variant_id ?? v?.variantId ?? v?.id ?? v?.variantID ?? v?.value_id ?? undefined;
  const getVariantStock = (v) => Number(v?.stock ?? v?.qty ?? v?.quantity ?? v?.inventory ?? v?.inventory_qty ?? 0) || 0;
  const normalizeVal = (v) => String(v ?? '').trim().toLowerCase();

  // Calculate discounted price
  const calculatePrice = () => {
    if (!currentVariant) return { current: 0, original: 0, discount: 0, hasDiscount: false };
    
    const price = parseFloat(currentVariant.price || currentVariant.final_price || product.base_price || 0);
    let discountedPrice = price;
    let discountAmount = 0;
    let discountText = '';
    
    if (currentVariant.discount_type && currentVariant.discount_value) {
      if (currentVariant.discount_type === 'flat' || currentVariant.discount_type === 'amount') {
        discountAmount = parseFloat(currentVariant.discount_value);
        discountedPrice = Math.max(0, price - discountAmount);
        discountText = `₹${discountAmount.toLocaleString('en-IN')} OFF`;
      } else if (currentVariant.discount_type === 'percentage' || currentVariant.discount_type === 'percent') {
        discountAmount = price * (parseFloat(currentVariant.discount_value) / 100);
        discountedPrice = Math.max(0, price - discountAmount);
        discountText = `${currentVariant.discount_value}% OFF`;
      }
    }
    
    return {
      current: discountedPrice,
      original: price,
      discount: discountText,
      hasDiscount: discountAmount > 0
    };
  };

  // Get available options for an attribute based on current selection
  const getAvailableOptions = (attributeName) => {
    if (!product) return [];
    
    // Get all variants that match the currently selected attributes (except the one we're checking)
    const otherAttributes = { ...selectedAttributes };
    delete otherAttributes[attributeName];
    
    const availableVariants = (productVariants || []).filter(variant => 
      Object.entries(otherAttributes).every(([key, value]) => {
        if (value === '' || value === undefined || value === null) return true; // Skip if not selected yet
        const vmap = variantAttributesMap(variant);
        // compare normalized forms so casing/format differences don't filter out variants
        return normalizeVal(vmap[key]) === normalizeVal(value);
      })
    );

    // Extract unique values for the requested attribute from available variants
    const values = new Set();
    availableVariants.forEach(variant => {
      const vmap = variantAttributesMap(variant);
      if (vmap && vmap[attributeName] !== undefined && vmap[attributeName] !== null) values.add(String(vmap[attributeName]));
    });

    return Array.from(values);
  };

  // Check if an option is available
  const isOptionAvailable = (attributeName, value) => {
    try {
      const opts = getAvailableOptions(attributeName) || [];
      const norm = normalizeVal(value);
      return Array.isArray(opts) && opts.map(o => normalizeVal(o)).includes(norm);
    } catch (err) {
      console.error('isOptionAvailable failed', err, { attributeName, value, productId: product?.product_id });
      return false;
    }
  };

  const buyNow = async () => {
    if (!currentVariant) return;
    if (buying) return;
    setBuying(true)
    try {
      const vid = getVariantId(currentVariant);
      if (!vid) {
        // eslint-disable-next-line no-console
        console.warn('buyNow: currentVariant has no recognized id, proceeding without variant_id', { currentVariant });
      }
      const payload = vid ? {
        product_id: product.product_id,
        variant_id: vid,
        qty: 1,
        price_at_add: currentVariant.price ?? currentVariant.final_price ?? product.base_price,
        // include lightweight snapshots so guest cart shows title/image/availability
        product: { product_id: product.product_id, name: product.name, slug: product.slug, images: product.images ? product.images.slice(0,3) : undefined },
        variant: { ...(currentVariant || {}), variant_id: vid }
      } : { product_id: product.product_id, qty: 1, price_at_add: product.base_price, product: { product_id: product.product_id, name: product.name, slug: product.slug }, variant: undefined }
      // optimistic add: update UI immediately and navigate; background task will refresh authoritative cart
      addItemOptimistic(payload).catch(e => console.error('Buy now failed (background)', e))
      navigate('/checkout')
    } catch (e) {
      console.error('Buy now failed', e)
    } finally {
      setBuying(false)
    }
  }

  // compute price info defensively so render doesn't throw
  let priceInfo;
  try {
    priceInfo = calculatePrice();
  } catch (err) {
    console.error('calculatePrice failed', err, { productId: product?.product_id, currentVariant });
    priceInfo = { current: 0, original: 0, discount: '', hasDiscount: false };
  }

  // helpful debug trace when things go wrong in prod/dev
  try {
    // avoid noisy logging in production if console is not available
    if (typeof console !== 'undefined' && console.debug) {
      console.debug('SingleProductCard render', { productId: product?.product_id, variantId: getVariantId(currentVariant), adding });
    }
  } catch (err) {
    /* ignore */
  }

  // Dev-only debug snapshot (kept small & serializable)

  const addToCart = async () => {
    if (!currentVariant) return;
    if (adding) return;
    setAdding(true)
    try {
      const vid = getVariantId(currentVariant);
      if (!vid) {
        // eslint-disable-next-line no-console
        console.warn('addToCart: currentVariant has no recognized id, proceeding without variant_id', { currentVariant });
      }
      const payload = vid ? {
        product_id: product.product_id,
        variant_id: vid,
        qty: 1,
        price_at_add: currentVariant.price ?? currentVariant.final_price ?? product.base_price,
        product: { product_id: product.product_id, name: product.name, slug: product.slug, images: product.images ? product.images.slice(0,3) : undefined },
        variant: { ...(currentVariant || {}), variant_id: vid }
      } : { product_id: product.product_id, qty: 1, price_at_add: product.base_price, product: { product_id: product.product_id, name: product.name, slug: product.slug }, variant: undefined }
      // optimistic add: update UI immediately and navigate; background task will refresh authoritative cart
      addItemOptimistic(payload).catch(e => console.error('Add to cart failed (background)', e))
      navigate('/cart')
    } catch (e) {
      console.error('Add to cart failed', e)
    } finally {
      setAdding(false)
    }
  }

  // Helpers to find matching cart item for current variant/product
  const findMatchingCartItem = () => {
    try {
      if (!cart || !Array.isArray(cart.items)) return null
      const vid = getVariantId(currentVariant)
      // prefer exact variant match
      if (vid) {
        const byVariant = cart.items.find(i => {
          const iv = i.variant_id ?? (i.variant && (i.variant.variant_id ?? i.variant.id))
          return iv !== undefined && String(iv) === String(vid)
        })
        if (byVariant) return byVariant
        // if product has variants, we do NOT fallback to product-level matching — we want per-variant quantities
        if (Array.isArray(productVariants) && productVariants.length) return null
      }
      // fallback to product-level match only if this product has no variants
      const pid = product.product_id ?? product.id
      const byProduct = cart.items.find(i => String(i.product_id) === String(pid))
      return byProduct || null
    } catch (e) { return null }
  }

  const [updatingQty, setUpdatingQty] = useState(false)
  const [matchedItem, setMatchedItem] = useState(null)

  const changeQty = async (delta) => {
    if (!currentVariant) return
    const match = matchedItem || findMatchingCartItem()
    const storedToken = (() => { try { return localStorage.getItem('token') } catch(e){ return null } })()
    if (!match) {
      // no existing item, treat as add
      return addToCart()
    }
  const currentQty = Number(match.qty ?? match.quantity ?? 0)
  const newQty = currentQty + delta
    if (newQty < 1) {
      // remove
      setUpdatingQty(true)
      try {
      if (storedToken) {
        await api.removeCartItem(match.cart_item_id)
        await refresh()
        } else {
          // guest path: update localStorage
          try{
            const raw = localStorage.getItem('guest_cart_v1')
            const parsed = raw ? JSON.parse(raw) : { items: [] }
            parsed.items = (parsed.items || []).filter(i => i.cart_item_id !== match.cart_item_id)
            localStorage.setItem('guest_cart_v1', JSON.stringify(parsed))
            setCart(parsed)
          }catch(e){ console.error('guest remove failed', e) }
        }
      } catch (e) {
        console.error('remove item failed', e)
      } finally { setUpdatingQty(false) }
      return
    }

    // update quantity to newQty
    setUpdatingQty(true)
    try {
      if (storedToken) {
        await api.updateCartItem(match.cart_item_id, { qty: newQty })
        await refresh()
      } else {
        try{
          const raw = localStorage.getItem('guest_cart_v1')
          const parsed = raw ? JSON.parse(raw) : { items: [] }
          parsed.items = (parsed.items || []).map(i => i.cart_item_id === match.cart_item_id ? { ...i, qty: newQty } : i)
          localStorage.setItem('guest_cart_v1', JSON.stringify(parsed))
          setCart(parsed)
        }catch(e){ console.error('guest update qty failed', e) }
      }
    } catch (e) {
      console.error('update qty failed', e)
    } finally { setUpdatingQty(false) }
  }

  // keep matchedItem in sync whenever cart or currentVariant/attributes change
  useEffect(() => {
    try {
      const m = findMatchingCartItem()
      setMatchedItem(m)
    } catch (e) {
      setMatchedItem(null)
    }
  }, [cart, currentVariant, selectedAttributes])

  if (!product) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-gray-500">Loading product...</div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="max-w-6xl mx-auto p-4 bg-white rounded-lg shadow-lg">
      <div className="flex flex-col md:flex-row gap-8">
        {/* Product Images */}
        <div className="md:w-1/2">
          <div className="mb-4 bg-gray-100 rounded-lg flex items-center justify-center h-80">
            {primaryImage ? (
              <img src={primaryImage} alt={product.name} className="max-h-full max-w-full object-contain" />
            ) : (
              <div className="text-gray-400">No image</div>
            )}
          </div>
          
          <div className="flex gap-2 justify-center">
            {(product.images || []).map((image, index) => (
              <button
                key={image.image_id || index}
                onClick={() => handleImageSelect(image.image_url || image.url)}
                className={`w-16 h-16 border-2 rounded-md overflow-hidden ${
                  (primaryImage === (image.image_url || image.url)) ? 'border-blue-500' : 'border-gray-300'
                }`}
              >
                <img 
                  src={image.image_url || image.url} 
                  alt={`${product.name} view ${index + 1}`}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>
        
        {/* Product Info */}
        <div className="md:w-1/2">
          <div className="mb-2 text-sm text-gray-500 uppercase tracking-wide">{product.brand}</div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3">{product.name}</h1>
          
          {/* Price Section */}
          <div className="mb-6">
            <div className="flex items-center gap-3">
              <span className="text-2xl md:text-3xl font-bold text-gray-900">₹{Number(priceInfo.current || 0).toLocaleString('en-IN')}</span>
              
              {priceInfo.hasDiscount && (
                <>
                  <span className="text-lg text-gray-500 line-through">₹{Number(priceInfo.original || 0).toLocaleString('en-IN')}</span>
                  <span className="bg-red-100 text-red-700 px-2 py-1 rounded-md text-sm font-medium">{priceInfo.discount}</span>
                </>
              )}
            </div>
            <div className="text-sm text-gray-500 mt-1">Inclusive of all taxes</div>
          </div>
          
          {/* Variant Selection */}
          <div className="space-y-6 mb-6">
            {(attributeDefs || []).map(attribute => (
              <div key={attribute.attribute_id ?? attribute.name}>
                <div className="text-sm font-medium text-gray-700 mb-2">{attribute.display_name || attribute.name}:</div>
                <div className="flex flex-wrap gap-2">
                  {(() => {
                    const rawValues = attribute.values || [];
                    const vals = Array.isArray(rawValues) ? rawValues : (rawValues ? Object.values(rawValues) : []);
                    return vals.map((value, vi) => {
                      const rawOpt = (value && typeof value === 'object') ? (value.value ?? value.display_value ?? value.value_id ?? JSON.stringify(value)) : value;
                      const optionValue = String(rawOpt);
                      const optionLabel = (value && typeof value === 'object') ? (value.display_value ?? value.value ?? optionValue) : String(value);
                      const attrName = attribute.name ?? attribute.attribute_id;
                      const isAvailable = isOptionAvailable(attrName, optionValue);
                      const isSelected = normalizeVal(selectedAttributes[attrName]) === normalizeVal(optionValue);

                      return (
                        <button
                          key={`attr-${attribute.attribute_id ?? attribute.name}-${vi}-${optionValue}`}
                          onClick={() => isAvailable && handleAttributeSelect(attrName, optionValue)}
                          disabled={!isAvailable}
                          className={`
                            px-4 py-2 border rounded-md text-sm font-medium transition-all
                            ${isSelected ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-300 text-gray-700 hover:border-gray-400'}
                            ${!isAvailable ? 'opacity-50 cursor-not-allowed relative overflow-hidden' : 'cursor-pointer'}
                          `}
                        >
                          {optionLabel}
                          {!isAvailable && (
                            <div className="absolute inset-0 flex items-center justify-center">
                              <div className="w-full h-px bg-gray-400 transform rotate-45"></div>
                            </div>
                          )}
                        </button>
                      );
                    });
                  })()}
                </div>
              </div>
            ))}
          </div>
          
          {/* Stock Information */}
          <div className="mb-6">
            {currentVariant ? (
              getVariantStock(currentVariant) > 0 ? (
                <div className="flex items-center text-green-600">
                  <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  <span>In Stock ({getVariantStock(currentVariant)} units available)</span>
                </div>
              ) : (
                <div className="flex items-center text-red-600">
                  <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  <span>Out of Stock</span>
                </div>
              )
            ) : (
              <div className="text-yellow-600">Select options to check availability</div>
            )}
          </div>
          
          {/* Action Buttons - responsive 50/50 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
            {/* If selected variant already exists in cart, show +/- controls */}
            {(() => {
              const match = matchedItem || findMatchingCartItem()
              const disabled = !currentVariant || getVariantStock(currentVariant) === 0 || updatingQty
              // consider a variant available if stock > 0 OR if there is a matched cart item (guest) with qty > 0
              const isAvailable = (!!currentVariant && getVariantStock(currentVariant) > 0) || ((matchedItem && (Number(matchedItem.qty ?? matchedItem.quantity ?? 0) > 0)))
              if (match) {
                if (!isAvailable) {
                  return (
                    <div className="w-full py-3 px-4 rounded-md font-semibold text-center bg-gray-100 text-gray-600">Out of stock</div>
                  )
                }
                return (
                  <div className="w-full py-2 rounded-lg bg-orange-600 text-white hover:bg-orange-700 flex items-center justify-center gap-4">
                    <button
                      onClick={() => changeQty(-1)}
                      disabled={updatingQty || !isAvailable}
                      className={`px-3 py-1 rounded bg-white bg-opacity-10 hover:bg-opacity-20 ${updatingQty || !isAvailable ? 'opacity-60 cursor-not-allowed' : ''}`}
                    >
                      -
                    </button>
                    <div className="px-3 py-1">{String(match.qty ?? match.quantity ?? 0)}</div>
                    <button
                      onClick={() => changeQty(1)}
                      disabled={updatingQty || !isAvailable || (getVariantStock(currentVariant) <= (match.qty || match.quantity || 0))}
                      className={`px-3 py-1 rounded bg-white bg-opacity-10 hover:bg-opacity-20 ${updatingQty || !isAvailable ? 'opacity-60 cursor-not-allowed' : ''}`}
                    >
                      +
                    </button>
                  </div>
                )
              }
              // default: show Add to Cart (use same color as Buy Now)
              return (
                <button 
                  onClick={addToCart}
                  disabled={!currentVariant || getVariantStock(currentVariant) === 0 || adding}
                  className={`w-full py-3 px-4 rounded-md font-semibold flex items-center justify-center gap-2 transition-all ${ (currentVariant && getVariantStock(currentVariant) > 0 && !adding) ? 'bg-orange-600 text-white hover:bg-orange-700' : 'bg-gray-200 text-gray-500 cursor-not-allowed' }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                  Add to Cart
                </button>
              )
            })()}

            <button 
              onClick={buyNow}
              disabled={!currentVariant || getVariantStock(currentVariant) === 0 || buying}
              className={`w-full py-3 px-4 rounded-md font-semibold flex items-center justify-center gap-2 transition-all ${ (currentVariant && getVariantStock(currentVariant) > 0 && !buying) ? 'bg-orange-600 text-white hover:bg-orange-700' : 'bg-gray-200 text-gray-500 cursor-not-allowed' }`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3-.895 3-2-1.343-2-3-2zM12 14c-4.418 0-8 1.79-8 4v1h16v-1c0-2.21-3.582-4-8-4z" />
              </svg>
              Buy Now
            </button>
          </div>

          {/* combination unavailable message */}
          {(!currentVariant) && (
            <div className="text-sm text-red-600 mb-4">Selected combination is unavailable. Please choose different options.</div>
          )}
          
          {/* Full product description / details (moved to the bottom)
              Render order preference:
               1) product.long_description_html (assumed sanitized HTML)
               2) product.long_description (plain text)
               3) product.description (fallback short text)
          */}
          <div className="border-t pt-4">
            <h3 className="font-medium text-gray-900 mb-3">Description</h3>
            {product.long_description_html ? (
              // Use pre-sanitized HTML when available. Ensure backend sanitizes user input.
              <div className="prose max-w-none text-gray-700" dangerouslySetInnerHTML={{ __html: product.long_description_html }} />
            ) : (
              <div className="text-gray-700 text-sm">
                {product.long_description ?? product.description ?? ''}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
    </ErrorBoundary>
  );
};

export default SingleProductCard;
