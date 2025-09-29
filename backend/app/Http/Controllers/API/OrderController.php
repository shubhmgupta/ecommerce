<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Order;

class OrderController extends Controller
{
    // Return orders for authenticated user
    public function index(Request $request)
    {
        $user = $request->user();
        if (!$user) return response()->json([], 200);

        $orders = Order::where('user_id', $user->id)
            ->with(['items.product.images','items.product.variants'])
            ->orderBy('placed_at', 'desc')
            ->get();

    // Map to a simple shape frontend expects
        $payload = $orders->map(function($o){
            return [
                'id' => $o->order_id,
                'order_number' => $o->order_number,
        'total' => $o->grand_total ?? $o->total_amount,
        'subtotal' => $o->subtotal ?? $o->subtotal_amount ?? null,
        'tax' => $o->tax_amount ?? null,
        'shipping' => $o->shipping_amount ?? null,
        'discount' => $o->discount_amount ?? null,
        'status' => $o->order_status ?? $o->order_status,
                'created_at' => $o->placed_at,
                'items' => $o->items->map(function($it){
                    // try common image fields or related product image
                    $image = $it->product_image ?? $it->image_url ?? null;
                    if (!$image && $it->product) {
                        try {
                            if ($it->product->images && $it->product->images->count()) {
                                $first = $it->product->images->first();
                                if ($first && !empty($first->image_url)) $image = $first->image_url;
                            }
                        } catch(\Exception $e) { }
                    }
                    // try to extract a variant label from item_attributes or a stored variant_title
                    $variantLabel = null;
                    $variantObj = null;
                    if (!empty($it->item_attributes)) {
                        try {
                            $attrs = is_string($it->item_attributes) ? json_decode($it->item_attributes, true) : $it->item_attributes;
                            if (is_array($attrs)) {
                                $variantLabel = $attrs['variant_label'] ?? $attrs['title'] ?? ($attrs['variant'] ?? null);
                                if (!empty($attrs['variant_obj'])) $variantObj = $attrs['variant_obj'];
                            }
                        } catch(\Exception $_) { }
                    }
                    // fallback: if item has variant_id and product has variants, try to find variant title/object
                    $variantId = $it->variant_id ?? null;
                    $variantTax = null;
                    if (!empty($variantId) && $it->product && $it->product->variants) {
                        try {
                            $found = $it->product->variants->firstWhere('variant_id', $variantId);
                            if ($found) {
                                $variantLabel = $variantLabel ?: ($found->title ?? $found->name ?? null);
                                $variantTax = $found->tax_rate ?? null;
                                $variantObj = $variantObj ?: [
                                    'id' => $found->variant_id ?? $found->id ?? null,
                                    'title' => $found->title ?? $found->name ?? null,
                                    'sku' => $found->sku ?? null,
                                    'price' => $found->price ?? null,
                                    'tax_rate' => $found->tax_rate ?? null,
                                ];
                            }
                        } catch(\Exception $_) {}
                    }
                    if (empty($variantObj)) $variantObj = null;
                    // determine tax_rate: prefer explicit item tax_rate, then variant tax_rate, then product tax_rate
                    $taxRate = isset($it->tax_rate) ? $it->tax_rate : ($variantTax ?? ($it->product->tax_rate ?? null));

                    $sku = $it->sku ?? (is_array($variantObj) && isset($variantObj['sku']) ? $variantObj['sku'] : null);

                    return [
                        'product_id' => $it->product_id ?? null,
                        'product_name' => $it->product_name ?? $it->name ?? null,
                        'sku' => $sku,
                        'qty' => $it->qty ?? $it->quantity ?? 1,
                        'unit_price' => $it->unit_price ?? $it->price ?? $it->price_at_add ?? null,
                        'price_at_add' => $it->price_at_add ?? null,
                        'image' => $image,
                        'variant_label' => $variantLabel,
                        'variant_id' => $variantId,
                        'variant' => $variantObj,
                        'tax_rate' => isset($taxRate) ? $taxRate : null,
                        'tax_amount' => isset($it->tax_amount) ? $it->tax_amount : null,
                        'item_attributes' => is_string($it->item_attributes) ? json_decode($it->item_attributes, true) : $it->item_attributes,
                    ];
                }),
                'shipping_address' => $o->shipping_address_id ? \App\Models\Address::find($o->shipping_address_id) : null,
                'billing_address' => $o->billing_address_id ? \App\Models\Address::find($o->billing_address_id) : null,
            ];
        });

        return response()->json($payload, 200);
    }

