<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Address;

class AddressController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        return response()->json(Address::where('user_id',$user->id)->get());
    }

    public function store(Request $request)
    {
        $user = $request->user();
        $data = $request->validate([
            'label' => 'nullable|string|max:50',
            'recipient_name' => 'required|string|max:150',
            'phone' => 'nullable|string|max:20',
            'country' => 'required|string|max:100',
            'state' => 'required|string|max:100',
            'city' => 'required|string|max:100',
            'postal_code' => 'required|string|max:20',
            'address_line1' => 'required|string|max:255',
            'address_line2' => 'nullable|string|max:255',
            'is_default_shipping' => 'nullable|boolean',
            'is_default_billing' => 'nullable|boolean',
        ]);
        $data['user_id'] = $user->id;
        $address = Address::create($data);
        return response()->json($address,201);
    }

    public function update(Request $request,$id)
    {
        $user = $request->user();
        $address = Address::where('user_id',$user->id)->where('address_id',$id)->firstOrFail();
        $data = $request->validate([
            'label' => 'nullable|string|max:50',
            'recipient_name' => 'sometimes|required|string|max:150',
            'phone' => 'nullable|string|max:20',
            'country' => 'sometimes|required|string|max:100',
            'state' => 'sometimes|required|string|max:100',
            'city' => 'sometimes|required|string|max:100',
            'postal_code' => 'sometimes|required|string|max:20',
            'address_line1' => 'sometimes|required|string|max:255',
            'address_line2' => 'nullable|string|max:255',
            'is_default_shipping' => 'nullable|boolean',
            'is_default_billing' => 'nullable|boolean',
        ]);
        $address->update($data);
        return response()->json($address);
    }

    public function destroy(Request $request,$id)
    {
        $user = $request->user();
        $address = Address::where('user_id',$user->id)->where('address_id',$id)->firstOrFail();
        $address->delete();
        return response()->json(['message'=>'deleted']);
    }
}
