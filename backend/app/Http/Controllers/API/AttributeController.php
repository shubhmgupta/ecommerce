<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\AttributeDefinition;
use App\Models\AttributeValue;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AttributeController extends Controller
{
    public function index()
    {
        $attributes = AttributeDefinition::with(['values' => function($query) {
            $query->select('attribute_id', 'value')
                  ->distinct()
                  ->orderBy('value');
        }])->get();

        $formattedAttributes = $attributes->map(function($attribute) {
            return [
                'attribute_id' => $attribute->attribute_id,
                'name' => $attribute->name,
                'display_name' => $attribute->display_name,
                'data_type' => $attribute->data_type,
                'values' => $attribute->values->pluck('value')->unique()->values()->toArray()
            ];
        });

        return response()->json($formattedAttributes);
    }

    public function getProductAttributes()
    {
        // Get attributes that are actually used in products
        $attributes = DB::table('attribute_definitions as ad')
            ->join('attribute_values as av', 'ad.attribute_id', '=', 'av.attribute_id')
            ->join('product_variants as pv', 'av.variant_id', '=', 'pv.variant_id')
            ->join('products as p', 'pv.product_id', '=', 'p.product_id')
            ->select('ad.attribute_id', 'ad.name', 'ad.display_name', 'ad.data_type')
            ->groupBy('ad.attribute_id', 'ad.name', 'ad.display_name', 'ad.data_type')
            ->get();

        $formattedAttributes = $attributes->map(function($attribute) {
            // Get unique values for this attribute
            $values = DB::table('attribute_values as av')
                ->join('product_variants as pv', 'av.variant_id', '=', 'pv.variant_id')
                ->join('products as p', 'pv.product_id', '=', 'p.product_id')
                ->where('av.attribute_id', $attribute->attribute_id)
                ->select('av.value')
                ->distinct()
                ->orderBy('av.value')
                ->pluck('value')
                ->toArray();

            return [
                'attribute_id' => $attribute->attribute_id,
                'name' => $attribute->name,
                'display_name' => $attribute->display_name,
                'data_type' => $attribute->data_type,
                'values' => $values
            ];
        });

        return response()->json($formattedAttributes);
    }
}