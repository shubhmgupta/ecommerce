<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Address extends Model
{
    use HasFactory;

    protected $primaryKey = 'address_id';
    protected $fillable = ['user_id','label','recipient_name','phone','country','state','city','postal_code','address_line1','address_line2','is_default_shipping','is_default_billing'];
}
