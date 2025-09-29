<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use App\Models\Category;
use App\Models\Product;

class ProductTest extends TestCase
{
    use RefreshDatabase;

    public function test_products_index_and_show()
    {
        $cat = Category::create(['name'=>'Sample','slug'=>'sample']);
        $product = Product::create(['category_id'=>$cat->category_id,'name'=>'P','slug'=>'p','base_price'=>10]);

        $this->getJson('/api/products')->assertStatus(200)->assertJsonFragment(['name'=>'P']);
        $this->getJson('/api/products/'.$product->product_id)->assertStatus(200)->assertJsonFragment(['name'=>'P']);
    }
}
