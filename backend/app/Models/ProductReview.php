<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ProductReview extends Model
{
    use HasFactory;

    protected $table = 'product_reviews';
    protected $primaryKey = 'review_id';
    protected $fillable = ['product_id','variant_id','user_id','rating','title','body','status','created_at'];
    public $timestamps = false;

    protected $casts = [
        'rating' => 'integer',
        'created_at' => 'datetime',
    ];
}
