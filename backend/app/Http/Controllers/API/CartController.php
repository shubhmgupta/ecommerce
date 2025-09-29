<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Product;
use Illuminate\Support\Facades\Log;

class CartController extends Controller
{
    public function getCart(Request $request)
    {
        // prefer the framework-authenticated user, but if the route is public
        // the Authorization header (Sanctum token) may still be present —
        // fall back to the sanctum guard so bearer tokens are recognized
        $user = $request->user() ?? auth('sanctum')->user();
        // debug: record incoming auth/session info to help trace missing-session issues
        Log::debug('CartController@getCart incoming', [
            'auth_user' => $user ? $user->id : null,
            'authorization' => $request->header('authorization'),
            'x-session-id' => $request->header('X-Session-Id'),
            'ip' => $request->ip(),
        ]);
        $cart = null;
        if ($user) {
            $cart = Cart::firstOrCreate(['user_id'=>$user->id]);
        } else {
            // For guest we expect session_id header
            $session = $request->header('X-Session-Id');
            if (!$session) {
                Log::warning('CartController@getCart missing session id', ['headers' => $request->headers->all()]);
                return response()->json(['message'=>'Missing session id'],400);
            }
            $cart = Cart::firstOrCreate(['session_id'=>$session]);
        }
        // eager load product images so we can include a product_image URL in the response
        $cart->load('items.product.images','items.variant');

        // convert to array and annotate each item with a product_image (prefer primary image)
        $cartArr = $cart->toArray();
        if (!empty($cartArr['items']) && is_array($cartArr['items'])) {
            foreach ($cartArr['items'] as &$it) {
                $prodImages = $it['product']['images'] ?? null;
                $imgUrl = null;
                if (is_array($prodImages) && count($prodImages)) {
                    // try to find primary image first
                    $primary = null;
                    foreach ($prodImages as $pi) {
                        if (!empty($pi['is_primary']) && ($pi['is_primary'] === 1 || $pi['is_primary'] === true)) { $primary = $pi; break; }
                    }
                    $chosen = $primary ?? $prodImages[0];
                    $imgUrl = $chosen['image_url'] ?? ($chosen['url'] ?? null);
                }
                $it['product_image'] = $imgUrl;
                // determine stock quantity: prefer variant stock, fallback to product-level stock fields
                $stockQty = 0;
                if (!empty($it['variant'])) {
                    $v = $it['variant'];
                    if (isset($v['stock'])) $stockQty = (int)$v['stock'];
                    elseif (isset($v['inventory'])) $stockQty = (int)$v['inventory'];
                }
                if ($stockQty === 0 && !empty($it['product'])) {
                    $p = $it['product'];
                    if (isset($p['stock'])) $stockQty = (int)$p['stock'];
                    elseif (isset($p['inventory_qty'])) $stockQty = (int)$p['inventory_qty'];
                    elseif (isset($p['inventory'])) $stockQty = (int)$p['inventory'];
                    elseif (isset($p['qty'])) $stockQty = (int)$p['qty'];
                    elseif (isset($p['quantity'])) $stockQty = (int)$p['quantity'];
                }
                $it['stock_quantity'] = $stockQty;
            }
        }

        return response()->json($cartArr);
    }

