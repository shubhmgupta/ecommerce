<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CouponRedemption extends Model
{
    use HasFactory;

    protected $primaryKey = 'redemption_id';
    protected $fillable = ['coupon_id','order_id','user_id','redeemed_at'];
    // The coupon_redemptions table in the imported schema does not have
    // the default Eloquent timestamp columns (created_at/updated_at),
    // so disable automatic timestamps for this model.
    public $timestamps = false;
}
