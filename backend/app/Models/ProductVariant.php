<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ProductVariant extends Model
{
    use HasFactory;

    protected $primaryKey = 'variant_id';
    protected $fillable = ['product_id','sku','price','stock','discount_type','discount_value','tax_rate'];

    public function product()
    {
        return $this->belongsTo(Product::class,'product_id','product_id');
    }

    public function attributes()
    {
        return $this->hasMany(VariantAttributeValue::class,'variant_id','variant_id');
    }

    public function images()
    {
        return $this->hasMany(ProductImage::class,'variant_id','variant_id');
    }
}
