<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class OrderItem extends Model
{
    use HasFactory;

    protected $primaryKey = 'order_item_id';
    protected $fillable = ['order_id','product_id','variant_id','product_name','sku','qty','unit_price','total_price','tax_rate','tax_amount','item_attributes'];

    /**
     * Cast numeric tax fields to decimals for consistent JSON output
     */
    protected $casts = [
        'tax_rate' => 'decimal:2',
        'tax_amount' => 'decimal:2',
    ];

    // order_items table defines `created_at` and no `updated_at` - disable UPDATED_AT so Eloquent won't try to write it
    public const UPDATED_AT = null;

    public function product()
    {
        return $this->belongsTo(Product::class,'product_id','product_id');
    }
    
    public function variant()
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id', 'variant_id');
    }
}
