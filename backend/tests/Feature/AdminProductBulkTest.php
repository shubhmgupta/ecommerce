<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

class AdminProductBulkTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_product_with_variants_images_and_attributes()
    {
        $admin = User::create(['name'=>'Admin','email'=>'admin-bulk@example.com','password'=>bcrypt('secret'),'role'=>'admin']);
        Sanctum::actingAs($admin, ['*']);

        // Create an attribute definition to reference
        $attr = \App\Models\AttributeDefinition::create(['name'=>'color','display_name'=>'Color','data_type'=>'option']);

        $payload = [
            'product' => [
                'category_id' => \App\Models\Category::create(['name'=>'Cat','slug'=>'cat-1'])->category_id,
                'name' => 'Bulk Product',
                'slug' => 'bulk-product-1',
                'description' => 'A product with variants',
                'brand' => 'Acme',
                'base_price' => 100
            ],
            'product_attributes' => [ ['attribute_id' => $attr->attribute_id] ],
            'variants' => [
                ['sku' => 'BP-SKU-1','price'=>110,'stock'=>5,'attributes'=>[ $attr->attribute_id => 'red' ]],
                ['sku' => 'BP-SKU-2','price'=>120,'stock'=>3,'attributes'=>[ $attr->attribute_id => 'blue' ]]
            ],
            'images' => [
                ['image_url' => 'https://example.com/p1.jpg','is_primary'=>true,'variant_sku'=>'BP-SKU-1'],
                ['image_url' => 'https://example.com/p2.jpg','is_primary'=>false,'variant_sku'=>'BP-SKU-2']
            ]
        ];

        $resp = $this->postJson('/api/admin/products/full', $payload);
        $resp->assertStatus(201)->assertJsonFragment(['name'=>'Bulk Product']);

        $this->assertDatabaseHas('products',['slug'=>'bulk-product-1']);
        $this->assertDatabaseHas('product_variants',['sku'=>'BP-SKU-1']);
        $this->assertDatabaseHas('product_images',['image_url'=>'https://example.com/p1.jpg']);
        $this->assertDatabaseHas('variant_attribute_values',['value'=>'red']);
    }
}
