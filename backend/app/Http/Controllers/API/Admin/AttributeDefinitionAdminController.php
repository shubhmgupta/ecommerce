<?php

namespace App\Http\Controllers\API\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\AttributeDefinition;

class AttributeDefinitionAdminController extends Controller
{
    public function index()
    {
        return response()->json(AttributeDefinition::with('values')->get());
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|unique:attribute_definitions,name',
            'display_name' => 'required|string',
            'data_type' => 'required|in:text,number,option',
            'is_required' => 'nullable|boolean',
            'sort_order' => 'nullable|integer',
        ]);
        $attr = AttributeDefinition::create($data);
        return response()->json($attr,201);
    }

    public function show($id)
    {
        return response()->json(AttributeDefinition::with('values')->where('attribute_id',$id)->firstOrFail());
    }

    public function update(Request $request,$id)
    {
        $attr = AttributeDefinition::findOrFail($id);
        $data = $request->validate([
            'name' => "sometimes|required|string|unique:attribute_definitions,name,{$id},attribute_id",
            'display_name' => 'sometimes|required|string',
            'data_type' => 'sometimes|required|in:text,number,option',
            'is_required' => 'nullable|boolean',
            'sort_order' => 'nullable|integer',
        ]);
        $attr->update($data);
        return response()->json($attr);
    }

    public function destroy($id)
    {
        $attr = AttributeDefinition::findOrFail($id);
        $attr->delete();
        return response()->json(['message'=>'deleted']);
    }
}
