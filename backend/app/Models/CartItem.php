<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CartItem extends Model
{
    use HasFactory;

    protected $primaryKey = 'cart_item_id';
    protected $fillable = ['cart_id','product_id','variant_id','qty','price_at_add','attributes_json'];

    public function product()
    {
        return $this->belongsTo(Product::class,'product_id','product_id');
    }

    public function variant()
    {
        return $this->belongsTo(ProductVariant::class,'variant_id','variant_id');
    }
}
