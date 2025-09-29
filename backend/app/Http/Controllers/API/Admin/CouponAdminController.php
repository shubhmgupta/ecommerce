<?php

namespace App\Http\Controllers\API\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Coupon;
use Carbon\Carbon;
use Illuminate\Support\Facades\Log;
use Laravel\Sanctum\PersonalAccessToken;

class CouponAdminController extends Controller
{
    public function index()
    {
        return response()->json(Coupon::orderBy('created_at','desc')->paginate(25));
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'code'=>'required|string|unique:coupons,code',
            'description'=>'nullable|string',
            'discount_type'=>'required|in:percentage,flat',
            'discount_value'=>'required|numeric',
            'max_discount_amount'=>'nullable|numeric',
            'min_order_amount'=>'nullable|numeric',
            'usage_limit'=>'nullable|integer',
            'usage_per_user'=>'nullable|integer',
            'valid_from'=>'nullable|date',
            'valid_to'=>'nullable|date',
            'is_active'=>'nullable|boolean',
        ]);
        // Convert admin-supplied local datetimes to UTC before saving.
        // Use application timezone as the source timezone (admins likely use app timezone)
        $appTz = config('app.timezone') ?? 'UTC';
        if (!empty($data['valid_from'])) {
            try {
                // support both 'Y-m-d H:i:s' and ISO formats
                $dt = Carbon::createFromFormat('Y-m-d H:i:s', $data['valid_from'], $appTz);
                if (!$dt) $dt = Carbon::parse($data['valid_from'], $appTz);
                $data['valid_from'] = $dt->utc();
            } catch (\Exception $e) {
                // fallback: let Eloquent/DB attempt to parse; don't block creation
            }
        }
        if (!empty($data['valid_to'])) {
            try {
                $dt = Carbon::createFromFormat('Y-m-d H:i:s', $data['valid_to'], $appTz);
                if (!$dt) $dt = Carbon::parse($data['valid_to'], $appTz);
                $data['valid_to'] = $dt->utc();
            } catch (\Exception $e) {
            }
        }

        $coupon = Coupon::create($data);
        return response()->json($coupon,201);
    }

    public function show($id)
    {
        // Allow fetching by numeric id or by coupon code string. The public
        // route uses the same controller method so support both forms.
        $coupon = Coupon::where('coupon_id', $id)->orWhere('code', $id)->first();
        if (!$coupon) {
            return response()->json(['message' => 'Not found'], 404);
        }

        // Normalize payload: return a consistent wrapper and ISO8601 timestamps
        $payload = $coupon->toArray();
        if ($coupon->valid_from) $payload['valid_from'] = $coupon->valid_from->toIso8601String();
        if ($coupon->valid_to) $payload['valid_to'] = $coupon->valid_to->toIso8601String();
        $payload['is_active'] = (bool) ($coupon->is_active ?? false);

    // Redemption metadata
    $payload['usage_limit_remaining'] = $coupon->remainingUses();

    // If request has an authenticated user, include per-user remaining
    $user = request()->user();
    $payload['usage_per_user_remaining'] = $user ? $coupon->remainingUsesForUser($user->id) : null;
    $payload['already_used_by_user'] = $user ? ($coupon->remainingUsesForUser($user->id) === 0) : false;

    // Full validation summary for this request (authoritative server-side checks)
    $validation = $coupon->canBeUsedBy($user);
    $payload['validation'] = $validation;
    $payload['is_usable_for_request'] = $validation['ok'];

        return response()->json(['data' => $payload]);
    }

    /**
     * Validate coupon for current request/user. Accepts optional subtotal as query param.
     * Returns structured validation and remaining counts.
     */
    public function validateCoupon(Request $request, $id)
    {
        $coupon = Coupon::where('coupon_id', $id)->orWhere('code', $id)->first();
        if (!$coupon) return response()->json(['message' => 'Not found'], 404);

        $user = $request->user();
        // If no user resolved via middleware, attempt to resolve a Sanctum personal access
        // token from the Authorization header so public validate endpoint can still
        // perform per-user checks when clients send a Bearer token directly.
        if (!$user) {
            try {
                $authHeader = $request->header('Authorization') ?? $request->header('authorization');
                if ($authHeader && is_string($authHeader) && str_starts_with(trim($authHeader), 'Bearer ')) {
                    $token = trim(substr($authHeader, 7));
                    if ($token) {
                        $pat = PersonalAccessToken::findToken($token);
                        if ($pat && $pat->tokenable) {
                            $user = $pat->tokenable;
                        }
                    }
                }
            } catch (\Exception $e) {
                // ignore and continue unauthenticated
            }
        }
        $subtotal = $request->query('subtotal', null);
        if (!is_null($subtotal)) {
            // coerce numeric string to number
            $subtotal = is_numeric($subtotal) ? floatval($subtotal) : null;
        }

        $validation = $coupon->canBeUsedBy($user, $subtotal);
    // compute a discount preview only when the coupon is valid for the request and subtotal provided
        $discountAmount = null;
        if ($validation['ok'] && !is_null($subtotal)) {
            if ($coupon->discount_type === 'percentage') {
                $raw = ($subtotal * (floatval($coupon->discount_value) / 100.0));
            } else {
                $raw = floatval($coupon->discount_value);
            }
            if (!is_null($coupon->max_discount_amount)) {
                $raw = min($raw, floatval($coupon->max_discount_amount));
            }
            // round to 2 decimals
            $discountAmount = round($raw, 2);
        }

        // Debug log to help trace validation calls (remove in production)
        try { Log::debug('coupon.validate', ['user_id' => $user ? $user->id : null, 'code' => $coupon->code, 'subtotal' => $subtotal, 'validation' => $validation, 'usage_per_user_remaining' => $coupon->remainingUsesForUser($user?->id)]); } catch (\Exception $e) {}

        $payload = [
            'coupon_id' => $coupon->coupon_id,
            'code' => $coupon->code,
            'usage_limit_remaining' => $coupon->remainingUses(),
            'usage_per_user_remaining' => $user ? $coupon->remainingUsesForUser($user->id) : null,
            'validation' => $validation,
            'validation_message' => $validation['message'] ?? null,
            'already_used_by_user' => ($user ? ($coupon->remainingUsesForUser($user->id) === 0) : false),
            'discount_amount' => $discountAmount
        ];

        // If coupon is not valid for this request, return 400 so clients treat it as an error
        if (!empty($payload['validation']) && isset($payload['validation']['ok']) && $payload['validation']['ok'] === false) {
            return response()->json(['message' => $payload['validation_message'] ?? 'Coupon not usable', 'validation' => $payload['validation'], 'data' => $payload], 400);
        }

        // If already used by user, return 400 as well
        if (!empty($payload['already_used_by_user']) && $payload['already_used_by_user'] === true) {
            return response()->json(['message' => $payload['validation_message'] ?? 'You have already used this coupon', 'validation' => $payload['validation'], 'data' => $payload], 400);
        }

        return response()->json(['data' => $payload]);
    }

    public function update(Request $request,$id)
    {
        $coupon = Coupon::findOrFail($id);
        $data = $request->validate([
            'description'=>'nullable|string',
            'discount_type'=>'nullable|in:percentage,flat',
            'discount_value'=>'nullable|numeric',
            'max_discount_amount'=>'nullable|numeric',
            'min_order_amount'=>'nullable|numeric',
            'usage_limit'=>'nullable|integer',
            'usage_per_user'=>'nullable|integer',
            'valid_from'=>'nullable|date',
            'valid_to'=>'nullable|date',
            'is_active'=>'nullable|boolean',
        ]);
        // Convert any provided datetimes to UTC before updating
        $appTz = config('app.timezone') ?? 'UTC';
        if (!empty($data['valid_from'])) {
            try {
                $dt = Carbon::createFromFormat('Y-m-d H:i:s', $data['valid_from'], $appTz);
                if (!$dt) $dt = Carbon::parse($data['valid_from'], $appTz);
                $data['valid_from'] = $dt->utc();
            } catch (\Exception $e) {
            }
        }
        if (!empty($data['valid_to'])) {
            try {
                $dt = Carbon::createFromFormat('Y-m-d H:i:s', $data['valid_to'], $appTz);
                if (!$dt) $dt = Carbon::parse($data['valid_to'], $appTz);
                $data['valid_to'] = $dt->utc();
            } catch (\Exception $e) {
            }
        }

        $coupon->update($data);
        return response()->json($coupon);
    }

    public function destroy($id)
    {
        Coupon::findOrFail($id)->delete();
        return response()->json(['message'=>'deleted']);
    }
}
