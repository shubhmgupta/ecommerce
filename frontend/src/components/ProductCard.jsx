import React, { useState, useEffect, useRef } from 'react';
import { Heart, ShoppingCart, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext'
// ...existing code...
import { useNavigate } from 'react-router-dom'

// Custom hook for intersection observer
const useIntersectionObserver = (options = {}) => {
  const [isIntersecting, setIsIntersecting] = useState(false);
  const [hasIntersected, setHasIntersected] = useState(false);
  const ref = useRef();

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      setIsIntersecting(entry.isIntersecting);
      if (entry.isIntersecting && !hasIntersected) {
        setHasIntersected(true);
      }
    }, {
      threshold: 0.1,
      rootMargin: '50px',
      ...options,
    });

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => observer.disconnect();
  }, [hasIntersected, options]);

  return [ref, isIntersecting, hasIntersected];
};

const ProductCard = ({ product }) => { 
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  
  // Use intersection observer for lazy loading
  const [cardRef, isIntersecting, hasIntersected] = useIntersectionObserver();

  const baseUrl = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || 'http://localhost:8000';

  const productImages = product.images && product.images.length > 0 
    ? (() => {
        // pick primary image first and include others; ensure URLs are absolute when needed
        const imgs = Array.isArray(product.images) ? product.images.slice() : [];
        // sort so primary image comes first
        imgs.sort((a,b) => (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0));
        return imgs.map(img => {
          const url = img.image_url || img.url || '';
          if (!url) return '';
          // if url is already absolute, return as-is; otherwise prefix baseUrl
          if (/^https?:\/\//i.test(url)) return url;
          // allow urls that already start with '/' to be combined with baseUrl
          if (url.startsWith('/')) return `${baseUrl}${url}`;
          return `${baseUrl}/${url}`;
        }).filter(u => !!u);
      })()
    : [
        `${baseUrl}/uploads/products/placeholder_1.jpg`,
        `${baseUrl}/uploads/products/placeholder_2.jpg`
      ];

  // if images change, ensure currentImageIndex stays in range
  React.useEffect(() => {
    if (currentImageIndex >= productImages.length) setCurrentImageIndex(0)
  }, [productImages.length])

  const formatPrice = (price) => {
    const n = Number(price);
    if (!Number.isFinite(n)) return '0.00';
    return n.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  };

  // Determine pricing info: original price, final price after discount, and discount text
  const getPriceInfo = (p) => {
    if (!p) return { original: 0, final: 0, discountText: '' }

    // determine a sensible original price
    let original = 0
    if (p.original_price !== undefined && p.original_price !== null && p.original_price !== '') original = Number(p.original_price)
    else if (p.base_price !== undefined && p.base_price !== null && p.base_price !== '') original = Number(p.base_price)
    else if (p.price !== undefined && p.price !== null && p.price !== '') original = Number(p.price)
    else if (p.final_price !== undefined && p.final_price !== null && p.final_price !== '') original = Number(p.final_price)
    else if (p.variants && p.variants.length > 0) {
      // choose max variant price as representative original
      const prices = p.variants.map(v => Number(v.price || 0)).filter(n => Number.isFinite(n))
      if (prices.length) original = Math.max(...prices)
    }

    // detect discount metadata (product-level preferred, fallback to first variant)
    let dtype = p.discount_type ?? null
    let dval = p.discount_value ?? null
    if ((!dtype || dval === undefined || dval === null || dval === '') && p.variants && p.variants.length > 0) {
      const v = p.variants[0]
      if (v) {
        dtype = dtype || v.discount_type
        dval = (dval === undefined || dval === null || dval === '') ? (v.discount_value ?? null) : dval
      }
    }

    let final = original
    let discountText = ''
    if (dtype && dval !== undefined && dval !== null && dval !== '') {
      const dv = Number(dval)
      if (!Number.isFinite(dv)) {
        // ignore invalid discount value
      } else {
        if (dtype === 'percent' || dtype === 'percentage') {
          final = Math.max(0, original * (1 - dv / 100))
          discountText = `${dv}% OFF`
        } else {
          final = Math.max(0, original - dv)
          discountText = `₹${formatPrice(dv)} OFF`
        }
      }
    }

    // if no discount, but final_price field exists and differs, respect it
    if ((!dtype || discountText === '') && p.final_price !== undefined && p.final_price !== null && p.final_price !== '') {
      const fp = Number(p.final_price)
      if (Number.isFinite(fp)) final = fp
    }

    return { original: Number(original || 0), final: Number(final || 0), discountText }
  }

  const priceInfo = getPriceInfo(product)
  // choose a representative variant for display: prefer in-stock variants, then lowest price
  const selectedVariant = (() => {
    if (!product || !product.variants || !product.variants.length) return null
    const getStock = (v) => {
      return Number(v.stock ?? v.qty ?? v.quantity ?? v.inventory ?? v.inventory_qty ?? 0) || 0
    }
    const getPrice = (v) => {
      return Number(v.final_price ?? v.price ?? v.base_price ?? 0) || 0
    }
    const inStock = product.variants.filter(v => getStock(v) > 0)
    const candidates = inStock.length ? inStock : product.variants
    // choose candidate with lowest price
    return candidates.reduce((a,b) => getPrice(a) <= getPrice(b) ? a : b)
  })()

  const variantPriceInfo = selectedVariant ? getPriceInfo(selectedVariant) : null
  const displayPriceVal = variantPriceInfo ? variantPriceInfo.final : priceInfo.final

  // Determine an original price to show as crossed-out when a discount exists.
  const getOriginalPriceValue = (p) => {
    if (!p) return 0
    if (p.original_price !== undefined && p.original_price !== null && p.original_price !== '') return p.original_price
    // if final_price is present and base_price > final_price, treat base_price as original
    if (p.final_price !== undefined && p.base_price !== undefined && Number(p.base_price) > Number(p.final_price)) return p.base_price
    // fallback: if variants exist, show max variant price as original
    if (p.variants && p.variants.length > 0) {
      const prices = p.variants.map(v => Number(v.price || 0)).filter(n => Number.isFinite(n))
      if (prices.length) return Math.max(...prices)
    }
    return 0
  }

  // Prefer the priceInfo original computed for the selected variant (if present), otherwise fallback to product-level
  const originalPriceVal = (variantPriceInfo && Number(variantPriceInfo.original)) ? Number(variantPriceInfo.original) : Number(priceInfo.original)

  const rating = 4.0;
  const reviewCount = 25;

  const getDiscountText = (p) => {
    if (!p) return '';
    const hasDiscount = (p.has_discount === true) || (!!p.variants && p.variants[0] && !!p.variants[0].discount_type);
    if (!hasDiscount) return '';
    const dtype = p.discount_type ?? (p.variants && p.variants[0] ? p.variants[0].discount_type : null);
    const dvalRaw = (p.discount_value !== undefined && p.discount_value !== null && p.discount_value !== '')
      ? p.discount_value
      : (p.variants && p.variants[0] ? p.variants[0].discount_value : null);
    if (!dtype) return '';
    const val = Number(dvalRaw);
    if (!Number.isFinite(val) || val === 0) return '';
    return dtype === 'percentage' ? `${val}% OFF` : `₹${formatPrice(val)} OFF`;
  };

  const discountText = (variantPriceInfo && variantPriceInfo.discountText) || priceInfo.discountText || '';

  // compute availability based on selectedVariant (preferred) or product
  const avail = selectedVariant ? Number(selectedVariant.stock ?? selectedVariant.qty ?? selectedVariant.quantity ?? selectedVariant.inventory ?? selectedVariant.inventory_qty ?? 0) : Number(product.stock ?? 0)

  const handlePrevImage = (e) => {
    e.stopPropagation();
    setCurrentImageIndex(prev => 
      prev === 0 ? productImages.length - 1 : prev - 1
    );
  };

  const handleNextImage = (e) => {
    e.stopPropagation();
    setCurrentImageIndex(prev => 
      prev === productImages.length - 1 ? 0 : prev + 1
    );
  };

  const { cart, refresh, addItemOptimistic, removeItemOptimistic } = useCart()

  const navigate = useNavigate()

  const productLink = product.slug ? `/products/${product.slug}` : `/products/${product.product_id}`

  return (
    <div 
      ref={cardRef} 
      className="bg-white rounded-xl shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-200 hover:border-orange-200 group flex flex-col h-full transform hover:-translate-y-1"
    >
      <div className="relative overflow-hidden aspect-square">
        {/* Skeleton background for loading state */}
        {!imageLoaded && (
          <div className="w-full h-full bg-gray-200 animate-pulse flex items-center justify-center">
            <div className="text-gray-400">
              <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
              </svg>
            </div>
          </div>
        )}
        
        {hasIntersected && (
          <img 
            src={productImages[currentImageIndex]} 
            alt={product.name}
            className={`w-full h-full object-cover transition-all duration-500 group-hover:scale-105 ${
              imageLoaded ? 'opacity-100' : 'opacity-0'
            }`}
            loading="lazy"
            onLoad={() => setImageLoaded(true)}
            onError={() => {
              setImageError(true);
              setImageLoaded(true);
            }}
          />
        )}
        
        {/* Error state */}
        {imageError && (
          <div className="absolute inset-0 bg-gray-100 flex items-center justify-center">
            <div className="text-gray-400 text-center">
              <svg className="w-8 h-8 mx-auto mb-2" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <span className="text-xs">Image unavailable</span>
            </div>
          </div>
        )}
        {/* Discount Badge */}
        {discountText && (
          <div className="absolute top-3 left-3 bg-gradient-to-r from-green-500 to-green-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow-lg backdrop-blur-sm z-10">
            {discountText}
          </div>
        )}
        {(selectedVariant ? (Number(selectedVariant.stock ?? selectedVariant.qty ?? selectedVariant.quantity ?? selectedVariant.inventory ?? selectedVariant.inventory_qty ?? 0) <= 0) : (product.stock <= 0)) && (
          <div className="absolute inset-0 bg-black bg-opacity-60 flex items-center justify-center text-2xl font-bold text-white">Out of stock</div>
        )}
        {/* Wishlist Button */}
        <div className="absolute top-2 right-2 sm:top-3 sm:right-3 flex gap-2 items-center z-10">
          <button 
            className={`p-2 sm:p-2.5 rounded-full backdrop-blur-sm shadow-lg transition-all duration-200 hover:scale-110 ${
              isWishlisted 
                ? 'bg-red-500 text-white shadow-red-200' 
                : 'bg-white bg-opacity-90 text-gray-600 hover:bg-red-50 hover:text-red-500'
            }`}
            onClick={(e) => {
              e.stopPropagation();
              setIsWishlisted(!isWishlisted);
            }}
          >
            <Heart 
              size={16} 
              className={`sm:w-[18px] sm:h-[18px] transition-all duration-200 ${isWishlisted ? 'fill-current' : ''}`}
            />
          </button>
        </div>

        {/* Image Navigation - Always visible on mobile, hover on desktop */}
        {productImages.length > 1 && (
          <>
            <button 
              className="absolute left-1 sm:left-2 top-1/2 transform -translate-y-1/2 bg-white p-1 sm:p-1.5 rounded-full shadow-md opacity-100 sm:opacity-0 group-hover:opacity-100 transition-all duration-300 hover:bg-gray-100 z-10"
              onClick={handlePrevImage}
            >
              <ChevronLeft size={14} className="sm:w-4 sm:h-4" />
            </button>
            <button 
              className="absolute right-1 sm:right-2 top-1/2 transform -translate-y-1/2 bg-white p-1 sm:p-1.5 rounded-full shadow-md opacity-100 sm:opacity-0 group-hover:opacity-100 transition-all duration-300 hover:bg-gray-100 z-10"
              onClick={handleNextImage}
            >
              <ChevronRight size={14} className="sm:w-4 sm:h-4" />
            </button>
          </>
        )}

        {/* Image Indicators */}
        {productImages.length > 1 && (
          <div className="absolute bottom-2 sm:bottom-3 left-0 right-0 flex justify-center gap-1 sm:gap-1.5">
            {productImages.map((_, index) => (
              <div 
                key={index}
                className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full transition-all ${
                  index === currentImageIndex ? 'bg-white' : 'bg-white bg-opacity-50'
                }`}
              />
            ))}
          </div>
        )}
      </div>
      
      {/* Card Content */}
      <div className="p-3 sm:p-4 lg:p-5 flex flex-col h-full">
        {/* Product Title */}
        <Link to={productLink} className="block mb-2 sm:mb-3">
          <h3 className="font-semibold text-gray-900 text-sm sm:text-base lg:text-lg line-clamp-2 hover:text-orange-600 transition-colors duration-200 leading-tight">
            {product.name}
          </h3>
        </Link>
        
        {/* Rating */}
        <div className="flex items-center mb-2 sm:mb-3">
          <div className="flex items-center">
            {[...Array(5)].map((_, i) => (
              <Star 
                key={i}
                size={12}
                className={`sm:w-4 sm:h-4 ${
                  i < Math.floor(rating) 
                    ? 'text-yellow-400 fill-current' 
                    : 'text-gray-300'
                }`}
              />
            ))}
          </div>
          <span className="text-xs sm:text-sm text-gray-500 ml-1 sm:ml-2 truncate">
            ({rating.toFixed(1)}) • {reviewCount} reviews
          </span>
        </div>
        
        {/* Price and Stock Section */}
        <div className="flex flex-col gap-2 mb-3 sm:mb-4">
          {/* Price Row */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-base sm:text-lg lg:text-xl font-bold ${avail > 0 ? 'text-gray-900' : 'text-gray-500'}`}>
              ₹{formatPrice(displayPriceVal)}
            </span>
            {originalPriceVal && Number(originalPriceVal) > Number(displayPriceVal) && (
              <span className="text-xs sm:text-sm text-gray-500 line-through">
                ₹{formatPrice(originalPriceVal)}
              </span>
            )}
            {priceInfo.discountText && (
              <span className="text-xs bg-green-100 text-green-600 px-2 py-1 rounded-full font-medium">
                {priceInfo.discountText}
              </span>
            )}
          </div>
          
          {/* Stock Status */}
          <div className="flex items-center justify-between sm:justify-start">
            {avail > 0 ? (
              <span className="bg-emerald-100 text-emerald-700 text-xs px-2 py-1 rounded-full font-medium">
                In Stock ({avail})
              </span>
            ) : (
              <span className="bg-red-100 text-red-700 text-xs px-2 py-1 rounded-full font-medium">
                Out of Stock
              </span>
            )}
          </div>
        </div>
        
        {/* Action Buttons */}
        <div className="flex flex-col gap-2 sm:gap-3 mt-auto">
          {/* Add to Cart / Quantity Control */}
          <QuantityControl 
            product={product} 
            cart={cart} 
            refresh={refresh} 
            selectedVariant={selectedVariant} 
            availableStock={avail} 
          />
          
          {/* Buy Now Button */}
          <button
            onClick={async () => {
              const avail = selectedVariant 
                ? Number(selectedVariant.stock ?? selectedVariant.qty ?? selectedVariant.quantity ?? selectedVariant.inventory ?? selectedVariant.inventory_qty ?? 0) 
                : Number(product.stock ?? 0)
              if (avail <= 0) return
              
              try {
                const payload = selectedVariant && selectedVariant.variant_id 
                  ? { 
                      product_id: product.product_id, 
                      variant_id: selectedVariant.variant_id, 
                      qty: 1, 
                      price_at_add: selectedVariant.price ?? selectedVariant.final_price ?? product.base_price 
                    } 
                  : { 
                      product_id: product.product_id, 
                      qty: 1, 
                      price_at_add: selectedVariant ? (selectedVariant.price ?? selectedVariant.final_price ?? product.base_price) : product.base_price 
                    }
                
                try {
                  await addItemOptimistic(payload)
                } catch (e) {
                  console.error('Buy now add failed', e)
                }
                navigate('/cart')
              } catch (e) {
                console.error('Buy now failed', e)
              }
            }}
            disabled={avail <= 0}
            className={`w-full py-2 sm:py-2.5 lg:py-3 rounded-lg transition-all duration-200 flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold ${
              avail > 0
                ? 'bg-gradient-to-r from-orange-600 to-orange-700 text-white hover:from-orange-700 hover:to-orange-800 shadow-md hover:shadow-lg transform hover:-translate-y-0.5'
                : 'bg-gray-200 text-gray-500 cursor-not-allowed'
            }`}
          >
            <ShoppingCart size={14} className="sm:w-4 sm:h-4" />
            <span className="hidden xs:inline sm:inline">Buy Now</span>
            <span className="xs:hidden sm:hidden">Buy</span>
          </button>
        </div>
      
      </div>
    </div>
  );
};

export default React.memo(ProductCard);

const QuantityControl = React.memo(function QuantityControl({ product, cart, refresh, selectedVariant, availableStock, compact }){
  const [loading, setLoading] = useState(false)
  const qtyInCart = (cart && cart.items) ? (cart.items.reduce((s,it)=> s + ((it.product_id === product.product_id && (selectedVariant ? (it.variant_id === selectedVariant.variant_id) : true)) ? (it.qty||it.quantity||0) : 0), 0)) : 0

  const { addItemOptimistic, removeItemOptimistic } = useCart()

  const addOne = async () => {
    setLoading(true)
    try{
      const payload = selectedVariant && selectedVariant.variant_id ? {
        product_id: product.product_id,
        variant_id: selectedVariant.variant_id,
        qty: 1,
        price_at_add: selectedVariant.price ?? selectedVariant.final_price ?? product.base_price,
        product: { product_id: product.product_id, name: product.name, images: product.images ? product.images.slice(0,3) : undefined },
        variant: { ...(selectedVariant || {}), variant_id: selectedVariant.variant_id }
      } : { product_id: product.product_id, qty: 1, price_at_add: product.base_price, product: { product_id: product.product_id, name: product.name } }
      try{
        await addItemOptimistic(payload)
      }catch(e){ console.error(e) }
    }catch(e){ console.error(e) }
    setLoading(false)
  }

  const removeOne = async () => {
    setLoading(true)
    try{
      // find a cart item for this product (and variant if provided) and remove it
      const it = (cart && cart.items) ? cart.items.find(i => i.product_id === product.product_id && (selectedVariant ? (i.variant_id === selectedVariant.variant_id) : true)) : null
      if (it) {
        try{
          await removeItemOptimistic(it.cart_item_id)
        }catch(e){ console.error(e) }
      }
    }catch(e){ console.error(e) }
    setLoading(false)
  }

  if (qtyInCart > 0) {
    if (compact) {
      return (
        <div className="flex items-center gap-2">
          <button 
            onClick={removeOne} 
            disabled={loading} 
            className="w-8 h-8 rounded-lg bg-white bg-opacity-10 text-white flex items-center justify-center hover:bg-opacity-20 transition-all"
          >
            -
          </button>
          <div className="px-3 py-1 text-sm font-medium text-gray-900 bg-white bg-opacity-90 rounded-lg min-w-[2rem] text-center">
            {qtyInCart}
          </div>
          <button 
            onClick={addOne} 
            disabled={loading} 
            className="w-8 h-8 rounded-lg bg-white bg-opacity-10 text-white flex items-center justify-center hover:bg-opacity-20 transition-all"
          >
            +
          </button>
        </div>
      )
    }
    
    return (
      <div className="w-full py-2 sm:py-2.5 lg:py-3 rounded-lg bg-gradient-to-r from-orange-600 to-orange-700 text-white hover:from-orange-700 hover:to-orange-800 flex items-center justify-center gap-2 sm:gap-4 transition-all duration-200 shadow-md">
        <button 
          onClick={removeOne} 
          disabled={loading} 
          className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white bg-opacity-20 hover:bg-opacity-30 flex items-center justify-center text-white font-bold transition-all duration-200 text-sm sm:text-base"
        >
          -
        </button>
        <div className="px-2 sm:px-3 py-1 text-xs sm:text-sm font-semibold min-w-[1.5rem] sm:min-w-[2rem] text-center">
          {qtyInCart}
        </div>
        <button 
          onClick={addOne} 
          disabled={loading} 
          className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white bg-opacity-20 hover:bg-opacity-30 flex items-center justify-center text-white font-bold transition-all duration-200 text-sm sm:text-base"
        >
          +
        </button>
      </div>
    )
  }

  if (compact) {
    return (
      <button 
        onClick={addOne} 
        disabled={loading || availableStock <= 0} 
        className="px-4 py-2 rounded-lg bg-gradient-to-r from-orange-600 to-orange-700 text-white text-sm hover:from-orange-700 hover:to-orange-800 transition-all duration-200 disabled:bg-gray-300 disabled:cursor-not-allowed"
      >
        {loading ? 'Adding...' : 'Add'}
      </button>
    )
  }

  return (
    <button 
      onClick={addOne} 
      disabled={loading || availableStock <= 0} 
      className={`w-full py-2 sm:py-2.5 lg:py-3 rounded-lg transition-all duration-200 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1 sm:gap-2 ${
        availableStock > 0 
          ? 'bg-white text-orange-600 border-2 border-orange-600 hover:bg-orange-600 hover:text-white shadow-sm hover:shadow-md transform hover:-translate-y-0.5' 
          : 'bg-gray-200 text-gray-500 cursor-not-allowed border-2 border-gray-200'
      }`}
    >
      <ShoppingCart size={14} className="sm:w-4 sm:h-4" />
      <span className="hidden xs:inline sm:inline">{loading ? 'Adding...' : 'Add to Cart'}</span>
      <span className="xs:hidden sm:hidden">{loading ? 'Adding...' : 'Add'}</span>
    </button>
  )
});
