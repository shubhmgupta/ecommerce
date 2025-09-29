<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use App\Models\User;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Address;
use App\Models\InventoryTransaction;
use Laravel\Sanctum\Sanctum;

class CheckoutFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_cart_to_checkout_creates_order_and_decrements_inventory()
    {
        // create user and signin
        $user = User::create(['name'=>'Bob','email'=>'bob@example.com','password'=>bcrypt('secret')]);
        Sanctum::actingAs($user, ['*']);

        $cat = Category::create(['name'=>'Test','slug'=>'test']);
        $product = Product::create(['category_id'=>$cat->category_id,'name'=>'Prod','slug'=>'prod','base_price'=>100]);
        $variant = ProductVariant::create(['product_id'=>$product->product_id,'sku'=>'SKU1','price'=>90,'stock'=>5]);

        $address = Address::create(['user_id'=>$user->id,'recipient_name'=>'Bob','country'=>'India','state'=>'X','city'=>'Y','postal_code'=>'12345','address_line1'=>'Addr']);

        // add to cart
        $this->postJson('/api/cart/items', ['product_id'=>$product->product_id,'variant_id'=>$variant->variant_id,'qty'=>2])
            ->assertStatus(201);

        // checkout
        $resp = $this->postJson('/api/checkout', ['shipping_address_id'=>$address->address_id,'payment_method'=>'cod']);
        $resp->assertStatus(201)->assertJsonStructure(['order','payment']);

        // variant stock decremented
        $this->assertDatabaseHas('product_variants',['variant_id'=>$variant->variant_id,'stock'=>3]);

        // inventory transaction recorded
        $this->assertDatabaseHas('inventory_transactions',['product_id'=>$product->product_id,'variant_id'=>$variant->variant_id,'change_qty'=>-2,'reason'=>'order']);

        // cart items cleared
        $this->assertDatabaseMissing('cart_items',['product_id'=>$product->product_id]);
    }
}
