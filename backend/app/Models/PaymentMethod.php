<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class PaymentMethod extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'user_id',
        'type',
        'name',
        'card_type',
        'last_four',
        'expiry_month',
        'expiry_year',
        'cardholder_name',
        'upi_id',
        'bank_name',
        'account_number_masked',
        'account_holder_name',
        'ifsc_code',
        'wallet_provider',
        'wallet_identifier',
        'gateway_method_id',
        'gateway_metadata',
        'is_default',
        'is_verified',
        'is_active',
        'verified_at',
        'last_used_at'
    ];

    protected $casts = [
        'gateway_metadata' => 'array',
        'is_default' => 'boolean',
        'is_verified' => 'boolean',
        'is_active' => 'boolean',
        'verified_at' => 'datetime',
        'last_used_at' => 'datetime'
    ];

    protected $hidden = [
        'gateway_metadata' // Hide sensitive gateway data
    ];

    // Relationships
    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function payments()
    {
        return $this->hasMany(Payment::class, 'payment_method_id');
    }

    // Scopes
    public function scopeActive($query)
    {
        return $query->where('is_active', true);
    }

    public function scopeVerified($query)
    {
        return $query->where('is_verified', true);
    }

    public function scopeDefault($query)
    {
        return $query->where('is_default', true);
    }

    public function scopeForUser($query, $userId)
    {
        return $query->where('user_id', $userId);
    }

    public function scopeByType($query, $type)
    {
        return $query->where('type', $type);
    }

    // Accessors
    public function getDisplayNameAttribute()
    {
        if ($this->name) {
            return $this->name;
        }

        switch ($this->type) {
            case 'card':
                return ucfirst($this->card_type) . ' •••• ' . $this->last_four;
            case 'upi':
                return $this->upi_id;
            case 'netbanking':
                return $this->bank_name . ' ' . $this->account_number_masked;
            case 'wallet':
                return $this->wallet_provider . ' (' . $this->wallet_identifier . ')';
            default:
                return ucfirst($this->type);
        }
    }

    public function getIsExpiredAttribute()
    {
        if ($this->type !== 'card' || !$this->expiry_month || !$this->expiry_year) {
            return false;
        }

        $currentYear = date('Y');
        $currentMonth = date('m');
        
        if ($this->expiry_year < $currentYear) {
            return true;
        }
        
        if ($this->expiry_year == $currentYear && $this->expiry_month < $currentMonth) {
            return true;
        }
        
        return false;
    }

    // Methods
    public function setAsDefault()
    {
        // Remove default from other methods for this user
        static::where('user_id', $this->user_id)
            ->where('id', '!=', $this->id)
            ->update(['is_default' => false]);
        
        // Set this as default
        $this->update(['is_default' => true]);
    }

    public function markAsUsed()
    {
        $this->update(['last_used_at' => now()]);
    }

    public function verify()
    {
        $this->update([
            'is_verified' => true,
            'verified_at' => now()
        ]);
    }
}
