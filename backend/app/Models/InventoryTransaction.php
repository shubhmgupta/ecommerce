<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class InventoryTransaction extends Model
{
    use HasFactory;

    protected $primaryKey = 'inventory_id';
    protected $fillable = ['product_id','variant_id','change_qty','reason','related_id'];
    public $timestamps = false; // schema only had created_at, but we can keep default if needed
}
