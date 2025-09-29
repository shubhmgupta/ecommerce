<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class AttributeValue extends Model
{
    use HasFactory;

    protected $primaryKey = 'value_id';
    protected $fillable = ['attribute_id','value','display_value','sort_order'];
    public const UPDATED_AT = null;

    public function attribute()
    {
        return $this->belongsTo(AttributeDefinition::class,'attribute_id','attribute_id');
    }
}
