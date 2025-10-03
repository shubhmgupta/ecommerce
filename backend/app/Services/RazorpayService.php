<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class RazorpayService 
{
    private $keyId;
    private $keySecret;
    private $webhookSecret;
    private $apiEndpoint;

    public function __construct($config)
    {
        $this->keyId = $config['key_id'];
        $this->keySecret = $config['key_secret'];
        $this->webhookSecret = $config['webhook_secret'] ?? '';
        $this->apiEndpoint = $config['api_endpoint'];
    }

    public function createOrder($order, $options = [])
    {
        try {
            $orderData = [
                'amount' => $order->grand_total * 100, // Convert to paise
                'currency' => $order->currency,
                'receipt' => 'order_' . $order->order_id,
                'notes' => [
                    'order_id' => $order->order_id,
                    'user_id' => $order->user_id
                ]
            ];

            Log::info('Creating Razorpay order', [
                'order_id' => $order->order_id,
                'amount' => $orderData['amount'],
                'key_id' => $this->keyId,
                'api_endpoint' => $this->apiEndpoint
            ]);

            $response = Http::withBasicAuth($this->keyId, $this->keySecret)
                ->post($this->apiEndpoint . '/orders', $orderData);

            $result = $response->json();

            Log::info('Razorpay API response', [
                'status_code' => $response->status(),
                'response' => $result
            ]);

            if ($response->successful()) {
                return [
                    'success' => true,
                    'razorpay_order_id' => $result['id'],
                    'amount' => $result['amount'],
                    'currency' => $result['currency'],
                    'gateway_response' => $result
                ];
            }

            return [
                'success' => false,
                'error' => $result['error']['description'] ?? 'Order creation failed',
                'gateway_response' => $result
            ];

        } catch (\Exception $e) {
            Log::error('Razorpay order creation failed', [
                'error' => $e->getMessage(),
                'order_id' => $order->order_id
            ]);

            return [
                'success' => false,
                'error' => 'Payment service unavailable',
                'exception' => $e->getMessage()
            ];
        }
    }

    public function verifyPayment($razorpayPaymentId, $razorpayOrderId, $razorpaySignature)
    {
        try {
            Log::info('Razorpay verification attempt', [
                'payment_id' => $razorpayPaymentId,
                'order_id' => $razorpayOrderId,
                'signature_received' => $razorpaySignature
            ]);
            
            $payload = $razorpayOrderId . '|' . $razorpayPaymentId;
            $expectedSignature = hash_hmac('sha256', $payload, $this->keySecret);

            Log::info('Signature verification', [
                'payload' => $payload,
                'expected_signature' => $expectedSignature,
                'received_signature' => $razorpaySignature,
                'match' => $expectedSignature === $razorpaySignature
            ]);

            if ($expectedSignature === $razorpaySignature) {
                // Fetch payment details
                $response = Http::withBasicAuth($this->keyId, $this->keySecret)
                    ->get($this->apiEndpoint . '/payments/' . $razorpayPaymentId);
                    
                Log::info('Razorpay API response', [
                    'status_code' => $response->status(),
                    'response' => $response->json()
                ]);

                if ($response->successful()) {
                    return [
                        'success' => true,
                        'payment_details' => $response->json()
                    ];
                }
            }

            return [
                'success' => false,
                'error' => 'Signature verification failed'
            ];

        } catch (\Exception $e) {
            Log::error('Razorpay payment verification failed', [
                'error' => $e->getMessage(),
                'payment_id' => $razorpayPaymentId
            ]);

            return [
                'success' => false,
                'error' => $e->getMessage()
            ];
        }
    }

    public function capturePayment($paymentId, $amount)
    {
        try {
            $response = Http::withBasicAuth($this->keyId, $this->keySecret)
                ->post($this->apiEndpoint . '/payments/' . $paymentId . '/capture', [
                    'amount' => $amount
                ]);

            if ($response->successful()) {
                return [
                    'success' => true,
                    'payment_details' => $response->json()
                ];
            }

            return [
                'success' => false,
                'error' => 'Payment capture failed',
                'gateway_response' => $response->json()
            ];

        } catch (\Exception $e) {
            Log::error('Razorpay payment capture failed', [
                'error' => $e->getMessage(),
                'payment_id' => $paymentId
            ]);

            return [
                'success' => false,
                'error' => $e->getMessage()
            ];
        }
    }
}
