<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Shipment extends Model
{
    use HasFactory;

    protected $primaryKey = 'shipment_id';
    protected $fillable = [
        'order_id', 'carrier', 'tracking_number', 'shipped_at', 'expected_delivery_date', 'delivered_at', 'status'
    ];

    public function order()
    {
        return $this->belongsTo(Order::class, 'order_id', 'order_id');
    }

    public function events()
    {
        return $this->hasMany(ShipmentEvent::class, 'shipment_id', 'shipment_id');
    }
}
