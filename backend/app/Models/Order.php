<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Order extends Model
{
    use HasFactory;

    protected $primaryKey = 'order_id';
    protected $fillable = ['user_id','order_number','total_amount','subtotal','discount_amount','shipping_amount','tax_amount','grand_total','currency','payment_method','payment_status','order_status','shipping_address_id','billing_address_id','placed_at'];

    // The schema uses `placed_at` as the created timestamp and `updated_at` as updated.
    public const CREATED_AT = 'placed_at';
    public const UPDATED_AT = 'updated_at';

    public function items()
    {
        return $this->hasMany(OrderItem::class,'order_id','order_id');
    }

    public function payments()
    {
        return $this->hasMany(Payment::class, 'order_id', 'order_id');
    }

    public function payment()
    {
        return $this->hasOne(Payment::class, 'order_id', 'order_id')->latest();
    }

    public function user()
    {
        return $this->belongsTo(User::class, 'user_id');
    }
    
    public function shippingAddress()
    {
        return $this->belongsTo(Address::class, 'shipping_address_id', 'id');
    }
    
    public function billingAddress()
    {
        return $this->belongsTo(Address::class, 'billing_address_id', 'id');
    }

    // Add items count accessor for admin interface
    public function getItemsCountAttribute()
    {
        return $this->items()->count();
    }
}
