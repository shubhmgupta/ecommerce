<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\PaymentOption;
use Illuminate\Support\Facades\Validator;

class PaymentOptionController extends Controller
{
    /**
     * Display available payment options for customers.
     */
    public function index(Request $request)
    {
        $amount = $request->query('amount', 0);
        
        $options = PaymentOption::enabled()
            ->when($amount > 0, function ($query) use ($amount) {
                return $query->where(function ($q) use ($amount) {
                    $q->whereNull('min_amount')
                      ->orWhere('min_amount', '<=', $amount);
                })->where(function ($q) use ($amount) {
                    $q->whereNull('max_amount')
                      ->orWhere('max_amount', '>=', $amount);
                });
            })
            ->orderBy('sort_order')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $options->map(function ($option) {
                return [
                    'id' => $option->id,
                    'gateway' => $option->gateway,
                    'method_type' => $option->method_type,
                    'display_name' => $option->display_name,
                    'description' => $option->description,
                    'icon' => $option->icon,
                    'min_amount' => $option->min_amount,
                    'max_amount' => $option->max_amount,
                    'fees_fixed' => $option->fees_fixed,
                    'fees_percentage' => $option->fees_percentage,
                    'supports_refund' => $option->supports_refund,
                    'supports_partial_refund' => $option->supports_partial_refund,
                    'currency' => $option->currency,
                    'sort_order' => $option->sort_order,
                ];
            })
        ]);
    }

    /**
     * Display available payment options grouped by method type.
     */
    public function grouped(Request $request)
    {
        $amount = $request->query('amount', 0);
        
        $options = PaymentOption::enabled()
            ->when($amount > 0, function ($query) use ($amount) {
                return $query->where(function ($q) use ($amount) {
                    $q->whereNull('min_amount')
                      ->orWhere('min_amount', '<=', $amount);
                })->where(function ($q) use ($amount) {
                    $q->whereNull('max_amount')
                      ->orWhere('max_amount', '>=', $amount);
                });
            })
            ->orderBy('sort_order')
            ->get()
            ->groupBy('method_type');

        return response()->json([
            'success' => true,
            'data' => $options->map(function ($methodOptions, $methodType) {
                return [
                    'method_type' => $methodType,
                    'options' => $methodOptions->map(function ($option) {
                        return [
                            'id' => $option->id,
                            'gateway' => $option->gateway,
                            'display_name' => $option->display_name,
                            'description' => $option->description,
                            'icon' => $option->icon,
                            'min_amount' => $option->min_amount,
                            'max_amount' => $option->max_amount,
                            'fees_fixed' => $option->fees_fixed,
                            'fees_percentage' => $option->fees_percentage,
                            'currency' => $option->currency,
                        ];
                    })->values()
                ];
            })->values()
        ]);
    }

    /**
     * Get specific payment option details.
     */
    public function show($id)
    {
        $option = PaymentOption::enabled()->findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => $option
        ]);
    }

    /**
     * Calculate fees for a payment option and amount.
     */
    public function calculateFees(Request $request, $id)
    {
        $validator = Validator::make($request->all(), [
            'amount' => 'required|numeric|min:0.01',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors()
            ], 422);
        }

        $option = PaymentOption::enabled()->findOrFail($id);
        $amount = $request->amount;

        // Check amount limits
        if (!$option->isAmountValid($amount)) {
            return response()->json([
                'success' => false,
                'message' => 'Amount is outside allowed limits for this payment method',
                'min_amount' => $option->min_amount,
                'max_amount' => $option->max_amount,
            ], 422);
        }

        $fees = $option->calculateFees($amount);
        $totalAmount = $amount + $fees;

        return response()->json([
            'success' => true,
            'data' => [
                'payment_option_id' => $option->id,
                'gateway' => $option->gateway,
                'method_type' => $option->method_type,
                'amount' => $amount,
                'fees' => $fees,
                'total_amount' => $totalAmount,
                'currency' => $option->currency,
                'fees_breakdown' => [
                    'fixed_fee' => $option->fees_fixed,
                    'percentage_fee' => $option->fees_percentage,
                    'calculated_percentage' => ($amount * $option->fees_percentage / 100),
                ]
            ]
        ]);
    }

    // Admin-only methods below (would need middleware)

    /**
     * Display all payment options for admin.
     */
    public function adminIndex()
    {
        $options = PaymentOption::orderBy('sort_order')->get();

        return response()->json([
            'success' => true,
            'data' => $options
        ]);
    }

    /**
     * Store a new payment option (Admin only).
     */
    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'gateway' => 'required|string|max:50',
            'method_type' => 'required|in:card,upi,netbanking,wallet,cod,bnpl',
            'display_name' => 'required|string|max:100',
            'description' => 'nullable|string',
            'icon' => 'nullable|string|max:255',
            'is_enabled' => 'boolean',
            'min_amount' => 'nullable|numeric|min:0',
            'max_amount' => 'nullable|numeric|min:0',
            'fees_fixed' => 'numeric|min:0',
            'fees_percentage' => 'numeric|min:0|max:100',
            'supports_refund' => 'boolean',
            'supports_partial_refund' => 'boolean',
            'currency' => 'string|size:3',
            'sort_order' => 'integer|min:0',
            'gateway_config' => 'nullable|array',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors()
            ], 422);
        }

        $option = PaymentOption::create($request->all());

        return response()->json([
            'success' => true,
            'message' => 'Payment option created successfully',
            'data' => $option
        ], 201);
    }

    /**
     * Update payment option (Admin only).
     */
    public function update(Request $request, $id)
    {
        $option = PaymentOption::findOrFail($id);

        $validator = Validator::make($request->all(), [
            'gateway' => 'string|max:50',
            'method_type' => 'in:card,upi,netbanking,wallet,cod,bnpl',
            'display_name' => 'string|max:100',
            'description' => 'nullable|string',
            'icon' => 'nullable|string|max:255',
            'is_enabled' => 'boolean',
            'min_amount' => 'nullable|numeric|min:0',
            'max_amount' => 'nullable|numeric|min:0',
            'fees_fixed' => 'numeric|min:0',
            'fees_percentage' => 'numeric|min:0|max:100',
            'supports_refund' => 'boolean',
            'supports_partial_refund' => 'boolean',
            'currency' => 'string|size:3',
            'sort_order' => 'integer|min:0',
            'gateway_config' => 'nullable|array',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors()
            ], 422);
        }

        $option->update($request->all());

        return response()->json([
            'success' => true,
            'message' => 'Payment option updated successfully',
            'data' => $option
        ]);
    }

    /**
     * Toggle payment option status (Admin only).
     */
    public function toggle($id)
    {
        $option = PaymentOption::findOrFail($id);
        
        $option->update([
            'is_enabled' => !$option->is_enabled
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Payment option status updated successfully',
            'data' => [
                'id' => $option->id,
                'is_enabled' => $option->is_enabled
            ]
        ]);
    }

    /**
     * Remove payment option (Admin only).
     */
    public function destroy($id)
    {
        $option = PaymentOption::findOrFail($id);
        
        // Check if this option is being used in any pending/processing payments
        // This would need Payment model relationship check
        
        $option->delete();

        return response()->json([
            'success' => true,
            'message' => 'Payment option deleted successfully'
        ]);
    }
}
