<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ProductImage extends Model
{
    use HasFactory;

    protected $primaryKey = 'image_id';
    public $timestamps = true;
    protected $fillable = ['product_id','variant_id','image_url','is_primary'];
    public const UPDATED_AT = null;
}
