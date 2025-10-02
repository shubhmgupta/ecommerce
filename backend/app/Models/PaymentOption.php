<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PaymentOption extends Model
{
    use HasFactory;

    protected $fillable = [
        'key',
        'name',
        'type',
        'description',
        'icon',
        'is_enabled',
        'sort_order',
        'gateway_config',
        'supported_methods',
        'min_amount',
        'max_amount',
        'supported_currencies',
        'supports_refund',
        'supports_partial_refund',
        'display_config',
        'instructions'
    ];

    protected $casts = [
        'is_enabled' => 'boolean',
        'gateway_config' => 'array',
        'supported_methods' => 'array',
        'supported_currencies' => 'array',
        'supports_refund' => 'boolean',
        'supports_partial_refund' => 'boolean',
        'display_config' => 'array',
        'min_amount' => 'decimal:2',
        'max_amount' => 'decimal:2'
    ];

    protected $hidden = [
        'gateway_config' // Hide sensitive configuration
    ];

    // Scopes
    public function scopeEnabled($query)
    {
        return $query->where('is_enabled', true);
    }

    public function scopeOrdered($query)
    {
        return $query->orderBy('sort_order', 'asc');
    }

    public function scopeByType($query, $type)
    {
        return $query->where('type', $type);
    }

    public function scopeGateways($query)
    {
        return $query->where('type', 'gateway');
    }

    public function scopeMethods($query)
    {
        return $query->where('type', 'method');
    }

    // Accessors
    public function getConfigAttribute()
    {
        // Return safe configuration without sensitive data
        $config = $this->gateway_config ?? [];
        
        // Remove sensitive keys
        $sensitiveKeys = ['api_key', 'secret_key', 'private_key', 'webhook_secret'];
        foreach ($sensitiveKeys as $key) {
            unset($config[$key]);
        }
        
        return $config;
    }

    // Methods
    public function enable()
    {
        $this->update(['is_enabled' => true]);
    }

    public function disable()
    {
        $this->update(['is_enabled' => false]);
    }

    public function isAmountSupported($amount)
    {
        if ($this->min_amount && $amount < $this->min_amount) {
            return false;
        }
        
        if ($this->max_amount && $amount > $this->max_amount) {
            return false;
        }
        
        return true;
    }

    public function isCurrencySupported($currency = 'INR')
    {
        if (!$this->supported_currencies) {
            return true; // If no restriction, support all
        }
        
        return in_array($currency, $this->supported_currencies);
    }

    public function supportsMethod($method)
    {
        if (!$this->supported_methods) {
            return true; // If no restriction, support all
        }
        
        return in_array($method, $this->supported_methods);
    }
}
