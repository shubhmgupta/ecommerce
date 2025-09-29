<?php

namespace App\Http\Controllers\API\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use DB;
use App\Models\Product;

class ProductAttributeAdminController extends Controller
{
    public function index($productId)
    {
        $product = Product::with('attributes')->where('product_id',$productId)->firstOrFail();
        return response()->json($product->attributes);
    }

    public function store(Request $request,$productId)
    {
        $data = $request->validate([
            'attribute_id' => 'required|integer|exists:attribute_definitions,attribute_id',
            'sort_order' => 'nullable|integer',
            'is_variant_identifier' => 'nullable|boolean',
        ]);
        $product = Product::findOrFail($productId);
        $product->attributes()->attach($data['attribute_id'],['sort_order'=>$data['sort_order'] ?? 0,'is_variant_identifier'=>$data['is_variant_identifier'] ?? 1]);
        return response()->json(['message'=>'attached'],201);
    }

    public function destroy($productId,$attributeId)
    {
        $product = Product::findOrFail($productId);
        $product->attributes()->detach($attributeId);
        return response()->json(['message'=>'detached']);
    }
}
