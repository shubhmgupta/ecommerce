<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Coupon extends Model
{
    use HasFactory;

    protected $primaryKey = 'coupon_id';
    protected $fillable = ['code','description','discount_type','discount_value','max_discount_amount','min_order_amount','usage_limit','usage_per_user','valid_from','valid_to','is_active'];
    public const UPDATED_AT = null;
}