    // Return single order for authenticated user
    public function show(Request $request, $id)
    {
        $user = $request->user();
        if (!$user) return response()->json(['message' => 'Unauthenticated'], 401);

        $order = Order::where('user_id', $user->id)->with(['items.product.images','items.product.variants'])->where('order_id', $id)->first();
        if (!$order) return response()->json(['message' => 'Order not found'], 404);

        $payload = [
            'id' => $order->order_id,
            'order_number' => $order->order_number,
            'payment_method' => $order->payment_method ?? null,
            'payment_status' => $order->payment_status ?? null,
            'subtotal' => $order->subtotal ?? $order->subtotal_amount ?? null,
            'tax' => $order->tax_amount ?? null,
            'shipping' => $order->shipping_amount ?? null,
            'discount' => $order->discount_amount ?? null,
            'total' => $order->grand_total ?? $order->total_amount,
            'status' => $order->order_status ?? null,
            'created_at' => $order->placed_at,
            'items' => $order->items->map(function($it){
                $image = $it->product_image ?? null;
                if (!$image && $it->product && $it->product->images && $it->product->images->count()) {
                    $image = $it->product->images->first()->image_url ?? null;
                }

                $variantLabel = null;
                $variantObj = null;
                if (!empty($it->item_attributes)) {
                    try {
                        $attrs = is_string($it->item_attributes) ? json_decode($it->item_attributes, true) : $it->item_attributes;
                        if (is_array($attrs)) {
                            $variantLabel = $attrs['variant_label'] ?? $attrs['title'] ?? ($attrs['variant'] ?? null);
                            if (!empty($attrs['variant_obj'])) $variantObj = $attrs['variant_obj'];
                        }
                    } catch(\Exception $_) { }
                }

                $variantId = $it->variant_id ?? null;
                $variantTax = null;
                if (!empty($variantId) && $it->product && $it->product->variants) {
                    try {
                        $found = $it->product->variants->firstWhere('variant_id', $variantId);
                        if ($found) {
                            $variantLabel = $variantLabel ?: ($found->title ?? $found->name ?? null);
                            $variantTax = $found->tax_rate ?? null;
                            $variantObj = $variantObj ?: [
                                'id' => $found->variant_id ?? $found->id ?? null,
                                'title' => $found->title ?? $found->name ?? null,
                                'sku' => $found->sku ?? null,
                                'price' => $found->price ?? null,
                                'tax_rate' => $found->tax_rate ?? null,
                            ];
                        }
                    } catch(\Exception $_) { }
                }
                if (empty($variantObj)) $variantObj = null;

                $rate = isset($it->tax_rate) ? $it->tax_rate : ($variantTax ?? ($it->product->tax_rate ?? null));

                $sku = $it->sku ?? (is_array($variantObj) && isset($variantObj['sku']) ? $variantObj['sku'] : null);

                return [
                    'product_id' => $it->product_id ?? null,
                    'product_name' => $it->product_name,
                    'sku' => $sku,
                    'qty' => $it->qty,
                    'unit_price' => $it->unit_price ?? $it->price ?? $it->price_at_add ?? null,
                    'price_at_add' => $it->price_at_add ?? null,
                    'tax_rate' => isset($rate) ? $rate : null,
                    'tax_amount' => isset($it->tax_amount) ? $it->tax_amount : null,
                    'image' => $image,
                    'variant_label' => $variantLabel,
                    'variant_id' => $variantId,
                    'variant' => $variantObj,
                    'attributes' => is_string($it->item_attributes) ? json_decode($it->item_attributes, true) : $it->item_attributes
                ];
            }),
            'billing_address' => $order->billing_address_id ? \App\Models\Address::find($order->billing_address_id) : null,
            // Attach most recent payment record if exists
            'payment' => (function() use ($order) {
                try {
                    $p = \App\Models\Payment::where('order_id', $order->order_id)->orderBy('created_at', 'desc')->first();
                    if (!$p) return null;
                    return [
                        'payment_id' => $p->payment_id,
                        'order_id' => $p->order_id,
                        'user_id' => $p->user_id,
                        'payment_gateway' => $p->payment_gateway,
                        'gateway_payment_id' => $p->gateway_payment_id,
                        'amount' => $p->amount,
                        'currency' => $p->currency,
                        'status' => $p->status,
                        'is_captured' => (bool) $p->is_captured,
                        'method_detail' => $p->method_detail,
                        'created_at' => $p->created_at,
                    ];
                } catch (\Exception $e) {
                    return null;
                }
            })(),
        ];

        return response()->json($payload, 200);
    }

    // Allow attaching existing address IDs to an order (user must own the order and the addresses)
    public function updateAddresses(Request $request, $id)
    {
        $user = $request->user();
        if (!$user) return response()->json(['message' => 'Unauthenticated'], 401);

        $order = Order::where('user_id', $user->id)->where('order_id', $id)->first();
        if (!$order) return response()->json(['message' => 'Order not found'], 404);

        $data = $request->validate([
            'shipping_address_id' => 'nullable|integer|exists:addresses,address_id',
            'billing_address_id' => 'nullable|integer|exists:addresses,address_id',
            'copy_billing_to_shipping' => 'nullable|boolean',
        ]);

        // Ensure the addresses belong to the user
        if (!empty($data['shipping_address_id'])) {
            $a = \App\Models\Address::where('address_id', $data['shipping_address_id'])->where('user_id', $user->id)->first();
            if (!$a) return response()->json(['message' => 'Invalid shipping address'], 403);
            $order->shipping_address_id = $a->address_id;
        }
        if (!empty($data['billing_address_id'])) {
            $a = \App\Models\Address::where('address_id', $data['billing_address_id'])->where('user_id', $user->id)->first();
            if (!$a) return response()->json(['message' => 'Invalid billing address'], 403);
            $order->billing_address_id = $a->address_id;
        }

        // If requested, copy billing to shipping (useful for 'same as billing' checkbox)
        if (!empty($data['copy_billing_to_shipping']) && !empty($data['billing_address_id'])) {
            $order->shipping_address_id = $data['billing_address_id'];
        }

        $order->save();

        // return updated order payload (reuse show)
        return $this->show($request, $id);
    }
}
