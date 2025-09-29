<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class VariantAttributeValue extends Model
{
    use HasFactory;

    public $incrementing = false;
    protected $primaryKey = null; // composite key in SQL
    protected $fillable = ['variant_id','attribute_id','value'];
    public $timestamps = false;

    public function attribute()
    {
        return $this->belongsTo(AttributeDefinition::class,'attribute_id','attribute_id');
    }
}
