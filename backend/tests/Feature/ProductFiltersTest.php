<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\AttributeDefinition;
use App\Models\VariantAttributeValue;

class ProductFiltersTest extends TestCase
{
    use RefreshDatabase;

    public function setUp(): void
    {
        parent::setUp();
    }

    public function test_filters_by_category_and_search_and_price_and_attribute()
    {
        $cat1 = \App\Models\Category::create(['name'=>'C1','slug'=>'c1']);
        $cat2 = \App\Models\Category::create(['name'=>'C2','slug'=>'c2']);

        // attribute
        $attr = AttributeDefinition::create(['name'=>'color','display_name'=>'Color','data_type'=>'option']);

        // product A in cat1
        $pa = Product::create(['category_id'=>$cat1->category_id,'name'=>'Red Shirt','slug'=>'red-shirt','base_price'=>50]);
        $va1 = $pa->variants()->create(['sku'=>'RS1','price'=>60,'stock'=>10]);
        VariantAttributeValue::create(['variant_id'=>$va1->variant_id,'attribute_id'=>$attr->attribute_id,'value'=>'red']);

        // product B in cat1
        $pb = Product::create(['category_id'=>$cat1->category_id,'name'=>'Blue Shirt','slug'=>'blue-shirt','base_price'=>70]);
        $vb1 = $pb->variants()->create(['sku'=>'BS1','price'=>80,'stock'=>5]);
        VariantAttributeValue::create(['variant_id'=>$vb1->variant_id,'attribute_id'=>$attr->attribute_id,'value'=>'blue']);

        // product C in cat2
        $pc = Product::create(['category_id'=>$cat2->category_id,'name'=>'Green Hat','slug'=>'green-hat','base_price'=>30]);

        // filter by category_id = cat1
        $resp = $this->getJson('/api/products?category_id='.$cat1->category_id);
        $resp->assertStatus(200)->assertJsonFragment(['name'=>'Red Shirt'])->assertJsonFragment(['name'=>'Blue Shirt']);

        // search for 'Red'
        $resp = $this->getJson('/api/products?search=Red');
        $resp->assertStatus(200)->assertJsonFragment(['name'=>'Red Shirt'])->assertJsonMissing(['name'=>'Blue Shirt']);

        // price range (min 65) should return Blue Shirt (variant price 80) and exclude Red Shirt
        $resp = $this->getJson('/api/products?min_price=65');
        $resp->assertStatus(200)->assertJsonFragment(['name'=>'Blue Shirt'])->assertJsonMissing(['name'=>'Red Shirt']);

        // attribute filter attr_{id}=red
        $resp = $this->getJson('/api/products?attr_'.$attr->attribute_id.'=red');
        $resp->assertStatus(200)->assertJsonFragment(['name'=>'Red Shirt'])->assertJsonMissing(['name'=>'Blue Shirt']);
    }
}
