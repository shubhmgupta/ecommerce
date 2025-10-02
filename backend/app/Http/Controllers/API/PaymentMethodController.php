<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\PaymentMethod;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Auth;

class PaymentMethodController extends Controller
{
    /**
     * Display a listing of the user's payment methods.
     */
    public function index(Request $request)
    {
        $user = $request->user();
        
        $methods = PaymentMethod::forUser($user->id)
            ->active()
            ->orderBy('is_default', 'desc')
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $methods->map(function ($method) {
                return [
                    'id' => $method->id,
                    'type' => $method->type,
                    'display_name' => $method->display_name,
                    'is_default' => $method->is_default,
                    'is_verified' => $method->is_verified,
                    'is_expired' => $method->is_expired,
                    'last_used_at' => $method->last_used_at,
                    'created_at' => $method->created_at,
                    // Type-specific data
                    'card_type' => $method->card_type,
                    'last_four' => $method->last_four,
                    'expiry_month' => $method->expiry_month,
                    'expiry_year' => $method->expiry_year,
                    'cardholder_name' => $method->cardholder_name,
                    'upi_id' => $method->upi_id,
                    'bank_name' => $method->bank_name,
                    'account_number_masked' => $method->account_number_masked,
                    'account_holder_name' => $method->account_holder_name,
                    'wallet_provider' => $method->wallet_provider,
                ];
            })
        ]);
    }

    /**
     * Store a newly created payment method.
     */
    public function store(Request $request)
    {
        $user = $request->user();
        
        $validator = Validator::make($request->all(), [
            'type' => 'required|in:card,upi,netbanking,wallet',
            'name' => 'nullable|string|max:100',
            'is_default' => 'boolean',
            
            // Card fields
            'card_number' => 'required_if:type,card|string|max:19',
            'expiry_month' => 'required_if:type,card|string|size:2',
            'expiry_year' => 'required_if:type,card|string|size:4',
            'cvv' => 'required_if:type,card|string|size:3,4',
            'cardholder_name' => 'required_if:type,card|string|max:100',
            
            // UPI fields
            'upi_id' => 'required_if:type,upi|string|max:100',
            
            // Net banking fields
            'account_number' => 'required_if:type,netbanking|string|max:20',
            'ifsc_code' => 'required_if:type,netbanking|string|size:11',
            'account_holder_name' => 'required_if:type,netbanking|string|max:100',
            
            // Wallet fields
            'wallet_provider' => 'required_if:type,wallet|string|max:50',
            'wallet_identifier' => 'required_if:type,wallet|string|max:100',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors()
            ], 422);
        }

        $data = [
            'user_id' => $user->id,
            'type' => $request->type,
            'name' => $request->name,
            'is_default' => $request->boolean('is_default', false),
            'is_active' => true,
        ];

        // Handle type-specific data
        switch ($request->type) {
            case 'card':
                $data = array_merge($data, [
                    'card_type' => $this->detectCardType($request->card_number),
                    'last_four' => substr($request->card_number, -4),
                    'expiry_month' => $request->expiry_month,
                    'expiry_year' => $request->expiry_year,
                    'cardholder_name' => $request->cardholder_name,
                ]);
                break;
                
            case 'upi':
                $data['upi_id'] = $request->upi_id;
                break;
                
            case 'netbanking':
                $data = array_merge($data, [
                    'bank_name' => $this->getBankName($request->ifsc_code),
                    'account_number_masked' => '****' . substr($request->account_number, -4),
                    'account_holder_name' => $request->account_holder_name,
                    'ifsc_code' => $request->ifsc_code,
                ]);
                break;
                
            case 'wallet':
                $data = array_merge($data, [
                    'wallet_provider' => $request->wallet_provider,
                    'wallet_identifier' => $request->wallet_identifier,
                ]);
                break;
        }

        $method = PaymentMethod::create($data);

        // Set as default if requested or if it's the first method
        if ($request->boolean('is_default') || !PaymentMethod::forUser($user->id)->where('id', '!=', $method->id)->exists()) {
            $method->setAsDefault();
        }

        return response()->json([
            'success' => true,
            'message' => 'Payment method added successfully',
            'data' => [
                'id' => $method->id,
                'type' => $method->type,
                'display_name' => $method->display_name,
                'is_default' => $method->is_default,
                'created_at' => $method->created_at,
            ]
        ], 201);
    }

    /**
     * Display the specified payment method.
     */
    public function show(Request $request, $id)
    {
        $user = $request->user();
        
        $method = PaymentMethod::forUser($user->id)->findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => $method
        ]);
    }

    /**
     * Update the specified payment method.
     */
    public function update(Request $request, $id)
    {
        $user = $request->user();
        
        $method = PaymentMethod::forUser($user->id)->findOrFail($id);
        
        $validator = Validator::make($request->all(), [
            'name' => 'nullable|string|max:100',
            'is_default' => 'boolean',
            'is_active' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors()
            ], 422);
        }

        $method->update($request->only(['name', 'is_active']));

        if ($request->boolean('is_default')) {
            $method->setAsDefault();
        }

        return response()->json([
            'success' => true,
            'message' => 'Payment method updated successfully',
            'data' => $method
        ]);
    }

    /**
     * Remove the specified payment method.
     */
    public function destroy(Request $request, $id)
    {
        $user = $request->user();
        
        $method = PaymentMethod::forUser($user->id)->findOrFail($id);
        
        // Don't allow deleting the only payment method
        $totalMethods = PaymentMethod::forUser($user->id)->active()->count();
        if ($totalMethods <= 1) {
            return response()->json([
                'success' => false,
                'message' => 'Cannot delete the only payment method'
            ], 422);
        }
        
        // If this was the default method, set another as default
        if ($method->is_default) {
            $newDefault = PaymentMethod::forUser($user->id)
                ->active()
                ->where('id', '!=', $method->id)
                ->first();
            
            if ($newDefault) {
                $newDefault->setAsDefault();
            }
        }

        $method->delete();

        return response()->json([
            'success' => true,
            'message' => 'Payment method deleted successfully'
        ]);
    }

    /**
     * Set a payment method as default.
     */
    public function setDefault(Request $request, $id)
    {
        $user = $request->user();
        
        $method = PaymentMethod::forUser($user->id)->findOrFail($id);
        
        $method->setAsDefault();

        return response()->json([
            'success' => true,
            'message' => 'Default payment method updated successfully'
        ]);
    }

    /**
     * Detect card type from card number.
     */
    private function detectCardType($cardNumber)
    {
        $cardNumber = preg_replace('/\D/', '', $cardNumber);
        
        if (preg_match('/^4/', $cardNumber)) {
            return 'visa';
        } elseif (preg_match('/^5[1-5]/', $cardNumber)) {
            return 'mastercard';
        } elseif (preg_match('/^3[47]/', $cardNumber)) {
            return 'amex';
        } elseif (preg_match('/^6(?:011|5)/', $cardNumber)) {
            return 'discover';
        } elseif (preg_match('/^60|^65|^81|^82/', $cardNumber)) {
            return 'rupay';
        }
        
        return 'other';
    }

    /**
     * Get bank name from IFSC code.
     */
    private function getBankName($ifscCode)
    {
        $bankCodes = [
            'HDFC' => 'HDFC Bank',
            'ICIC' => 'ICICI Bank',
            'SBIN' => 'State Bank of India',
            'AXIS' => 'Axis Bank',
            'KKBK' => 'Kotak Mahindra Bank',
            'YESB' => 'Yes Bank',
            'IDIB' => 'Indian Bank',
            'PUNB' => 'Punjab National Bank',
            'UBIN' => 'Union Bank of India',
            'CBIN' => 'Central Bank of India',
        ];
        
        $code = substr($ifscCode, 0, 4);
        return $bankCodes[$code] ?? 'Other Bank';
    }
}
