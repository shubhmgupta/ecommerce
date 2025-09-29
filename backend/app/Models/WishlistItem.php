<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class WishlistItem extends Model
{
    use HasFactory;

    protected $table = 'wishlist_items';
    protected $primaryKey = 'wishlist_item_id';
    protected $fillable = ['wishlist_id','product_id','variant_id','added_at'];
    public $timestamps = false;

    protected $casts = [
        'added_at' => 'datetime',
    ];
}
