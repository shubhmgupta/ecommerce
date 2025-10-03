<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Order;
use App\Models\Payment;
use App\Services\RazorpayService;
use App\Services\PhonePeService;
use App\Models\PaymentOption;

class PaymentVerificationController extends Controller
{
    public function verifyRazorpay(Request $request)
    {
        try {
            $data = $request->validate([
                'razorpay_payment_id' => 'required|string',
                'razorpay_order_id' => 'required|string',
                'razorpay_signature' => 'required|string',
                'order_id' => 'required|integer|exists:orders,order_id'
            ]);

            \Log::info('Razorpay verification attempt', $data);

            $order = Order::find($data['order_id']);
        
        if ($order->user_id !== $request->user()->id) {
            return response()->json(['error' => 'Unauthorized'], 403);
        }

        // Get Razorpay configuration
        $paymentOption = PaymentOption::where('gateway', 'razorpay')->first();
        if (!$paymentOption) {
            return response()->json(['error' => 'Payment gateway not configured'], 500);
        }

        $gatewayConfig = json_decode($paymentOption->gateway_config, true);
        $service = new RazorpayService($gatewayConfig);

        // Check if this is a mock payment
        if (strpos($data['razorpay_payment_id'], 'pay_mock_') === 0) {
            \Log::info('Mock Razorpay payment verification', $data);
            $verification = ['success' => true, 'payment_details' => ['status' => 'captured', 'mock' => true]];
        } else {
            // Verify payment signature for real payments
            $verification = $service->verifyPayment(
                $data['razorpay_payment_id'],
                $data['razorpay_order_id'],
                $data['razorpay_signature']
            );
        }

        if ($verification['success']) {
            // Update order and payment status
            $order->update([
                'order_status' => 'confirmed',
                'payment_status' => 'completed'
            ]);

            $payment = Payment::where('order_id', $order->order_id)->first();
            if ($payment) {
                $payment->update([
                    'status' => 'success',
                    'gateway_payment_id' => $data['razorpay_payment_id'],
                    'is_captured' => true,
                    'gateway_response' => json_encode($verification['payment_details'])
                ]);
            }

            return response()->json([
                'success' => true,
                'message' => 'Payment verified successfully',
                'order' => $order
            ]);
        }

        return response()->json([
            'success' => false,
            'error' => 'Payment verification failed'
        ], 422);
        
        } catch (\Exception $e) {
            \Log::error('Razorpay verification error', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString()
            ]);
            
            return response()->json([
                'success' => false,
                'error' => 'Payment verification failed: ' . $e->getMessage()
            ], 500);
        }
    }

    public function verifyPhonePe(Request $request)
    {
        $data = $request->validate([
            'transaction_id' => 'required|string',
            'order_id' => 'required|integer|exists:orders,order_id'
        ]);

        $order = Order::find($data['order_id']);
        
        if ($order->user_id !== $request->user()->id) {
            return response()->json(['error' => 'Unauthorized'], 403);
        }

        // Get PhonePe configuration
        $paymentOption = PaymentOption::where('gateway', 'phonepe')->first();
        if (!$paymentOption) {
            return response()->json(['error' => 'Payment gateway not configured'], 500);
        }

        $gatewayConfig = json_decode($paymentOption->gateway_config, true);
        $service = new PhonePeService($gatewayConfig);

        // Verify payment
        $verification = $service->verifyPayment($data['transaction_id']);

        if ($verification['success'] && $verification['data']['state'] === 'COMPLETED') {
            // Update order and payment status
            $order->update([
                'order_status' => 'confirmed',
                'payment_status' => 'completed'
            ]);

            $payment = Payment::where('order_id', $order->order_id)->first();
            if ($payment) {
                $payment->update([
                    'status' => 'success',
                    'gateway_payment_id' => $data['transaction_id'],
                    'is_captured' => true,
                    'gateway_response' => json_encode($verification)
                ]);
            }

            return response()->json([
                'success' => true,
                'message' => 'Payment verified successfully',
                'order' => $order
            ]);
        }

        return response()->json([
            'success' => false,
            'error' => 'Payment verification failed'
        ], 422);
    }
}