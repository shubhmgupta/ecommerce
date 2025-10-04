<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProductController extends Controller
{
    public function index(Request $request)
    {
        $q = Product::with(['variants.attributes.attribute','images']);

        // category filter
        if ($request->filled('category_id')) {
            $q->where('category_id', $request->query('category_id'));
        }
        
        // category filter by slug
        if ($request->filled('category_slug')) {
            $q->whereHas('category', function($categoryQuery) use ($request) {
                $categoryQuery->where('slug', $request->query('category_slug'));
            });
        }

        // search by name or description
        if ($request->filled('search')) {
            $term = $request->query('search');
            $q->where(function($builder) use ($term) {
                $builder->where('name', 'like', "%{$term}%")->orWhere('description','like',"%{$term}%");
            });
        }

        // price range (applies to variant price OR base_price)
        $hasPriceFilter = $request->filled('min_price') || $request->filled('max_price');
        if ($hasPriceFilter) {
            $min = $request->query('min_price');
            $max = $request->query('max_price');
            $q->where(function($builder) use ($min, $max) {
                if ($min) $builder->where('base_price', '>=', $min);
                if ($max) $builder->where('base_price', '<=', $max);
                // or any variant in range
                $builder->orWhereHas('variants', function($vb) use ($min,$max){
                    if ($min) $vb->where('price','>=',$min);
                    if ($max) $vb->where('price','<=',$max);
                });
            });
        }

        // stock filter
        if ($request->filled('stock')) {
            $stockFilter = $request->query('stock');
            if ($stockFilter === 'in_stock') {
                // Products with variants that have stock > 0
                $q->whereHas('variants', function($vb) {
                    $vb->where('stock', '>', 0);
                });
            } elseif ($stockFilter === 'out_of_stock') {
                // Products with NO variants that have stock > 0 (all variants out of stock)
                $q->whereDoesntHave('variants', function($vb) {
                    $vb->where('stock', '>', 0);
                });
            }
        }

        // attribute filters - use query param attr_{id}=value or attributes as JSON key-values
        $attributeFilters = [];
        foreach ($request->query() as $key => $val) {
            if (strpos($key,'attr_') === 0) {
                $attrId = intval(substr($key,5));
                if ($attrId) $attributeFilters[$attrId] = $val;
            }
        }
        if (!empty($attributeFilters)) {
            foreach ($attributeFilters as $attrId => $val) {
                $q->whereHas('variants', function($vb) use ($attrId,$val){
                    $vb->whereHas('attributes', function($av) use ($attrId,$val){
                        $av->where('attribute_id',$attrId)->where('value',$val);
                    });
                });
            }
        }

        // discount filter
        if ($request->filled('discount')) {
            $discountFilter = $request->query('discount');
            if ($discountFilter === 'with_discount') {
                // Products with variants that have discounts
                $q->whereHas('variants', function($vb) {
                    $vb->whereNotNull('discount_type')
                      ->whereNotNull('discount_value')
                      ->where('discount_value', '>', 0);
                });
            } elseif ($discountFilter === 'without_discount') {
                // Products with NO variants that have discounts
                $q->whereDoesntHave('variants', function($vb) {
                    $vb->whereNotNull('discount_type')
                      ->whereNotNull('discount_value')
                      ->where('discount_value', '>', 0);
                });
            }
        }

        // sort
        $sort = $request->query('sort');
        if ($sort === 'price_asc') {
            $q->orderBy('base_price','asc');
        } elseif ($sort === 'price_desc') {
            $q->orderBy('base_price','desc');
        } else {
            $q->orderBy('created_at','desc');
        }

        $perPage = intval($request->query('per_page', 15));
        $products = $q->paginate(max(1, min(100, $perPage)));
        
        // Apply variant-level filtering for all applicable filters
        $this->applyVariantFiltering($products, $request, $hasPriceFilter, $attributeFilters);
        
        return response()->json($products);
    }
    
    private function applyVariantFiltering($products, $request, $hasPriceFilter, $attributeFilters)
    {
        foreach ($products->items() as $product) {
            if ($product->variants && count($product->variants) > 0) {
                $filteredVariants = $product->variants;
                $variantsFiltered = false;
                
                // Apply price range filter to variants
                if ($hasPriceFilter) {
                    $min = $request->query('min_price');
                    $max = $request->query('max_price');
                    
                    $filteredVariants = $filteredVariants->filter(function($variant) use ($min, $max) {
                        $variantPrice = $variant->price;
                        
                        if ($min && $variantPrice < $min) return false;
                        if ($max && $variantPrice > $max) return false;
                        
                        return true;
                    });
                    $variantsFiltered = true;
                }
                
                // Apply stock filter to variants
                if ($request->filled('stock')) {
                    $stockFilter = $request->query('stock');
                    
                    $filteredVariants = $filteredVariants->filter(function($variant) use ($stockFilter) {
                        if ($stockFilter === 'in_stock') {
                            return $variant->stock > 0;
                        } elseif ($stockFilter === 'out_of_stock') {
                            return $variant->stock <= 0;
                        }
                        return true;
                    });
                    $variantsFiltered = true;
                }
                
                // Apply attribute filters to variants
                if (!empty($attributeFilters)) {
                    $filteredVariants = $filteredVariants->filter(function($variant) use ($attributeFilters) {
                        foreach ($attributeFilters as $attrId => $expectedValue) {
                            $hasMatchingAttribute = false;
                            
                            if ($variant->attributes && count($variant->attributes) > 0) {
                                foreach ($variant->attributes as $attribute) {
                                    if ($attribute->attribute_id == $attrId && $attribute->value == $expectedValue) {
                                        $hasMatchingAttribute = true;
                                        break;
                                    }
                                }
                            }
                            
                            if (!$hasMatchingAttribute) {
                                return false;
                            }
                        }
                        return true;
                    });
                    $variantsFiltered = true;
                }
                
                // Apply discount filter to variants
                if ($request->filled('discount')) {
                    $discountFilter = $request->query('discount');
                    
                    $filteredVariants = $filteredVariants->filter(function($variant) use ($discountFilter) {
                        $hasDiscount = !empty($variant->discount_type) && 
                                     !empty($variant->discount_value) && 
                                     $variant->discount_value > 0;
                        
                        if ($discountFilter === 'with_discount') {
                            return $hasDiscount;
                        } elseif ($discountFilter === 'without_discount') {
                            return !$hasDiscount;
                        }
                        return true;
                    });
                    $variantsFiltered = true;
                }
                
                // Update the variants relationship if any filtering was applied
                if ($variantsFiltered) {
                    $product->setRelation('variants', $filteredVariants->values());
                    $product->variants_filtered = true;
                    $product->total_variants = $product->variants->count();
                    $product->filtered_variants_count = $filteredVariants->count();
                }
            }
        }
        
        return response()->json($products);
    }

    public function show($id)
    {
        // Allow lookup by numeric id (product_id) or by slug
        $q = Product::with(['variants.attributes.attribute','images','attributes.values']);
        if (is_numeric($id)) {
            $q->where('product_id', $id);
        } else {
            $q->where('slug', $id);
        }

        $product = $q->firstOrFail();

        // prepare frontend-friendly product_attributes
        $product->product_attributes = $product->attributes->map(function($a){
            return [
                'attribute_id' => $a->attribute_id,
                'name' => $a->name,
                'display_name' => $a->display_name,
                'values' => $a->values->pluck('value')->toArray(),
            ];
        })->values()->toArray();

        // transform variants' attribute collections into name=>value maps
        if ($product->relationLoaded('variants')) {
            $product->variants->each(function($v){
                $map = [];
                if ($v->relationLoaded('attributes')) {
                    foreach ($v->attributes as $av) {
                        $attrName = $av->attribute->name ?? ($av->attribute_id ?? null);
                        if ($attrName) $map[$attrName] = $av->value;
                    }
                }
                $v->attributes = $map;
            });
        }

        // order images with primary first for convenience
        if ($product->relationLoaded('images') && is_iterable($product->images)) {
            $imgs = $product->images->sortByDesc(function($img){ return $img->is_primary ? 1 : 0; })->values();
            $product->images = $imgs;
        }

        return response()->json($product);
    }
}
