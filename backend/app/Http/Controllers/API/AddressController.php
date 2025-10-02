<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Address;
use Illuminate\Support\Facades\DB;

class AddressController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        $addresses = Address::where('user_id', $user->id)
                          ->orderBy('is_default', 'desc')
                          ->orderBy('created_at', 'desc')
                          ->get();
        
        return response()->json([
            'data' => $addresses,
            'message' => 'Addresses retrieved successfully'
        ]);
    }

    public function store(Request $request)
    {
        $user = $request->user();
        
        $data = $request->validate([
            'type' => 'nullable|string|in:home,work,business',
            'label' => 'nullable|string|max:50',
            'first_name' => 'required|string|max:100',
            'last_name' => 'required|string|max:100',
            'company' => 'nullable|string|max:150',
            'phone' => 'nullable|string|max:20',
            'country' => 'required|string|max:100',
            'state' => 'required|string|max:100',
            'city' => 'required|string|max:100',
            'postal_code' => 'required|string|max:20',
            'address_line_1' => 'required|string|max:255',
            'address_line_2' => 'nullable|string|max:255',
            'is_default' => 'nullable|boolean',
        ]);

        $data['user_id'] = $user->id;
        $data['type'] = $data['type'] ?? 'home';

        // If this address is being set as default, unset other default addresses
        if (!empty($data['is_default'])) {
            Address::where('user_id', $user->id)->update(['is_default' => false]);
        }

        // If this is the user's first address, make it default automatically
        if (Address::where('user_id', $user->id)->count() === 0) {
            $data['is_default'] = true;
        }

        $address = Address::create($data);
        
        return response()->json([
            'data' => $address,
            'message' => 'Address created successfully'
        ], 201);
    }

    public function update(Request $request, $id)
    {
        $user = $request->user();
        $address = Address::where('user_id', $user->id)->where('id', $id)->firstOrFail();
        
        $data = $request->validate([
            'type' => 'nullable|string|in:home,work,business',
            'label' => 'nullable|string|max:50',
            'first_name' => 'sometimes|required|string|max:100',
            'last_name' => 'sometimes|required|string|max:100',
            'company' => 'nullable|string|max:150',
            'phone' => 'nullable|string|max:20',
            'country' => 'sometimes|required|string|max:100',
            'state' => 'sometimes|required|string|max:100',
            'city' => 'sometimes|required|string|max:100',
            'postal_code' => 'sometimes|required|string|max:20',
            'address_line_1' => 'sometimes|required|string|max:255',
            'address_line_2' => 'nullable|string|max:255',
            'is_default' => 'nullable|boolean',
        ]);

        // If this address is being set as default, unset other default addresses
        if (!empty($data['is_default'])) {
            Address::where('user_id', $user->id)->where('id', '!=', $id)->update(['is_default' => false]);
        }

        $address->update($data);
        
        return response()->json([
            'data' => $address,
            'message' => 'Address updated successfully'
        ]);
    }

    public function destroy(Request $request, $id)
    {
        $user = $request->user();
        $address = Address::where('user_id', $user->id)->where('id', $id)->firstOrFail();
        
        $wasDefault = $address->is_default;
        $address->delete();

        // If we deleted the default address, make another address default if any exist
        if ($wasDefault) {
            $nextAddress = Address::where('user_id', $user->id)->first();
            if ($nextAddress) {
                $nextAddress->update(['is_default' => true]);
            }
        }
        
        return response()->json([
            'message' => 'Address deleted successfully'
        ]);
    }
}
