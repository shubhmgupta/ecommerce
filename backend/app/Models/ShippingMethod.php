<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ShippingMethod extends Model
{
    use HasFactory;

    protected $table = 'shipping_methods';
    protected $primaryKey = 'shipping_method_id';
    protected $fillable = ['name','provider_code','min_days','max_days','price','active','created_at'];
    public $timestamps = false;

    protected $casts = [
        'price' => 'decimal:2',
        'active' => 'boolean',
        'created_at' => 'datetime',
    ];
}
