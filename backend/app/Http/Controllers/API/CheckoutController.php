<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use DB;
use App\Models\Cart;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Coupon;
use App\Models\CouponRedemption;

class CheckoutController extends Controller
{
    public function checkout(Request $request)
    {
        $user = $request->user();
        if (!$user) return response()->json(['message'=>'Unauthorized'],401);

        $cart = Cart::where('user_id',$user->id)->with('items.product','items.variant')->first();
        if (!$cart || $cart->items->isEmpty()) return response()->json(['message'=>'Cart empty'],400);

        $data = $request->validate([
            'shipping_address_id' => 'required|integer|exists:addresses,id',
            'billing_address_id' => 'nullable|integer|exists:addresses,id',
            'payment_method' => 'required|in:gateway,cod,wallet,phonepe,razorpay,cash_on_delivery,phone_pe,card,upi',
            'coupon_code' => 'nullable|string'
        ]);

        return DB::transaction(function() use($user,$cart,$data){
            // Build order
            $subtotal = 0;
            foreach($cart->items as $item){
                $subtotal += $item->price_at_add * $item->qty;
            }
            $shipping = 0;
            $tax = 0;
            $discount = 0;

            // apply coupon if provided
            if (!empty($data['coupon_code'])) {
                // Lock the coupon row to avoid race conditions where multiple checkouts
                // could read remainingUses concurrently and both pass. lockForUpdate
                // requires being inside a DB transaction (we are) and will serialize
                // other transactions that also lock the same row.
                $coupon = Coupon::where('code',$data['coupon_code'])->where('is_active',true)->lockForUpdate()->first();
                if (!$coupon) {
                    return response()->json(['message'=>'Coupon not found'],404);
                }

                // Validate coupon in order: timeframe, active, min order, global usage, per-user usage
                $validation = $coupon->canBeUsedBy($user, $subtotal);
                if (!$validation['ok']) {
                    // Return a structured error so client can show friendly message
                    return response()->json(['message'=>$validation['message'] ?? 'Coupon not usable','validation'=>$validation,'code'=>$validation['code'] ?? null],400);
                }

                if ($coupon->discount_type === 'percentage') {
                    $discount = round(min($coupon->max_discount_amount ?? PHP_INT_MAX, ($subtotal * ($coupon->discount_value/100))),2);
                } else {
                    $discount = round(min($coupon->max_discount_amount ?? PHP_INT_MAX, $coupon->discount_value),2);
                }
            }

            // compute total tax by summing per-item tax (variant-level overrides product-level)
            $tax = 0;
            foreach($cart->items as $item){
                // ensure we prefer the authoritative variant tax_rate if available
                $variant = null;
                if (!empty($item->variant_id)) {
                    $variant = $item->variant ?? \App\Models\ProductVariant::find($item->variant_id);
                }
                $rate = $variant?->tax_rate ?? $item->product?->tax_rate ?? 0;
                $itemTax = round(($item->price_at_add * $item->qty) * ($rate/100), 2);
                $tax += $itemTax;
            }

            $grand = $subtotal + $shipping + $tax - $discount;

            // Determine order and payment status based on payment method
            $isCoD = in_array($data['payment_method'], ['cod', 'cash_on_delivery']);
            $orderStatus = $isCoD ? 'confirmed' : 'pending';
            $paymentStatus = $isCoD ? 'pending' : 'pending'; // CoD payment is pending until delivery

            $order = Order::create([
                'user_id'=>$user->id,
                'order_number'=>Str::upper(Str::random(10)),
                'total_amount'=>$grand,
                'subtotal'=>$subtotal,
                'discount_amount'=>$discount,
                'shipping_amount'=>$shipping,
                'tax_amount'=>$tax,
                'grand_total'=>$grand,
                'currency'=>'INR',
                'payment_method'=>$data['payment_method'],
                'payment_status'=>$paymentStatus,
                'order_status'=>$orderStatus,
                'shipping_address_id'=>$data['shipping_address_id'],
                'billing_address_id'=>$data['billing_address_id'] ?? $data['shipping_address_id'],
            ]);

            // create order items and persist per-item tax details
            foreach($cart->items as $item){
                // reload variant if necessary to get reliable tax_rate
                $variant = null;
                if (!empty($item->variant_id)) {
                    $variant = $item->variant ?? \App\Models\ProductVariant::find($item->variant_id);
                }
                $rate = $variant?->tax_rate ?? $item->product?->tax_rate ?? 0;
                $itemTax = round(($item->price_at_add * $item->qty) * ($rate/100), 2);

                OrderItem::create([
                    'order_id'=>$order->order_id,
                    'product_id'=>$item->product_id,
                    'variant_id'=>$item->variant_id,
                    'product_name'=>$item->product->name,
                    'sku'=>$variant?->sku ?? $item->variant?->sku ?? null,
                    'qty'=>$item->qty,
                    'unit_price'=>$item->price_at_add,
                    'total_price'=>$item->price_at_add * $item->qty,
                    'tax_rate'=>$rate,
                    'tax_amount'=>$itemTax,
                    'item_attributes'=>$item->attributes_json,
                ]);
                // inventory decrement
                if ($item->variant_id) {
                    $variant = \App\Models\ProductVariant::find($item->variant_id);
                    if ($variant) {
                        $variant->decrement('stock', $item->qty);
                        \App\Models\InventoryTransaction::create([
                            'product_id'=>$item->product_id,
                            'variant_id'=>$item->variant_id,
                            'change_qty'=> -1 * $item->qty,
                            'reason'=>'order',
                            'related_id'=>$order->order_id,
                        ]);
                    }
                } else {
                    // decrement base product inventory via inventory_transactions with null variant
                    \App\Models\InventoryTransaction::create([
                        'product_id'=>$item->product_id,
                        'variant_id'=>null,
                        'change_qty'=> -1 * $item->qty,
                        'reason'=>'order',
                        'related_id'=>$order->order_id,
                    ]);
                }
            }

            // Create a payment stub
            $paymentGatewayStatus = $isCoD ? 'pending' : 'initiated';
            $payment = Payment::create([
                'order_id'=>$order->order_id,
                'user_id'=>$user->id,
                'payment_gateway'=>$isCoD ? 'cod' : null,
                'gateway_payment_id'=>null,
                'amount'=>$order->grand_total,
                'currency'=>'INR',
                'status'=>$paymentGatewayStatus,
                'is_captured'=>false,
            ]);

            // record coupon redemption (re-check limits under the same DB transaction and lock)
            if (!empty($coupon)) {
                // re-check remaining uses in case another transaction consumed the last use
                $remaining = $coupon->remainingUses();
                if (!is_null($remaining) && $remaining <= 0) {
                    // roll back by throwing an exception that will be converted to a 400
                    return response()->json(['message'=>'Coupon usage limit reached during checkout, please try again'],400);
                }
                $remainingUser = $coupon->remainingUsesForUser($user->id);
                if (!is_null($remainingUser) && $remainingUser <= 0) {
                    return response()->json(['message'=>'You have already used this coupon the maximum allowed times'],400);
                }

                CouponRedemption::create([
                    'coupon_id'=>$coupon->coupon_id,
                    'order_id'=>$order->order_id,
                    'user_id'=>$user->id,
                    'redeemed_at'=>now()
                ]);
            }

            // Clear cart
            $cart->items()->delete();

            return response()->json(['order'=>$order,'payment'=>$payment],201);
        });
    }
}
