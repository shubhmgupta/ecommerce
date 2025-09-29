<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TaxRate extends Model
{
    use HasFactory;

    protected $table = 'tax_rates';
    protected $primaryKey = 'tax_id';
    protected $fillable = ['name','rate','created_at'];
    public $timestamps = false;

    protected $casts = [
        'rate' => 'decimal:2',
        'created_at' => 'datetime',
    ];
}
