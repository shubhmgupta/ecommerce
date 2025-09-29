<?php

namespace App\Http\Controllers\API\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\AttributeValue;

class AttributeValueAdminController extends Controller
{
    public function index()
    {
        return response()->json(AttributeValue::with('attribute')->get());
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'attribute_id' => 'required|integer|exists:attribute_definitions,attribute_id',
            'value' => 'required|string',
            'display_value' => 'required|string',
            'sort_order' => 'nullable|integer',
        ]);
        $val = AttributeValue::create($data);
        return response()->json($val,201);
    }

    public function show($id)
    {
        return response()->json(AttributeValue::with('attribute')->where('value_id',$id)->firstOrFail());
    }

    public function update(Request $request,$id)
    {
        $val = AttributeValue::findOrFail($id);
        $data = $request->validate([
            'attribute_id' => 'nullable|integer|exists:attribute_definitions,attribute_id',
            'value' => 'sometimes|required|string',
            'display_value' => 'sometimes|required|string',
            'sort_order' => 'nullable|integer',
        ]);
        $val->update($data);
        return response()->json($val);
    }

    public function destroy($id)
    {
        $val = AttributeValue::findOrFail($id);
        $val->delete();
        return response()->json(['message'=>'deleted']);
    }
}
