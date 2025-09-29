<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Wishlist extends Model
{
    use HasFactory;

    protected $table = 'wishlists';
    protected $primaryKey = 'wishlist_id';
    protected $fillable = ['user_id','created_at'];
    public $timestamps = false;

    protected $casts = [
        'created_at' => 'datetime',
    ];
}
