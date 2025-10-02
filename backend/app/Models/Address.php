<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Address extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'type',
        'label',
        'first_name',
        'last_name',
        'full_name',
        'company',
        'phone',
        'country',
        'state',
        'city',
        'postal_code',
        'address_line_1',
        'address_line_2',
        'is_default'
    ];

    protected $casts = [
        'is_default' => 'boolean',
    ];

    // Relationship with User
    public function user()
    {
        return $this->belongsTo(User::class);
    }

    // Accessor to create full_name from first_name and last_name
    public function getFullNameAttribute()
    {
        if ($this->attributes['full_name']) {
            return $this->attributes['full_name'];
        }
        
        return trim($this->first_name . ' ' . $this->last_name);
    }

    // Mutator to set full_name when first_name or last_name changes
    public function setFirstNameAttribute($value)
    {
        $this->attributes['first_name'] = $value;
        $this->attributes['full_name'] = trim($value . ' ' . ($this->last_name ?? ''));
    }

    public function setLastNameAttribute($value)
    {
        $this->attributes['last_name'] = $value;
        $this->attributes['full_name'] = trim(($this->first_name ?? '') . ' ' . $value);
    }
}
