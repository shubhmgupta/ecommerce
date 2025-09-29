<?php

namespace App\Http\Controllers\API\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\ProductImage;
use App\Models\AttributeDefinition;
use App\Models\AttributeValue;
use App\Models\VariantAttributeValue;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class ProductAdminController extends Controller
{
    /**
     * Normalize attribute value input: if array, join with comma; otherwise cast to string.
     */
    protected function normalizeAttrValue($val)
    {
        if (is_array($val)) {
            return implode(',', array_map(function($x){ return (string)$x; }, $val));
        }
        return (string)$val;
    }
    public function index()
    {
    $pag = Product::with(['variants.attributes.attribute','images','attributes.values'])->paginate(25);
        // transform collection to include product_attributes in frontend-friendly shape
        $pag->getCollection()->transform(function($p){
            // product_attributes for AttributesEditor
            $p->product_attributes = $p->attributes->map(function($a){
                return [
                    'attribute_id' => $a->attribute_id,
                    'name' => $a->name,
                    'display_name' => $a->display_name,
                    'values' => $a->values->pluck('value')->toArray(),
                ];
            })->values()->toArray();

            // transform each variant's attributes collection into a name=>value map
            if ($p->relationLoaded('variants')) {
                $p->variants->each(function($v){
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

            return $p;
        });
        return response()->json($pag);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'category_id' => 'required|integer|exists:categories,category_id',
            'name' => 'required|string|max:150',
            'slug' => 'required|string|max:200|unique:products,slug',
            'description' => 'nullable|string',
            'brand' => 'nullable|string|max:100',
            'base_price' => 'required|numeric',
            'tax_rate' => 'nullable|numeric',
        ]);

        $product = Product::create($data);

        return response()->json($product,201);
    }

    public function show($id)
    {
        $p = Product::with(['variants.attributes.attribute','images','attributes.values'])->where('product_id',$id)->firstOrFail();
        $p->product_attributes = $p->attributes->map(function($a){
            return [
                'attribute_id' => $a->attribute_id,
                'name' => $a->name,
                'display_name' => $a->display_name,
                'values' => $a->values->pluck('value')->toArray(),
            ];
        })->values()->toArray();
        // transform variants' attribute collections into name=>value maps
        if ($p->relationLoaded('variants')) {
            $p->variants->each(function($v){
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
        return response()->json($p);
    }

    public function update(Request $request,$id)
    {
        $product = Product::findOrFail($id);
        $data = $request->validate([
            'category_id' => 'sometimes|required|integer|exists:categories,category_id',
            'name' => 'sometimes|required|string|max:150',
            'slug' => "sometimes|required|string|max:200|unique:products,slug,{$id},product_id",
            'description' => 'nullable|string',
            'brand' => 'nullable|string|max:100',
            'base_price' => 'sometimes|required|numeric',
            'tax_rate' => 'nullable|numeric',
        ]);
        $product->update($data);
        return response()->json($product);
    }

    public function destroy($id)
    {
        $product = Product::findOrFail($id);
        $product->delete();
        return response()->json(['message'=>'deleted']);
    }

    /**
     * Update a product along with attributes, variants and images in one request.
     * Payload shape same as storeFull but will upsert variants by sku where possible.
     */
    public function updateFull(Request $request, $productId)
    {
        $payload = $request->validate([
            'product' => 'required|array',
            'product.category_id' => 'required|integer|exists:categories,category_id',
            'product.name' => 'required|string|max:150',
            // ensure slug is unique among other products
            'product.slug' => "required|string|max:200|unique:products,slug,{$productId},product_id",
            'product.description' => 'nullable|string',
            'product.brand' => 'nullable|string|max:100',
            'product.base_price' => 'required|numeric',
            'product.tax_rate' => 'nullable|numeric',
            'product_attributes' => 'nullable|array',
            'variants' => 'nullable|array',
            'images' => 'nullable|array',
        ]);

        try {
            // Log incoming payload for debugging (do not log secrets)
            try { Log::debug('[ProductAdminController@updateFull] payload', ['product_id' => $productId, 'payload' => $payload, 'user_id' => auth()->id() ?? null]); } catch (\Exception $e) { /* swallow logging errors */ }

            return DB::transaction(function() use ($payload, $productId) {
            $product = Product::findOrFail($productId);
            $p = $payload['product'];
            // sanitize top-level product string fields to avoid array -> string conversion
            foreach (['name','slug','description','brand'] as $k) {
                if (isset($p[$k])) {
                    if (is_array($p[$k])) {
                        $p[$k] = implode(',', array_map(function($x){ return (string)$x; }, $p[$k]));
                    } else {
                        $p[$k] = (string)$p[$k];
                    }
                }
            }
            if (!isset($p['tax_rate'])) $p['tax_rate'] = 0;
            $product->update($p);

            // Sync product attributes: remove existing, add supplied
            if (isset($payload['product_attributes'])) {
                // clear existing
                DB::table('product_attributes')->where('product_id',$product->product_id)->delete();
                foreach ($payload['product_attributes'] as $pa) {
                    $attributeId = null;
                    if (is_array($pa) && isset($pa['attribute_id'])) {
                        $attributeId = $pa['attribute_id'];
                    } elseif (is_array($pa) && isset($pa['name'])) {
                        $name = trim($pa['name']);
                        $def = AttributeDefinition::firstOrCreate(['name' => $name], ['display_name' => ucfirst($name), 'created_at' => now(), 'updated_at' => now()]);
                        $attributeId = $def->attribute_id ?? $def->id ?? null;
                    } elseif (is_string($pa)) {
                        $name = trim($pa);
                        $def = AttributeDefinition::firstOrCreate(['name' => $name], ['display_name' => ucfirst($name), 'created_at' => now(), 'updated_at' => now()]);
                        $attributeId = $def->attribute_id ?? $def->id ?? null;
                    }
                    if ($attributeId) {
                        DB::table('product_attributes')->insertOrIgnore(['product_id' => $product->product_id, 'attribute_id' => $attributeId, 'created_at' => now()]);
                    }
                    if (is_array($pa) && isset($pa['values']) && is_array($pa['values']) && $attributeId) {
                        foreach ($pa['values'] as $val) {
                            $val = trim((string)$val);
                            if ($val === '') continue;
                            AttributeValue::firstOrCreate(['attribute_id' => $attributeId, 'value' => $val], ['display_value' => $val, 'created_at' => now(), 'updated_at' => now()]);
                        }
                    }
                }
            }

            // Upsert variants by SKU: if sku exists for this product -> update; else create new.
            $processedSkus = [];
            if (array_key_exists('variants', $payload) && !empty($payload['variants'])) {
                foreach ($payload['variants'] as $vdata) {
                    // sanitize incoming variant fields to avoid arrays
                    $sku = isset($vdata['sku']) ? trim((string)$vdata['sku']) : null;
                    if (!$sku) return response()->json(['message'=>'Variant SKU required'], 422);
                    $existing = ProductVariant::where('sku',$sku)->where('product_id',$product->product_id)->first();
                    // normalize discount type
                    $discType = $vdata['discount_type'] ?? null; if ($discType === 'percent') $discType = 'percentage'; if ($discType && !in_array($discType,['percentage','flat'])) $discType = null;
                    $discValue = $vdata['discount_value'] ?? null;
                    if (is_array($discValue)) $discValue = implode(',', array_map(function($x){ return (string)$x; }, $discValue));
                    $price = $vdata['price'] ?? null; if (is_array($price)) $price = implode(',', array_map(function($x){ return (string)$x; }, $price));
                    $stock = $vdata['stock'] ?? 0; if (is_array($stock)) { $stock = (int) (reset($stock) ?? 0); }
                    // tax_rate may be provided per-variant; normalize to scalar
                    $taxRate = $vdata['tax_rate'] ?? null;
                    if (is_array($taxRate)) $taxRate = implode(',', array_map(function($x){ return (string)$x; }, $taxRate));
                    if ($taxRate === null || $taxRate === '') $taxRate = 0;
                    $data = [ 'sku' => $sku, 'price' => $price, 'stock' => $stock, 'discount_type' => $discType, 'discount_value' => $discValue, 'tax_rate' => $taxRate ];
                    try { Log::debug('[ProductAdminController@updateFull] variant sanitized', ['sku'=>$sku,'price'=>$price,'stock'=>$stock,'discount_value'=>$discValue]); } catch (\Exception $e) {}
                    if ($existing) {
                        $existing->update($data);
                        $variant = $existing;
                    } else {
                        $variant = $product->variants()->create($data);
                    }
                    $processedSkus[] = $variant->sku;

                    // replace attribute values for the variant
                    if (!empty($vdata['attributes']) && is_array($vdata['attributes'])) {
                        // delete existing variant attribute rows
                        DB::table('variant_attribute_values')->where('variant_id',$variant->variant_id)->delete();

                        // Detect if attributes are sent as an array of attribute-objects
                        $isObjectList = false;
                        foreach ($vdata['attributes'] as $k => $el) {
                            if (is_array($el) && (isset($el['attribute_id']) || isset($el['attribute']) || isset($el['value']))) { $isObjectList = true; break; }
                        }

                        if ($isObjectList) {
                            // each element is expected to be an object like { attribute_id, value } or { attribute: { attribute_id, name }, value }
                            foreach ($vdata['attributes'] as $el) {
                                if (!is_array($el)) continue;
                                $attributeId = null;
                                $val = null;

                                if (isset($el['attribute_id'])) {
                                    $attributeId = is_numeric($el['attribute_id']) ? (int)$el['attribute_id'] : null;
                                } elseif (isset($el['attribute']) && is_array($el['attribute'])) {
                                    // nested attribute object
                                    if (isset($el['attribute']['attribute_id'])) $attributeId = is_numeric($el['attribute']['attribute_id']) ? (int)$el['attribute']['attribute_id'] : null;
                                    elseif (isset($el['attribute']['name'])) {
                                        $name = trim($el['attribute']['name']);
                                        $def = AttributeDefinition::firstOrCreate(['name' => $name], ['display_name' => ucfirst($name), 'created_at' => now(), 'updated_at' => now()]);
                                        $attributeId = $def->attribute_id ?? $def->id ?? null;
                                    }
                                } elseif (isset($el['attribute']) && is_string($el['attribute'])) {
                                    $name = trim($el['attribute']);
                                    $def = AttributeDefinition::firstOrCreate(['name' => $name], ['display_name' => ucfirst($name), 'created_at' => now(), 'updated_at' => now()]);
                                    $attributeId = $def->attribute_id ?? $def->id ?? null;
                                }

                                if (isset($el['value'])) $val = $el['value'];
                                elseif (isset($el['val'])) $val = $el['val'];

                                if ($attributeId) {
                                    $nv = $this->normalizeAttrValue($val);
                                    AttributeValue::firstOrCreate(['attribute_id'=>$attributeId,'value'=>$nv], ['display_value'=>$nv,'created_at'=>now(),'updated_at'=>now()]);
                                    VariantAttributeValue::create(['variant_id'=>$variant->variant_id,'attribute_id'=>$attributeId,'value'=>$nv]);
                                }
                            }
                        } else {
                            // original shape: attributeKey => value
                            foreach ($vdata['attributes'] as $attrKey => $val) {
                                $attributeId = null;
                                if (is_numeric($attrKey)) $attributeId = (int)$attrKey;
                                else {
                                    $name = trim($attrKey);
                                    $def = AttributeDefinition::firstOrCreate(['name' => $name], ['display_name' => ucfirst($name), 'created_at' => now(), 'updated_at' => now()]);
                                    $attributeId = $def->attribute_id ?? $def->id ?? null;
                                }
                                if ($attributeId) {
                                    $nv = $this->normalizeAttrValue($val);
                                    AttributeValue::firstOrCreate(['attribute_id'=>$attributeId,'value'=>$nv], ['display_value'=>$nv,'created_at'=>now(),'updated_at'=>now()]);
                                    VariantAttributeValue::create(['variant_id'=>$variant->variant_id,'attribute_id'=>$attributeId,'value'=>$nv]);
                                }
                            }
                        }
                    }
                }
            }

            // Remove any variants that were not included in the incoming payload (full-replace semantics)
            try {
                if (isset($processedSkus)) {
                    $toDelete = ProductVariant::where('product_id', $product->product_id)
                        ->when(count($processedSkus) > 0, function($q) use ($processedSkus){
                            return $q->whereNotIn('sku', $processedSkus);
                        })
                        ->get();

                    foreach ($toDelete as $dvar) {
                        // delete variant attribute rows
                        DB::table('variant_attribute_values')->where('variant_id', $dvar->variant_id)->delete();
                        // delete images associated with this variant (product_images)
                        DB::table('product_images')->where('variant_id', $dvar->variant_id)->delete();
                        // delete the variant itself
                        $dvar->delete();
                    }
                }
            } catch (\Exception $e) {
                // don't block update on cleanup failure; log and continue
                try { Log::warning('[ProductAdminController@updateFull] variant cleanup failed', ['product_id'=>$product->product_id, 'error'=>$e->getMessage()]); } catch (\Exception $_) {}
            }

            // Replace images: remove existing and create new ones provided
            if (isset($payload['images'])) {
                // delete existing images from DB (do not remove files on disk automatically here)
                DB::table('product_images')->where('product_id',$product->product_id)->delete();
                foreach ($payload['images'] as $img) {
                    $variantId = null;
                    if (!empty($img['variant_sku'])) {
                        $variant = ProductVariant::where('sku',$img['variant_sku'])->where('product_id',$product->product_id)->first();
                        if ($variant) $variantId = $variant->variant_id;
                    }
                    $imageUrl = $img['image_url'] ?? null;
                    if (is_string($imageUrl) && strlen($imageUrl) > 0 && str_contains($imageUrl, 'base64,')) {
                        if (preg_match('/^data:(.+?);base64,(.+)$/s', $imageUrl, $matches)) {
                            $mime = $matches[1]; $base64 = $matches[2]; $decoded = base64_decode($base64, true);
                            if ($decoded !== false) {
                                $ext = 'png'; if ($mime) { $parts = explode('/', $mime); $ext = $parts[1] ?? 'png'; $ext = preg_replace('/[^a-z0-9+]/i','',$ext); if ($ext==='') $ext='png'; }
                                try { $filename = 'products/'.uniqid().'.'.$ext; \Illuminate\Support\Facades\Storage::disk('public')->put($filename,$decoded); $imageUrl = url(\Illuminate\Support\Facades\Storage::url($filename)); } catch(\Exception $e){}
                            }
                        }
                    }
                    $product->images()->create(['variant_id'=>$variantId,'image_url'=>$imageUrl,'is_primary'=>$img['is_primary'] ?? false]);
                }
            }

            return response()->json(Product::with('variants','images')->find($product->product_id));
                });
        } catch (\Exception $e) {
            return response()->json(['message' => $e->getMessage()], 500);
        }
    }

    /**
     * Create a product with attributes, variants and images in one request.
     * Expected payload shape:
     * {
     *   product: { category_id, name, slug, description, brand, base_price },
     *   product_attributes: [{ attribute_id }],
     *   variants: [{ sku, price, stock, attributes: { attribute_id: value, ... } }],
     *   images: [{ image_url, is_primary, variant_sku? }]
     * }
     */
    public function storeFull(Request $request)
    {
        $payload = $request->validate([
            'product' => 'required|array',
            'product.category_id' => 'required|integer|exists:categories,category_id',
            'product.name' => 'required|string|max:150',
            'product.slug' => 'required|string|max:200|unique:products,slug',
            'product.description' => 'nullable|string',
            'product.brand' => 'nullable|string|max:100',
            'product.base_price' => 'required|numeric',
            'product.tax_rate' => 'nullable|numeric',
            'product_attributes' => 'nullable|array',
            'variants' => 'nullable|array',
            'images' => 'nullable|array',
        ]);

        return DB::transaction(function() use ($payload) {
            $p = $payload['product'];
            // sanitize top-level product string fields to avoid array -> string conversion
            foreach (['name','slug','description','brand'] as $k) {
                if (isset($p[$k])) {
                    if (is_array($p[$k])) {
                        $p[$k] = implode(',', array_map(function($x){ return (string)$x; }, $p[$k]));
                    } else {
                        $p[$k] = (string)$p[$k];
                    }
                }
            }
            // if frontend passed product_id, delegate to updateFull to perform an update
            if (!empty($p['product_id'])) {
                // call updateFull to handle upsert/update behavior
                return $this->updateFull($request = request(), $p['product_id']);
            }
            // ensure tax_rate exists
            if (!isset($p['tax_rate'])) $p['tax_rate'] = 0;
            $product = Product::create($p);

            // attach product attributes (product_attributes table)
            // frontend may send [{ attribute_id: X }] or [{ name: 'Color' }] or ['Color']
            if (!empty($payload['product_attributes'])) {
                foreach ($payload['product_attributes'] as $pa) {
                    $attributeId = null;
                    if (is_array($pa) && isset($pa['attribute_id'])) {
                        $attributeId = $pa['attribute_id'];
                    } elseif (is_array($pa) && isset($pa['name'])) {
                        $name = trim($pa['name']);
                        $def = AttributeDefinition::firstOrCreate(
                            ['name' => $name],
                            ['display_name' => ucfirst($name), 'created_at' => now(), 'updated_at' => now()]
                        );
                        $attributeId = $def->attribute_id ?? $def->id ?? null;
                    } elseif (is_string($pa)) {
                        $name = trim($pa);
                        $def = AttributeDefinition::firstOrCreate(['name' => $name], ['created_at' => now(), 'updated_at' => now()]);
                        $attributeId = $def->attribute_id ?? $def->id ?? null;
                    }

                            if ($attributeId) {
                                DB::table('product_attributes')->insertOrIgnore([
                                    'product_id' => $product->product_id,
                                    'attribute_id' => $attributeId,
                                    'created_at' => now()
                                ]);
                            }
                                // If frontend provided predefined values for this attribute, create them
                                if (is_array($pa) && isset($pa['values']) && is_array($pa['values']) && $attributeId) {
                                    foreach ($pa['values'] as $val) {
                                        $val = trim((string)$val);
                                        if ($val === '') continue;
                                        $nv = $this->normalizeAttrValue($val);
                                        AttributeValue::firstOrCreate([
                                            'attribute_id' => $attributeId,
                                            'value' => $nv
                                        ], ['display_value' => $nv, 'created_at' => now(), 'updated_at' => now()]);
                                    }
                                }
                }
            }

            // create variants and their attribute values
            if (!empty($payload['variants'])) {
                foreach ($payload['variants'] as $vdata) {
                    // basic validation for variant fields to avoid SQL constraint failures
                    $sku = isset($vdata['sku']) ? trim((string)$vdata['sku']) : null;
                    $price = $vdata['price'] ?? null; if (is_array($price)) $price = implode(',', array_map(function($x){ return (string)$x; }, $price));
                    $stock = $vdata['stock'] ?? 0; if (is_array($stock)) { $stock = (int) (reset($stock) ?? 0); }

                    if (!$sku) {
                        return response()->json(['message' => 'Variant SKU is required'], 422);
                    }

                    // check sku uniqueness across variants (allow if existing variant belongs to same product when editing is supported)
                    $existingSku = ProductVariant::where('sku', $sku)->first();
                    if ($existingSku && $existingSku->product_id != ($product->product_id ?? null)) {
                        return response()->json(['message' => 'SKU '. (string)$sku .' is already used by another product'], 422);
                    }

                    if (!is_numeric($price)) {
                        return response()->json(['message' => 'Variant price must be numeric for SKU '.(string)$sku], 422);
                    }

                    // normalize discount type naming (frontend may send 'percent')
                    $discType = $vdata['discount_type'] ?? null;
                    if ($discType === 'percent') $discType = 'percentage';
                    if ($discType && !in_array($discType, ['percentage','flat'])) $discType = null;

                    $discValue = $vdata['discount_value'] ?? null; if (is_array($discValue)) $discValue = implode(',', array_map(function($x){ return (string)$x; }, $discValue));
                    if ($discType) {
                        if ($discValue === null || $discValue === '') {
                            return response()->json(['message' => 'Discount value is required when discount type is set for SKU '.(string)$sku], 422);
                        }
                        if (!is_numeric($discValue)) {
                            return response()->json(['message' => 'Discount value must be numeric for SKU '.(string)$sku], 422);
                        }
                        if ($discType === 'percentage') {
                            if ($discValue < 0 || $discValue > 100) {
                                return response()->json(['message' => 'Percentage discount for SKU '.(string)$sku.' must be between 0 and 100'], 422);
                            }
                        } else { // flat
                            if ($discValue < 0) {
                                return response()->json(['message' => 'Flat discount for SKU '.(string)$sku.' must be >= 0'], 422);
                            }
                        }
                    }

                    $variant = $product->variants()->create([
                        'sku' => $sku,
                        'price' => $price,
                        'stock' => $stock ?? 0,
                        'discount_type' => $discType,
                        'discount_value' => $discValue ?? null,
                        'tax_rate' => isset($vdata['tax_rate']) ? ($vdata['tax_rate'] === '' ? 0 : $vdata['tax_rate']) : 0,
                    ]);

                    // attributes map: could be attribute_id => value OR attribute_name => value
                    if (!empty($vdata['attributes']) && is_array($vdata['attributes'])) {
                        // Detect object-list shape (array of { attribute_id, value } objects)
                        $isObjectList = false;
                        foreach ($vdata['attributes'] as $k => $el) {
                            if (is_array($el) && (isset($el['attribute_id']) || isset($el['attribute']) || isset($el['value']))) { $isObjectList = true; break; }
                        }

                        if ($isObjectList) {
                            foreach ($vdata['attributes'] as $el) {
                                if (!is_array($el)) continue;
                                $attributeId = null;
                                $val = null;
                                if (isset($el['attribute_id'])) $attributeId = is_numeric($el['attribute_id']) ? (int)$el['attribute_id'] : null;
                                elseif (isset($el['attribute']) && is_array($el['attribute'])) {
                                    if (isset($el['attribute']['attribute_id'])) $attributeId = is_numeric($el['attribute']['attribute_id']) ? (int)$el['attribute']['attribute_id'] : null;
                                    elseif (isset($el['attribute']['name'])) {
                                        $name = trim($el['attribute']['name']);
                                        $def = AttributeDefinition::firstOrCreate(['name' => $name], ['display_name' => ucfirst($name), 'created_at' => now(), 'updated_at' => now()]);
                                        $attributeId = $def->attribute_id ?? $def->id ?? null;
                                    }
                                } elseif (isset($el['attribute']) && is_string($el['attribute'])) {
                                    $name = trim($el['attribute']);
                                    $def = AttributeDefinition::firstOrCreate(['name' => $name], ['display_name' => ucfirst($name), 'created_at' => now(), 'updated_at' => now()]);
                                    $attributeId = $def->attribute_id ?? $def->id ?? null;
                                }

                                if (isset($el['value'])) $val = $el['value']; elseif (isset($el['val'])) $val = $el['val'];

                                if ($attributeId) {
                                    $nv = $this->normalizeAttrValue($val);
                                    AttributeValue::firstOrCreate(['attribute_id' => $attributeId, 'value' => $nv], ['display_value' => $nv, 'created_at' => now(), 'updated_at' => now()]);
                                    VariantAttributeValue::create(['variant_id' => $variant->variant_id, 'attribute_id' => $attributeId, 'value' => $nv]);
                                }
                            }
                        } else {
                            foreach ($vdata['attributes'] as $attrKey => $val) {
                                $attributeId = null;
                                // numeric keys -> assume attribute_id
                                if (is_numeric($attrKey)) {
                                    $attributeId = (int)$attrKey;
                                } else {
                                    // attrKey is name
                                    $name = trim($attrKey);
                                    $def = AttributeDefinition::firstOrCreate(
                                        ['name' => $name],
                                        ['display_name' => ucfirst($name), 'created_at' => now(), 'updated_at' => now()]
                                    );
                                    $attributeId = $def->attribute_id ?? $def->id ?? null;
                                }

                                if ($attributeId) {
                                    $nv = $this->normalizeAttrValue($val);
                                    $av = AttributeValue::firstOrCreate([
                                        'attribute_id' => $attributeId,
                                        'value' => $nv
                                    ], ['display_value' => $nv, 'created_at' => now(), 'updated_at' => now()]);

                                    VariantAttributeValue::create([
                                        'variant_id' => $variant->variant_id,
                                        'attribute_id' => $attributeId,
                                        'value' => $nv
                                    ]);
                                }
                            }
                        }
                    }
                }
            }
            // images - accept data URLs or regular URLs. If data URL, store on public disk.
            if (!empty($payload['images'])) {
                foreach ($payload['images'] as $img) {
                    $variantId = null;
                    if (!empty($img['variant_sku'])) {
                        $variant = ProductVariant::where('sku',$img['variant_sku'])->where('product_id',$product->product_id)->first();
                        if ($variant) $variantId = $variant->variant_id;
                    }

                    $imageUrl = $img['image_url'] ?? null;
                    if (is_string($imageUrl) && strlen($imageUrl) > 0) {
                        // detect data URI
                        if (str_contains($imageUrl, 'base64,')) {
                            if (preg_match('/^data:(.+?);base64,(.+)$/s', $imageUrl, $matches)) {
                                $mime = $matches[1];
                                $base64 = $matches[2];
                                $decoded = base64_decode($base64, true);
                                if ($decoded !== false) {
                                    $ext = 'png';
                                    if ($mime) {
                                        $parts = explode('/', $mime);
                                        $ext = $parts[1] ?? 'png';
                                        $ext = preg_replace('/[^a-z0-9+]/i', '', $ext);
                                        if ($ext === '') $ext = 'png';
                                    }
                                    try {
                                        $filename = 'products/' . uniqid() . '.' . $ext;
                                        \Illuminate\Support\Facades\Storage::disk('public')->put($filename, $decoded);
                                        $imageUrl = url(\Illuminate\Support\Facades\Storage::url($filename));
                                    } catch (\Exception $e) {
                                        // leave as original string if storage fails
                                    }
                                }
                            }
                        }
                    }

                    $product->images()->create([
                        'variant_id' => $variantId,
                        'image_url' => $imageUrl,
                        'is_primary' => $img['is_primary'] ?? false
                    ]);
                }
            }

            return response()->json(Product::with('variants','images')->find($product->product_id),201);
        });
    }

    // Basic variant creation to keep pace
    public function addVariant(Request $request,$productId)
    {
        $product = Product::findOrFail($productId);
        $data = $request->validate([
            'sku' => 'required|string|unique:product_variants,sku',
            'price' => 'required|numeric',
            'stock' => 'required|integer',
            'discount_type' => 'nullable|in:percentage,flat',
            'discount_value' => 'nullable|numeric',
            'tax_rate' => 'nullable|numeric',
        ]);
        $variant = $product->variants()->create($data);
        return response()->json($variant,201);
    }

    public function deleteVariant($productId,$variantId)
    {
        $variant = ProductVariant::where('product_id',$productId)->where('variant_id',$variantId)->firstOrFail();
        $variant->delete();
        return response()->json(['message'=>'deleted']);
    }

    // images
    public function addImage(Request $request,$productId)
    {
        $product = Product::findOrFail($productId);
        $data = $request->validate([
            'variant_id' => 'nullable|integer|exists:product_variants,variant_id',
            'image_url' => 'required|string',
            'is_primary' => 'nullable|boolean',
        ]);
        $image = $product->images()->create($data);
        return response()->json($image,201);
    }
}
