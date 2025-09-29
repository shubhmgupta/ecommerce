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
                    if (!empty($it->item_attributes)) {
                        try {
                            $attrs = is_string($it->item_attributes) ? json_decode($it->item_attributes, true) : $it->item_attributes;
                            if (is_array($attrs)) {
                                $variantLabel = $attrs['variant_label'] ?? $attrs['title'] ?? ($attrs['variant'] ?? null);
                            }
                        } catch(\Exception $_) { }
                    }
                    // fallback: if item has variant_id and product has variants, try to find variant title
                    $variantId = $it->variant_id ?? null;
                    $variantTax = null;
                    if (!$variantLabel && !empty($variantId) && $it->product && $it->product->variants) {
                        try {
                            $found = $it->product->variants->firstWhere('variant_id', $variantId);
                            if ($found) {
                                $variantLabel = $found->title ?? $found->name ?? null;
                                $variantTax = $found->tax_rate ?? null;
                            }
                        } catch(\Exception $_) {}
                    }
                    // determine tax_rate: prefer explicit item tax_rate, then variant tax_rate, then product tax_rate
                    $taxRate = isset($it->tax_rate) ? $it->tax_rate : ($variantTax ?? ($it->product->tax_rate ?? null));

                    return [
                        'product_name' => $it->product_name ?? $it->name ?? null,
                        'qty' => $it->qty ?? $it->quantity ?? 1,
                        'price' => $it->price ?? $it->price_at_add ?? null,
                        'image' => $image,
                        'variant_label' => $variantLabel,
                        'variant_id' => $variantId,
                        'tax_rate' => isset($taxRate) ? $taxRate : null,
                        'tax_amount' => isset($it->tax_amount) ? $it->tax_amount : null,
                    ];
                })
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
                if (!empty($it->item_attributes)) {
                    try {
                        $attrs = is_string($it->item_attributes) ? json_decode($it->item_attributes, true) : $it->item_attributes;
                        if (is_array($attrs)) {
                            $variantLabel = $attrs['variant_label'] ?? $attrs['title'] ?? ($attrs['variant'] ?? null);
                        }
                    } catch(\Exception $_) {}
                }
                $variantId = $it->variant_id ?? null;
                $variantTax = null;
                if (!$variantLabel && !empty($variantId) && $it->product && $it->product->variants) {
                    $found = $it->product->variants->firstWhere('variant_id', $variantId);
                    if ($found) {
                        $variantLabel = $found->title ?? $found->name ?? null;
                        $variantTax = $found->tax_rate ?? null;
                    }
                }

                // determine tax rate: prefer stored item tax_rate, then variant tax_rate, then product tax_rate
                $rate = isset($it->tax_rate) ? $it->tax_rate : ($variantTax ?? ($it->product->tax_rate ?? null));

                return [
                    'product_name' => $it->product_name,
                    'qty' => $it->qty,
                    'price' => $it->unit_price ?? $it->price ?? $it->price_at_add ?? null,
                    'tax_rate' => isset($rate) ? $rate : null,
                    'tax_amount' => isset($it->tax_amount) ? $it->tax_amount : null,
                    'image' => $image,
                    'variant_label' => $variantLabel,
                    'variant_id' => $variantId,
                    'attributes' => is_string($it->item_attributes) ? json_decode($it->item_attributes, true) : $it->item_attributes
                ];
            })
        ];

        return response()->json($payload, 200);
    }
}
