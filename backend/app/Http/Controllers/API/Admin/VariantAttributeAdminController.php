<?php

namespace App\Http\Controllers\API\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\VariantAttributeValue;
use App\Models\ProductVariant;

class VariantAttributeAdminController extends Controller
{
    public function index($variantId)
    {
        $variant = ProductVariant::with('attributes.attribute')->where('variant_id',$variantId)->firstOrFail();
        return response()->json($variant->attributes);
    }

    public function store(Request $request,$variantId)
    {
        $data = $request->validate([
            'attribute_id' => 'required|integer|exists:attribute_definitions,attribute_id',
            'value' => 'required|string',
        ]);
        // upsert composite key
        $existing = VariantAttributeValue::where('variant_id',$variantId)->where('attribute_id',$data['attribute_id'])->first();
        if ($existing) {
            $existing->update(['value'=>$data['value']]);
            return response()->json($existing);
        }
        $entry = VariantAttributeValue::create(array_merge($data,['variant_id'=>$variantId]));
        return response()->json($entry,201);
    }

    public function destroy($variantId,$attributeId)
    {
        $entry = VariantAttributeValue::where('variant_id',$variantId)->where('attribute_id',$attributeId)->firstOrFail();
        $entry->delete();
        return response()->json(['message'=>'deleted']);
    }
}
