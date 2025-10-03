<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use App\Models\Order;
use App\Models\Payment;
use App\Services\PhonePeService;

class PaymentCallbackController extends Controller
{
    public function phonePeCallback(Request $request)
    {
        Log::info('PhonePe callback received', $request->all());

        try {
            $transactionId = $request->input('transactionId');
            $code = $request->input('code');
            $merchantId = $request->input('merchantId');
            $checksum = $request->input('checksum');
            
            if (!$transactionId) {
                Log::error('PhonePe callback missing transaction ID');
                return redirect(config('app.frontend_url') . '/payment/failed');
            }

            // Extract order ID from transaction ID
            if (preg_match('/TXN_(\d+)_/', $transactionId, $matches)) {
                $orderId = $matches[1];
            } else {
                Log::error('Unable to extract order ID from transaction ID', ['transaction_id' => $transactionId]);
                return redirect(config('app.frontend_url') . '/payment/failed');
            }

            $order = Order::where('order_id', $orderId)->first();
            if (!$order) {
                Log::error('Order not found for transaction', ['order_id' => $orderId, 'transaction_id' => $transactionId]);
                return redirect(config('app.frontend_url') . '/payment/failed');
            }

            $payment = Payment::where('order_id', $orderId)->first();
            if (!$payment) {
                Log::error('Payment record not found', ['order_id' => $orderId]);
                return redirect(config('app.frontend_url') . '/payment/failed');
            }

            // Check if this is a mock payment (from our test interface)
            if ($merchantId === 'MOCK_MERCHANT') {
                return $this->handleMockPaymentCallback($order, $payment, $code, $transactionId, $orderId);
            }

            // Real PhonePe callback - verify payment with PhonePe API
            $paymentOption = \App\Models\PaymentOption::where('gateway', 'phonepe')->first();
            if ($paymentOption && $paymentOption->is_enabled) {
                $gatewayConfig = json_decode($paymentOption->gateway_config, true);
                $phonePeService = new PhonePeService($gatewayConfig);
                $verificationResponse = $phonePeService->verifyPayment($transactionId);

                Log::info('PhonePe verification response', ['response' => $verificationResponse]);

                if ($verificationResponse['success'] ?? false) {
                    $paymentData = $verificationResponse['data'] ?? [];
                    
                    if (($paymentData['state'] ?? '') === 'COMPLETED') {
                        // Payment successful - confirm the order
                        $payment->update([
                            'status' => 'completed',
                            'is_captured' => true,
                            'gateway_payment_id' => $transactionId,
                            'gateway_response' => json_encode($verificationResponse),
                            'processed_at' => now()
                        ]);

                        $order->update([
                            'payment_status' => 'completed',
                            'order_status' => 'confirmed',
                            'placed_at' => now() // Order is officially placed when payment succeeds
                        ]);

                        // Now process inventory since payment is successful
                        $this->processOrderInventory($order);
                        
                        // Clear user's cart since order is confirmed
                        $this->clearUserCart($order->user_id);

                        Log::info('PhonePe payment completed successfully', [
                            'order_id' => $orderId,
                            'transaction_id' => $transactionId
                        ]);

                        return redirect(config('app.frontend_url') . '/payment/success?order=' . $order->order_number);
                    }
                }
            }

            // Payment failed or verification failed
            $payment->update([
                'status' => 'failed',
                'gateway_response' => json_encode($request->all())
            ]);

            $order->update([
                'payment_status' => 'failed',
                'order_status' => 'cancelled' // Cancel order since payment failed
            ]);

            Log::info('PhonePe payment failed, order cancelled', [
                'order_id' => $orderId,
                'transaction_id' => $transactionId
            ]);

            return redirect(config('app.frontend_url') . '/payment/failed');

        } catch (\Exception $e) {
            Log::error('PhonePe callback error', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString()
            ]);

            return redirect(config('app.frontend_url') . '/payment/failed');
        }
    }

    public function phonePeWebhook(Request $request)
    {
        Log::info('PhonePe webhook received', $request->all());

        try {
            // PhonePe webhook verification
            $xVerify = $request->header('X-VERIFY');
            $payload = $request->getContent();
            
            // Verify webhook signature (implement according to PhonePe documentation)
            // For now, we'll process the webhook
            
            $data = $request->json()->all();
            $transactionId = $data['data']['merchantTransactionId'] ?? null;
            
            if (!$transactionId) {
                Log::error('PhonePe webhook missing transaction ID');
                return response()->json(['status' => 'error'], 400);
            }

            // Extract order ID from transaction ID
            if (preg_match('/TXN_(\d+)_/', $transactionId, $matches)) {
                $orderId = $matches[1];
                
                $order = Order::where('order_id', $orderId)->first();
                $payment = Payment::where('order_id', $orderId)->first();
                
                if ($order && $payment) {
                    $state = $data['data']['state'] ?? '';
                    
                    if ($state === 'COMPLETED') {
                        $payment->update([
                            'status' => 'completed',
                            'is_captured' => true,
                            'gateway_payment_id' => $transactionId,
                            'gateway_response' => json_encode($data),
                            'processed_at' => now()
                        ]);

                        $order->update([
                            'payment_status' => 'completed',
                            'order_status' => 'confirmed',
                            'placed_at' => now() // Order is officially placed when payment succeeds
                        ]);

                        // Process inventory and clear cart
                        $this->processOrderInventory($order);
                        $this->clearUserCart($order->user_id);
                    } elseif ($state === 'FAILED') {
                        $payment->update([
                            'status' => 'failed',
                            'gateway_response' => json_encode($data)
                        ]);

                        $order->update([
                            'payment_status' => 'failed',
                            'order_status' => 'payment_failed'
                        ]);
                    }
                }
            }

            return response()->json(['status' => 'success']);

        } catch (\Exception $e) {
            Log::error('PhonePe webhook error', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString()
            ]);

            return response()->json(['status' => 'error'], 500);
        }
    }

    public function phonePeMock(Request $request)
    {
        Log::info('PhonePe mock payment page accessed', $request->all());

        $transactionId = $request->input('transaction_id');
        $orderId = $request->input('order_id');
        $amount = $request->input('amount');

        // Create an enhanced mock payment page with multiple test scenarios
        $html = '
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>PhonePe Mock Payment - Testing Interface</title>
            <style>
                * { box-sizing: border-box; margin: 0; padding: 0; }
                body { 
                    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; 
                    background: linear-gradient(135deg, #6C2BD9 0%, #5A67D8 100%);
                    min-height: 100vh;
                    padding: 20px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                .container { 
                    background: white; 
                    border-radius: 20px; 
                    padding: 40px; 
                    box-shadow: 0 20px 40px rgba(0,0,0,0.1);
                    max-width: 500px;
                    width: 100%;
                }
                .header { text-align: center; margin-bottom: 30px; }
                .logo { font-size: 32px; color: #6C2BD9; margin-bottom: 10px; }
                .title { font-size: 24px; font-weight: 600; color: #2D3748; margin-bottom: 5px; }
                .subtitle { color: #718096; font-size: 14px; }
                .amount { 
                    font-size: 36px; 
                    font-weight: 700; 
                    color: #6C2BD9; 
                    text-align: center;
                    margin: 30px 0;
                    padding: 20px;
                    background: #F7FAFC;
                    border-radius: 12px;
                }
                .order-info { 
                    background: #EDF2F7; 
                    padding: 20px; 
                    border-radius: 12px; 
                    margin: 20px 0;
                    font-size: 14px;
                }
                .order-info div { margin: 5px 0; }
                .order-info strong { color: #2D3748; }
                .test-scenarios { margin: 30px 0; }
                .scenario-title { 
                    font-size: 16px; 
                    font-weight: 600; 
                    color: #2D3748; 
                    margin-bottom: 15px;
                    text-align: center;
                }
                .btn-group { display: flex; flex-direction: column; gap: 12px; }
                .btn { 
                    padding: 16px 24px; 
                    border: none; 
                    border-radius: 12px; 
                    cursor: pointer; 
                    font-size: 16px;
                    font-weight: 600;
                    transition: all 0.2s;
                    text-align: center;
                }
                .btn:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(0,0,0,0.1); }
                .btn-success { background: #48BB78; color: white; }
                .btn-success:hover { background: #38A169; }
                .btn-danger { background: #F56565; color: white; }
                .btn-danger:hover { background: #E53E3E; }
                .btn-warning { background: #ED8936; color: white; }
                .btn-warning:hover { background: #DD6B20; }
                .btn-info { background: #4299E1; color: white; }
                .btn-info:hover { background: #3182CE; }
                .disclaimer { 
                    text-align: center; 
                    font-size: 12px; 
                    color: #A0AEC0; 
                    margin-top: 30px;
                    padding-top: 20px;
                    border-top: 1px solid #E2E8F0;
                }
                .feature-badge {
                    display: inline-block;
                    background: #6C2BD9;
                    color: white;
                    padding: 4px 8px;
                    border-radius: 6px;
                    font-size: 10px;
                    font-weight: 600;
                    text-transform: uppercase;
                    margin-left: 8px;
                }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <div class="logo">�</div>
                    <div class="title">PhonePe Payment</div>
                    <div class="subtitle">Test Environment <span class="feature-badge">Mock Mode</span></div>
                </div>

                <div class="amount">₹ ' . number_format($amount, 2) . '</div>

                <div class="order-info">
                    <div><strong>Order ID:</strong> ' . htmlspecialchars($orderId) . '</div>
                    <div><strong>Transaction ID:</strong> ' . htmlspecialchars($transactionId) . '</div>
                    <div><strong>Merchant:</strong> Test Merchant</div>
                    <div><strong>Mode:</strong> Testing/Development</div>
                </div>

                <div class="test-scenarios">
                    <div class="scenario-title">🧪 Choose Test Scenario</div>
                    <div class="btn-group">
                        <form method="POST" action="' . route('phonepe.callback') . '" style="display: contents;">
                            ' . csrf_field() . '
                            <input type="hidden" name="transactionId" value="' . htmlspecialchars($transactionId) . '">
                            <input type="hidden" name="merchantId" value="MOCK_MERCHANT">
                            
                            <button type="submit" name="code" value="PAYMENT_SUCCESS" class="btn btn-success">
                                ✅ Payment Successful
                                <div style="font-size: 12px; margin-top: 4px; opacity: 0.9;">Order will be confirmed & inventory deducted</div>
                            </button>
                            
                            <button type="submit" name="code" value="PAYMENT_FAILED" class="btn btn-danger">
                                ❌ Payment Failed
                                <div style="font-size: 12px; margin-top: 4px; opacity: 0.9;">Order will be cancelled & cart preserved</div>
                            </button>
                            
                            <button type="submit" name="code" value="PAYMENT_PENDING" class="btn btn-warning">
                                ⏳ Payment Pending
                                <div style="font-size: 12px; margin-top: 4px; opacity: 0.9;">Simulate payment processing delay</div>
                            </button>
                            
                            <button type="submit" name="code" value="PAYMENT_CANCELLED" class="btn btn-info">
                                🚫 User Cancelled
                                <div style="font-size: 12px; margin-top: 4px; opacity: 0.9;">User abandoned payment process</div>
                            </button>
                        </form>
                    </div>
                </div>

                <div class="disclaimer">
                    <p><strong>🔒 This is a secure testing environment</strong></p>
                    <p>No real money will be charged. This interface simulates various PhonePe payment scenarios for development and testing purposes.</p>
                </div>
            </div>
        </body>
        </html>';

        return response($html)->header('Content-Type', 'text/html');
    }

    /**
     * Process inventory deduction for confirmed order
     */
    private function processOrderInventory($order)
    {
        $orderItems = \App\Models\OrderItem::where('order_id', $order->order_id)->get();
        
        foreach ($orderItems as $item) {
            if ($item->variant_id) {
                $variant = \App\Models\ProductVariant::find($item->variant_id);
                if ($variant) {
                    $variant->decrement('stock', $item->qty);
                    \App\Models\InventoryTransaction::create([
                        'product_id' => $item->product_id,
                        'variant_id' => $item->variant_id,
                        'change_qty' => -1 * $item->qty,
                        'reason' => 'order_confirmed',
                        'related_id' => $order->order_id,
                    ]);
                }
            } else {
                // For products without variants
                \App\Models\InventoryTransaction::create([
                    'product_id' => $item->product_id,
                    'variant_id' => null,
                    'change_qty' => -1 * $item->qty,
                    'reason' => 'order_confirmed',
                    'related_id' => $order->order_id,
                ]);
            }
        }
        
        Log::info('Inventory processed for order', ['order_id' => $order->order_id]);
    }

    /**
     * Clear user's cart after successful order
     */
    private function clearUserCart($userId)
    {
        $cart = \App\Models\Cart::where('user_id', $userId)->first();
        if ($cart) {
            $cart->items()->delete();
            Log::info('Cart cleared for user', ['user_id' => $userId]);
        }
    }

    /**
     * Handle mock payment callback with different scenarios
     */
    private function handleMockPaymentCallback($order, $payment, $code, $transactionId, $orderId)
    {
        switch ($code) {
            case 'PAYMENT_SUCCESS':
                // Successful payment - confirm order
                $payment->update([
                    'status' => 'completed',
                    'is_captured' => true,
                    'gateway_payment_id' => $transactionId,
                    'gateway_response' => json_encode([
                        'mock' => true,
                        'status' => 'success',
                        'scenario' => 'payment_success',
                        'transaction_id' => $transactionId
                    ]),
                    'processed_at' => now()
                ]);

                $order->update([
                    'payment_status' => 'completed',
                    'order_status' => 'confirmed',
                    'placed_at' => now()
                ]);

                $this->processOrderInventory($order);
                $this->clearUserCart($order->user_id);

                Log::info('Mock PhonePe payment successful', ['order_id' => $orderId, 'scenario' => 'success']);
                return redirect(config('app.frontend_url') . '/payment/success?order=' . $order->order_number);

            case 'PAYMENT_FAILED':
            case 'PAYMENT_ERROR':
                // Failed payment - cancel order
                $payment->update([
                    'status' => 'failed',
                    'gateway_response' => json_encode([
                        'mock' => true,
                        'status' => 'failed',
                        'scenario' => 'payment_failed',
                        'code' => $code
                    ])
                ]);

                $order->update([
                    'payment_status' => 'failed',
                    'order_status' => 'cancelled'
                ]);

                Log::info('Mock PhonePe payment failed', ['order_id' => $orderId, 'scenario' => 'failed']);
                return redirect(config('app.frontend_url') . '/payment/failed?reason=payment_failed');

            case 'PAYMENT_CANCELLED':
                // User cancelled - cancel order
                $payment->update([
                    'status' => 'cancelled',
                    'gateway_response' => json_encode([
                        'mock' => true,
                        'status' => 'cancelled',
                        'scenario' => 'user_cancelled',
                        'code' => $code
                    ])
                ]);

                $order->update([
                    'payment_status' => 'cancelled',
                    'order_status' => 'cancelled'
                ]);

                Log::info('Mock PhonePe payment cancelled by user', ['order_id' => $orderId, 'scenario' => 'cancelled']);
                return redirect(config('app.frontend_url') . '/payment/failed?reason=cancelled');

            case 'PAYMENT_PENDING':
                // Simulate pending state - keep order in payment_pending
                $payment->update([
                    'status' => 'pending',
                    'gateway_response' => json_encode([
                        'mock' => true,
                        'status' => 'pending',
                        'scenario' => 'payment_pending',
                        'code' => $code
                    ])
                ]);

                // Order remains in payment_pending state
                Log::info('Mock PhonePe payment pending', ['order_id' => $orderId, 'scenario' => 'pending']);
                return redirect(config('app.frontend_url') . '/payment/failed?reason=pending');

            default:
                // Unknown code - treat as failed
                $payment->update([
                    'status' => 'failed',
                    'gateway_response' => json_encode([
                        'mock' => true,
                        'status' => 'unknown',
                        'scenario' => 'unknown_code',
                        'code' => $code
                    ])
                ]);

                $order->update([
                    'payment_status' => 'failed',
                    'order_status' => 'cancelled'
                ]);

                Log::warning('Mock PhonePe payment unknown code', ['order_id' => $orderId, 'code' => $code]);
                return redirect(config('app.frontend_url') . '/payment/failed?reason=unknown');
        }
    }
}