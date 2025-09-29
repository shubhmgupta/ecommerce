<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class AttributeDefinition extends Model
{
    use HasFactory;

    protected $primaryKey = 'attribute_id';
    protected $fillable = ['name','display_name','data_type','is_required','sort_order'];
    public const UPDATED_AT = null;

    public function values()
    {
        return $this->hasMany(AttributeValue::class,'attribute_id','attribute_id');
    }
}
