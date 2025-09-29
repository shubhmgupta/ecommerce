<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use App\Models\User;
use App\Models\Coupon;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Address;
use Laravel\Sanctum\Sanctum;

class CouponsTest extends TestCase
{
    use RefreshDatabase;

    public function test_apply_percentage_coupon_and_create_redemption()
    {
        $user = User::create(['name'=>'Alice','email'=>'alice-coupon@example.com','password'=>bcrypt('secret'),'role'=>'customer']);
        Sanctum::actingAs($user, ['*']);

        $product = Product::create(['category_id'=>\App\Models\Category::create(['name'=>'C','slug'=>'c'])->category_id,'name'=>'P','slug'=>'p','base_price'=>100]);
        $variant = $product->variants()->create(['sku'=>'P1','price'=>100,'stock'=>10]);

        $cart = Cart::create(['user_id'=>$user->id]);
        CartItem::create(['cart_id'=>$cart->cart_id,'product_id'=>$product->product_id,'variant_id'=>$variant->variant_id,'qty'=>1,'price_at_add'=>100]);

        $address = Address::create(['user_id'=>$user->id,'recipient_name'=>'A','phone'=>'123','country'=>'X','state'=>'Y','city'=>'Z','postal_code'=>'000','address_line1'=>'Addr']);

        $coupon = Coupon::create(['code'=>'OFF10','discount_type'=>'percentage','discount_value'=>10,'is_active'=>true,'valid_from'=>now()->subDay(),'valid_to'=>now()->addDay()]);

        $resp = $this->postJson('/api/checkout', ['shipping_address_id'=>$address->address_id,'payment_method'=>'cod','coupon_code'=>'OFF10']);
        $resp->assertStatus(201)->assertJsonStructure(['order','payment']);

        $this->assertDatabaseHas('coupon_redemptions',['coupon_id'=>$coupon->coupon_id]);
    }

    public function test_coupon_expired_and_min_order_restriction()
    {
        $user = User::create(['name'=>'Bob','email'=>'bob-coupon@example.com','password'=>bcrypt('secret'),'role'=>'customer']);
        Sanctum::actingAs($user, ['*']);

        $product = Product::create(['category_id'=>\App\Models\Category::create(['name'=>'C2','slug'=>'c2'])->category_id,'name'=>'P2','slug'=>'p2','base_price'=>50]);
        $variant = $product->variants()->create(['sku'=>'P2A','price'=>50,'stock'=>10]);

        $cart = Cart::create(['user_id'=>$user->id]);
        CartItem::create(['cart_id'=>$cart->cart_id,'product_id'=>$product->product_id,'variant_id'=>$variant->variant_id,'qty'=>1,'price_at_add'=>50]);

        $address = Address::create(['user_id'=>$user->id,'recipient_name'=>'B','phone'=>'321','country'=>'X','state'=>'Y','city'=>'Z','postal_code'=>'111','address_line1'=>'Addr']);

        $expired = Coupon::create(['code'=>'OLD','discount_type'=>'flat','discount_value'=>10,'is_active'=>true,'valid_from'=>now()->subDays(10),'valid_to'=>now()->subDays(5)]);
        $mincoupon = Coupon::create(['code'=>'MIN100','discount_type'=>'flat','discount_value'=>20,'is_active'=>true,'min_order_amount'=>100]);

        $this->postJson('/api/checkout', ['shipping_address_id'=>$address->address_id,'payment_method'=>'cod','coupon_code'=>'OLD'])->assertStatus(400);
        $this->postJson('/api/checkout', ['shipping_address_id'=>$address->address_id,'payment_method'=>'cod','coupon_code'=>'MIN100'])->assertStatus(400);
    }
}
