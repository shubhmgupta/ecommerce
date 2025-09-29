<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Coupon extends Model
{
    use HasFactory;

    protected $primaryKey = 'coupon_id';
    protected $fillable = ['code','description','discount_type','discount_value','max_discount_amount','min_order_amount','usage_limit','usage_per_user','valid_from','valid_to','is_active'];
    public const UPDATED_AT = null;

    // Ensure date fields are cast to DateTime/Carbon and booleans are typed
    protected $casts = [
        'valid_from' => 'datetime',
        'valid_to' => 'datetime',
        'is_active' => 'boolean',
    ];

    /**
     * Return total remaining uses for this coupon (null = unlimited)
     */
    public function remainingUses()
    {
        if (is_null($this->usage_limit)) return null;
        $used = \App\Models\CouponRedemption::where('coupon_id', $this->coupon_id)->count();
        return max(0, $this->usage_limit - $used);
    }

    /**
     * Return remaining uses for a specific user (null = unlimited)
     */
    public function remainingUsesForUser($userId)
    {
        if (is_null($this->usage_per_user)) return null;
        $used = \App\Models\CouponRedemption::where('coupon_id', $this->coupon_id)->where('user_id', $userId)->count();
        return max(0, $this->usage_per_user - $used);
    }

    /**
     * Return whether coupon is currently valid based on active flag and time window
     */
    public function isCurrentlyValid()
    {
        if (! ($this->is_active ?? false)) return false;
        $now = now()->utc();
        $from = $this->valid_from ? $this->valid_from->copy()->utc() : null;
        $to = $this->valid_to ? $this->valid_to->copy()->utc() : null;
        if ($from && $now->lt($from)) return false;
        if ($to && $now->gt($to)) return false;
        return true;
    }

    /**
     * Validate coupon use for an optional user and optional subtotal.
     * Returns array: ['ok'=>bool,'message'=>string|null,'code'=>string|null]
     */
    public function canBeUsedBy($user = null, $subtotal = null)
    {
        $now = now()->utc();
        $from = $this->valid_from ? $this->valid_from->copy()->utc() : null;
        $to = $this->valid_to ? $this->valid_to->copy()->utc() : null;
        // 1) Time window checks (not yet valid / expired)
        if ($from && $now->lt($from)) {
            return ['ok'=>false,'message'=>'Coupon not yet valid','code'=>'not_yet_valid','valid_from'=>$from->toIso8601String(),'now'=>$now->toIso8601String()];
        }
        if ($to && $now->gt($to)) {
            return ['ok'=>false,'message'=>'Coupon expired','code'=>'expired','valid_to'=>$to->toIso8601String(),'now'=>$now->toIso8601String()];
        }
        // 2) Active flag
        if (! ($this->is_active ?? false)) {
            return ['ok'=>false,'message'=>'Coupon is not active','code'=>'inactive'];
        }
        // 3) Minimum order amount
        if (!is_null($this->min_order_amount) && !is_null($subtotal) && $subtotal < $this->min_order_amount) {
            return ['ok'=>false,'message'=>'Order does not meet coupon minimum','code'=>'min_order_not_met','min_order_amount'=>$this->min_order_amount];
        }
        // 4) Global usage limit
        $remaining = $this->remainingUses();
        if (!is_null($remaining) && $remaining <= 0) {
            return ['ok'=>false,'message'=>'Coupon usage limit reached','code'=>'usage_limit_reached','usage_limit'=>$this->usage_limit];
        }
        // 5) Per-user usage limit
        if ($user) {
            $remainingUser = $this->remainingUsesForUser($user->id);
            if (!is_null($remainingUser) && $remainingUser <= 0) {
                return ['ok'=>false,'message'=>'You have already used this coupon the maximum allowed times','code'=>'usage_per_user_reached','usage_per_user'=>$this->usage_per_user];
            }
        }
        return ['ok'=>true,'message'=>null,'code'=>null];
    }
}
