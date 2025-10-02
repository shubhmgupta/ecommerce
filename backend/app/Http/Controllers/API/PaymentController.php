<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Payment;
use App\Models\Order;
use Illuminate\Support\Facades\Auth;

class PaymentController extends Controller
{
    // User: list their payments
    public function index(Request $request)
    {
        $user = $request->user();
        if (!$user) {
            return response()->json([]);
        }

        $payments = Payment::with(['order'])
            ->where('user_id', $user->id)
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function ($payment) {
                $orderId = $payment->order ? $payment->order->order_number ?? $payment->order->order_id : 'N/A';
                return [
                    'id' => $payment->payment_id, // Use the correct primary key
                    'orderId' => $orderId,
                    'description' => $payment->order ? "Order #{$orderId}" : 'Direct Payment',
                    'amount' => floatval($payment->amount),
                    'status' => $this->mapPaymentStatus($payment->status),
                    'method' => $this->formatPaymentMethod($payment->payment_gateway, $payment->method_detail),
                    'type' => 'payment', // Default type
                    'date' => $payment->created_at->toISOString(),
                    'gateway_payment_id' => $payment->gateway_payment_id,
                    'fees' => 0, // We don't have fees in current schema
                ];
            });

        return response()->json($payments);
    }

    private function mapPaymentStatus($status)
    {
        $statusMap = [
            'pending' => 'pending',
            'success' => 'completed',
            'failed' => 'failed',
            'refunded' => 'refunded',
            'cancelled' => 'failed',
        ];
        
        return $statusMap[$status] ?? 'pending';
    }

    private function formatPaymentMethod($paymentGateway, $methodDetail = null)
    {
        if ($methodDetail) {
            $detail = json_decode($methodDetail, true);
            if (is_array($detail)) {
                if (isset($detail['card_type'])) {
                    return ucfirst($detail['card_type']) . ' Card';
                }
                if (isset($detail['upi_id'])) {
                    return 'UPI Payment';
                }
                if (isset($detail['bank_name'])) {
                    return 'Net Banking - ' . $detail['bank_name'];
                }
            }
        }

        // Map payment gateway to readable format
        $gatewayMap = [
            'razorpay' => 'Razorpay',
            'phonepe' => 'PhonePe',
            'cash' => 'Cash on Delivery',
            'card' => 'Credit/Debit Card',
            'upi' => 'UPI Payment',
            'netbanking' => 'Net Banking',
        ];

        return $gatewayMap[strtolower($paymentGateway ?? '')] ?? ucfirst($paymentGateway ?? 'Unknown');
    }

    // User: view a single payment (only owner or admin)
    public function show(Request $request, $id)
    {
        $payment = Payment::findOrFail($id);
        $user = $request->user();
        if ($user && ($user->role === 'admin' || $payment->user_id == $user->id)) {
            return response()->json($payment);
        }
        return response()->json(['message'=>'Forbidden'],403);
    }

    // Admin: update status / capture
    public function update(Request $request, $id)
    {
        $payment = Payment::findOrFail($id);
        $data = $request->only(['status','is_captured','gateway_payment_id','method_detail']);
        if (array_key_exists('is_captured', $data)) {
            $data['is_captured'] = (bool) $data['is_captured'];
        }
        $payment->update($data);

        // Optionally update related order payment_status
        if (isset($data['status'])) {
            $order = Order::find($payment->order_id);
            if ($order) {
                if ($data['status'] === 'success') {
                    $order->payment_status = 'paid';
                    $order->save();
                } elseif ($data['status'] === 'failed') {
                    $order->payment_status = 'failed';
                    $order->save();
                }
            }
        }

        return response()->json($payment);
    }

    // Admin: list all payments
    public function adminIndex(Request $request)
    {
        $q = Payment::orderBy('created_at','desc');
        return response()->json($q->paginate(25));
    }
}
