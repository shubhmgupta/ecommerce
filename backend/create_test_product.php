<?php

require_once 'vendor/autoload.php';

$app = require_once 'bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use App\Models\Product;
use App\Models\ProductVariant;

// Create product that is completely out of stock
$product = new Product();
$product->category_id = 3;
$product->name = 'iPhone 14 Pro';
$product->slug = 'iphone-14-pro';
$product->description = 'Premium smartphone with advanced features';
$product->brand = 'Apple';
$product->base_price = 999.00;
$product->tax_rate = 0.00;
$product->save();

echo "Created product: " . $product->name . " (ID: " . $product->product_id . ")\n";

// Create variants - all out of stock
$variant1 = new ProductVariant();
$variant1->product_id = $product->product_id;
$variant1->sku = 'IPHONE-14-PRO-BLACK-128GB';
$variant1->price = 999.00;
$variant1->tax_rate = 8.25;
$variant1->stock = 0;
$variant1->save();

$variant2 = new ProductVariant();
$variant2->product_id = $product->product_id;
$variant2->sku = 'IPHONE-14-PRO-WHITE-128GB';
$variant2->price = 999.00;
$variant2->tax_rate = 8.25;
$variant2->stock = 0;
$variant2->save();

echo "Created 2 variants, both with stock = 0\n";
echo "Test product ready for out_of_stock filter testing\n";