    public function addItem(Request $request)
    {
        $user = $request->user() ?? auth('sanctum')->user();
        $session = $request->header('X-Session-Id');
        Log::debug('CartController@addItem incoming', [
            'auth_user' => $user ? $user->id : null,
            'authorization' => $request->header('authorization'),
            'x-session-id' => $session,
            'ip' => $request->ip(),
            'payload' => $request->all(),
        ]);
        $cart = null;
        if ($user) {
            $cart = Cart::firstOrCreate(['user_id'=>$user->id]);
        } else {
            if (!$session) return response()->json(['message'=>'Missing session id'],400);
            $cart = Cart::firstOrCreate(['session_id'=>$session]);
        }

        $data = $request->validate([
            'product_id' => 'required|integer|exists:products,product_id',
            'variant_id' => 'nullable|integer|exists:product_variants,variant_id',
            'qty' => 'required|integer|min:1',
            'attributes_json' => 'nullable',
        ]);

        $product = Product::findOrFail($data['product_id']);
        $price = $product->base_price;
        if (!empty($data['variant_id'])) {
            $variant = $product->variants()->where('variant_id',$data['variant_id'])->first();
            if ($variant) $price = $variant->price;
        }

        $item = $cart->items()->create([
            'product_id'=>$data['product_id'],
            'variant_id'=>$data['variant_id'] ?? null,
            'qty'=>$data['qty'],
            'price_at_add'=>$price,
            'attributes_json'=>$data['attributes_json'] ?? null,
        ]);
        // load product images so response can include a usable image URL
        $item->load('product.images','variant');
        $itemArr = $item->toArray();
        $prodImages = $itemArr['product']['images'] ?? null;
        $imgUrl = null;
        if (is_array($prodImages) && count($prodImages)) {
            $primary = null;
            foreach ($prodImages as $pi) {
                if (!empty($pi['is_primary']) && ($pi['is_primary'] === 1 || $pi['is_primary'] === true)) { $primary = $pi; break; }
            }
            $chosen = $primary ?? $prodImages[0];
            $imgUrl = $chosen['image_url'] ?? ($chosen['url'] ?? null);
        }
        $itemArr['product_image'] = $imgUrl;
        // annotate stock quantity for the created item (variant preferred)
        $stockQty = 0;
        if (!empty($itemArr['variant'])) {
            $v = $itemArr['variant'];
            if (isset($v['stock'])) $stockQty = (int)$v['stock'];
            elseif (isset($v['inventory'])) $stockQty = (int)$v['inventory'];
        }
        if ($stockQty === 0 && !empty($itemArr['product'])) {
            $p = $itemArr['product'];
            if (isset($p['stock'])) $stockQty = (int)$p['stock'];
            elseif (isset($p['inventory_qty'])) $stockQty = (int)$p['inventory_qty'];
            elseif (isset($p['inventory'])) $stockQty = (int)$p['inventory'];
            elseif (isset($p['qty'])) $stockQty = (int)$p['qty'];
            elseif (isset($p['quantity'])) $stockQty = (int)$p['quantity'];
        }
        $itemArr['stock_quantity'] = $stockQty;

        Log::info('CartController@addItem created', ['cart_id' => $cart->id ?? null, 'cart_item_id' => $itemArr['cart_item_id'] ?? $itemArr['id'] ?? null]);

        return response()->json($itemArr,201);
    }

    public function removeItem(Request $request,$itemId)
    {
        $user = $request->user() ?? auth('sanctum')->user();
        $session = $request->header('X-Session-Id');
        Log::debug('CartController@removeItem incoming', [
            'auth_user' => $user ? $user->id : null,
            'authorization' => $request->header('authorization'),
            'x-session-id' => $session,
            'ip' => $request->ip(),
            'itemId' => $itemId,
        ]);
        $cart = null;
        if ($user) {
            $cart = Cart::where('user_id',$user->id)->firstOrFail();
        } else {
            if (!$session) return response()->json(['message'=>'Missing session id'],400);
            $cart = Cart::where('session_id',$session)->firstOrFail();
        }

        $item = $cart->items()->where('cart_item_id',$itemId)->firstOrFail();
        $item->delete();
        return response()->json(['message'=>'removed']);
    }

    public function updateItem(Request $request, $itemId)
    {
        $user = $request->user() ?? auth('sanctum')->user();
        $session = $request->header('X-Session-Id');

        $cart = null;
        if ($user) {
            $cart = Cart::where('user_id',$user->id)->firstOrFail();
        } else {
            if (!$session) return response()->json(['message'=>'Missing session id'],400);
            $cart = Cart::where('session_id',$session)->firstOrFail();
        }

        $item = $cart->items()->where('cart_item_id',$itemId)->firstOrFail();

        $data = $request->validate([
            'qty' => 'required|integer|min:1'
        ]);

        $item->qty = $data['qty'];
        $item->save();

        // reload relations and annotate
        $item->load('product.images','variant');
        $itemArr = $item->toArray();
        $prodImages = $itemArr['product']['images'] ?? null;
        $imgUrl = null;
        if (is_array($prodImages) && count($prodImages)) {
            $primary = null;
            foreach ($prodImages as $pi) {
                if (!empty($pi['is_primary']) && ($pi['is_primary'] === 1 || $pi['is_primary'] === true)) { $primary = $pi; break; }
            }
            $chosen = $primary ?? $prodImages[0];
            $imgUrl = $chosen['image_url'] ?? ($chosen['url'] ?? null);
        }
        $itemArr['product_image'] = $imgUrl;

        // annotate stock
        $stockQty = 0;
        if (!empty($itemArr['variant'])) {
            $v = $itemArr['variant'];
            if (isset($v['stock'])) $stockQty = (int)$v['stock'];
            elseif (isset($v['inventory'])) $stockQty = (int)$v['inventory'];
        }
        if ($stockQty === 0 && !empty($itemArr['product'])) {
            $p = $itemArr['product'];
            if (isset($p['stock'])) $stockQty = (int)$p['stock'];
            elseif (isset($p['inventory_qty'])) $stockQty = (int)$p['inventory_qty'];
            elseif (isset($p['inventory'])) $stockQty = (int)$p['inventory'];
            elseif (isset($p['qty'])) $stockQty = (int)$p['qty'];
            elseif (isset($p['quantity'])) $stockQty = (int)$p['quantity'];
        }
        $itemArr['stock_quantity'] = $stockQty;

        return response()->json($itemArr);
    }
}
