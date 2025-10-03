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
use App\Models\PaymentOption;
use App\Services\PhonePeService;
use App\Services\RazorpayService;

class CheckoutController extends Controller
{
    public function checkout(Request $request)
    {
        $user = $request->user();
        if (!$user) return response()->json(['message'=>'Unauthorized'],401);

        $cart = Cart::where('user_id',$user->id)->with('items.product','items.variant')->first();
        
        // Debug logging (can be removed in production)
        \Log::info('Checkout attempt', [
            'user_id' => $user->id,
            'cart_exists' => $cart ? 'yes' : 'no',
            'cart_items_count' => $cart ? $cart->items->count() : 0,
        ]);
        
        if (!$cart || $cart->items->isEmpty()) return response()->json(['message'=>'Cart empty'],400);

        $data = $request->validate([
            'shipping_address_id' => 'required|integer|exists:addresses,id',
            'billing_address_id' => 'nullable|integer|exists:addresses,id',
            'payment_method' => 'required|in:gateway,cod,wallet,phonepe,razorpay,cash_on_delivery,phone_pe,card,upi,netbanking,internal',
            'coupon_code' => 'nullable|string'
        ]);

        return DB::transaction(function() use($user,$cart,$data){
            // Build order - calculate subtotal (tax-exclusive) and tax separately
            $subtotal = 0;
            $tax = 0;
            
            foreach($cart->items as $item){
                $variant = null;
                if (!empty($item->variant_id)) {
                    $variant = $item->variant ?? \App\Models\ProductVariant::find($item->variant_id);
                }
                $rate = $variant?->tax_rate ?? $item->product?->tax_rate ?? 0;
                $amount = $item->price_at_add * $item->qty;
                
                if ($rate > 0) {
                    // Tax-inclusive calculation: base = amount / (1 + rate/100)
                    $base = round($amount / (1 + ($rate/100)), 2);
                    $itemTax = $amount - $base;
                } else {
                    $base = $amount;
                    $itemTax = 0;
                }
                
                $subtotal += $base;
                $tax += $itemTax;
            }
            
            $shipping = 0;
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

            $grand = $subtotal + $shipping + $tax - $discount;

            // Determine order and payment status based on payment method
            $isCoD = in_array($data['payment_method'], ['cod', 'cash_on_delivery']);
            
            if ($isCoD) {
                // For COD, create order immediately as it's confirmed
                $orderStatus = 'confirmed';
                $paymentStatus = 'pending'; // CoD payment is pending until delivery
            } else {
                // For gateway payments, create order in pending state until payment success
                $orderStatus = 'payment_pending';
                $paymentStatus = 'initiated';
            }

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
                'placed_at' => $isCoD ? now() : null, // Only set placed_at for COD orders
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
                
                // Only decrement inventory for confirmed orders (COD) or when payment is successful
                if ($isCoD) {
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

            // Handle payment gateway integration for non-COD payments
            $gatewayResponse = null;
            if (!$isCoD) {
                $paymentOption = PaymentOption::where('gateway', $data['payment_method'])->orWhere('method_type', $data['payment_method'])->first();
                
                // Debug logging
                \Log::info('Payment option lookup', [
                    'payment_method' => $data['payment_method'],
                    'found_option' => $paymentOption ? 'yes' : 'no',
                    'is_enabled' => $paymentOption ? $paymentOption->is_enabled : 'N/A',
                    'gateway' => $paymentOption ? $paymentOption->gateway : 'N/A'
                ]);
                
                if ($paymentOption && $paymentOption->is_enabled) {
                    $gatewayConfig = json_decode($paymentOption->gateway_config, true);
                    
                    try {
                        if ($paymentOption->gateway === 'phonepe') {
                            $service = new PhonePeService($gatewayConfig);
                            $gatewayResponse = $service->createPayment($order);
                        } elseif ($paymentOption->gateway === 'razorpay') {
                            \Log::info('Creating Razorpay order', [
                                'order_id' => $order->order_id,
                                'amount' => $order->grand_total,
                                'config_available' => !empty($gatewayConfig)
                            ]);
                            $service = new RazorpayService($gatewayConfig);
                            $gatewayResponse = $service->createOrder($order);
                            \Log::info('Razorpay order creation response', [
                                'success' => $gatewayResponse['success'] ?? false,
                                'response' => $gatewayResponse
                            ]);
                        }

                        if ($gatewayResponse && $gatewayResponse['success']) {
                            // Update payment record with gateway details
                            $payment->update([
                                'payment_gateway' => $paymentOption->gateway,
                                'gateway_payment_id' => $gatewayResponse['razorpay_order_id'] ?? $gatewayResponse['transaction_id'] ?? null,
                                'gateway_response' => json_encode($gatewayResponse)
                            ]);
                            
                            \Log::info('Payment gateway order created successfully', [
                                'gateway' => $paymentOption->gateway,
                                'order_id' => $order->order_id,
                                'gateway_order_id' => $gatewayResponse['razorpay_order_id'] ?? $gatewayResponse['transaction_id'] ?? null
                            ]);
                        } else {
                            // Log the specific gateway error
                            \Log::error('Payment gateway failed', [
                                'gateway' => $paymentOption->gateway,
                                'error' => $gatewayResponse['error'] ?? 'Unknown error',
                                'response' => $gatewayResponse,
                                'config_keys' => array_keys($gatewayConfig ?? [])
                            ]);
                        }
                    } catch (\Exception $e) {
                        \Log::error('Payment gateway exception', [
                            'gateway' => $paymentOption->gateway ?? 'unknown',
                            'error' => $e->getMessage(),
                            'trace' => $e->getTraceAsString()
                        ]);
                        // Continue with order creation even if gateway fails
                    }
                }
            }

            $response = [
                'success' => true,
                'order' => $order,
                'payment' => $payment,
                'requires_payment' => !$isCoD,
                'message' => $isCoD ? 'Order placed successfully!' : 'Order created. Please complete payment.'
            ];
            
            // Add payment gateway details for non-COD payments
            if (!$isCoD && $gatewayResponse && $gatewayResponse['success']) {
                $response['payment_gateway'] = $paymentOption->gateway;
                $response['payment_url'] = $gatewayResponse['payment_url'] ?? null;
                $response['gateway_order_id'] = $gatewayResponse['razorpay_order_id'] ?? null;
                
                // Add Razorpay specific data for frontend integration
                if ($paymentOption->gateway === 'razorpay') {
                    $response['razorpay'] = [
                        'key' => $gatewayConfig['key_id'],
                        'order_id' => $gatewayResponse['razorpay_order_id'],
                        'amount' => $gatewayResponse['amount'],
                        'currency' => $gatewayResponse['currency'],
                        'name' => config('app.name'),
                        'description' => 'Order #' . $order->order_number,
                        'prefill' => [
                            'name' => $user->name,
                            'email' => $user->email,
                        ],
                        'mock' => isset($gatewayResponse['gateway_response']['mock']) && $gatewayResponse['gateway_response']['mock'] === true
                    ];
                }
            } elseif (!$isCoD) {
                // Payment gateway failed
                $errorMsg = 'Payment gateway unavailable. Please try again.';
                if ($gatewayResponse && isset($gatewayResponse['error'])) {
                    $errorMsg = $gatewayResponse['error'];
                }
                $response['error'] = $errorMsg;
                $response['debug'] = [
                    'payment_option_found' => $paymentOption ? true : false,
                    'payment_option_enabled' => $paymentOption ? $paymentOption->is_enabled : false,
                    'gateway_response' => $gatewayResponse
                ];
                return response()->json($response, 422);
            }

            // Clear cart only for COD orders (confirmed immediately)
            // For gateway payments, cart will be cleared when payment is successful
            if ($isCoD) {
                $cart->items()->delete();
            }

            return response()->json($response, 201);
        });
    }
}
