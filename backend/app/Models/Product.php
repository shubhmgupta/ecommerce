<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    use HasFactory;

    protected $primaryKey = 'product_id';
    protected $fillable = ['category_id','name','slug','description','brand','base_price','tax_rate'];

    public function category()
    {
        return $this->belongsTo(Category::class,'category_id','category_id');
    }

    public function variants()
    {
        return $this->hasMany(ProductVariant::class,'product_id','product_id');
    }

    public function images()
    {
        return $this->hasMany(ProductImage::class,'product_id','product_id');
    }

    public function attributes()
    {
        return $this->belongsToMany(\App\Models\AttributeDefinition::class,'product_attributes','product_id','attribute_id','product_id','attribute_id')
            ->withPivot(['sort_order','is_variant_identifier'])
            ->orderBy('pivot_sort_order');
    }
}
