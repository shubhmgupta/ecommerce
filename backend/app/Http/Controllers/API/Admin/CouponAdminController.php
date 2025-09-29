<?php

namespace App\Http\Controllers\API\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Coupon;

class CouponAdminController extends Controller
{
    public function index()
    {
        return response()->json(Coupon::orderBy('created_at','desc')->paginate(25));
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'code'=>'required|string|unique:coupons,code',
            'description'=>'nullable|string',
            'discount_type'=>'required|in:percentage,flat',
            'discount_value'=>'required|numeric',
            'max_discount_amount'=>'nullable|numeric',
            'min_order_amount'=>'nullable|numeric',
            'usage_limit'=>'nullable|integer',
            'usage_per_user'=>'nullable|integer',
            'valid_from'=>'nullable|date',
            'valid_to'=>'nullable|date',
            'is_active'=>'nullable|boolean',
        ]);
        $coupon = Coupon::create($data);
        return response()->json($coupon,201);
    }

    public function show($id)
    {
        // Allow fetching by numeric id or by coupon code string. The public
        // route uses the same controller method so support both forms.
        $coupon = Coupon::where('coupon_id', $id)->orWhere('code', $id)->first();
        if (!$coupon) {
            return response()->json(['message' => 'Not found'], 404);
        }
        return response()->json($coupon);
    }

    public function update(Request $request,$id)
    {
        $coupon = Coupon::findOrFail($id);
        $data = $request->validate([
            'description'=>'nullable|string',
            'discount_type'=>'nullable|in:percentage,flat',
            'discount_value'=>'nullable|numeric',
            'max_discount_amount'=>'nullable|numeric',
            'min_order_amount'=>'nullable|numeric',
            'usage_limit'=>'nullable|integer',
            'usage_per_user'=>'nullable|integer',
            'valid_from'=>'nullable|date',
            'valid_to'=>'nullable|date',
            'is_active'=>'nullable|boolean',
        ]);
        $coupon->update($data);
        return response()->json($coupon);
    }

    public function destroy($id)
    {
        Coupon::findOrFail($id)->delete();
        return response()->json(['message'=>'deleted']);
    }
}
