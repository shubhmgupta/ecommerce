<?php

namespace App\Services;

use Illuminate\Support\Str;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class PhonePeService
{
    private $merchantId;
    private $saltKey;
    private $saltIndex;
    private $apiEndpoint;

    public function __construct($config)
    {
        $this->merchantId = $config['merchant_id'];
        $this->saltKey = $config['salt_key'];
        $this->saltIndex = $config['salt_index'];
        $this->apiEndpoint = $config['api_endpoint'];
    }

    public function createPayment($order, $callbackUrl = null)
    {
        $transactionId = 'TXN_' . $order->order_id . '_' . time();
        
        // Check PhonePe mode from environment
        $phonePeMode = env('PHONEPE_MODE', 'sandbox');
        
        if ($phonePeMode === 'mock' || (config('app.env') === 'local' && $this->merchantId === 'MOCK_MERCHANT')) {
            return $this->createMockPayment($order, $transactionId);
        }
        
        $paymentData = [
            'merchantId' => $this->merchantId,
            'merchantTransactionId' => $transactionId,
            'merchantUserId' => 'USER_' . $order->user_id,
            'amount' => intval($order->grand_total * 100), // Convert to paise and ensure integer
            'redirectUrl' => $callbackUrl ?: config('app.url') . '/payment/phonepe/callback',
            'redirectMode' => 'POST',
            'callbackUrl' => config('app.url') . '/api/webhooks/payments/phonepe',
            'paymentInstrument' => [
                'type' => 'PAY_PAGE'
            ]
        ];

        $payload = base64_encode(json_encode($paymentData));
        $checksum = hash('sha256', $payload . '/pg/v1/pay' . $this->saltKey) . '###' . $this->saltIndex;

        try {
            // Debug logging
            Log::info('PhonePe payment request', [
                'payload' => $paymentData,
                'endpoint' => $this->apiEndpoint . '/pg/v1/pay',
                'checksum' => $checksum
            ]);

            $response = Http::timeout(30)
                ->withHeaders([
                    'Content-Type' => 'application/json',
                    'X-VERIFY' => $checksum,
                    'accept' => 'application/json'
                ])
                ->post($this->apiEndpoint . '/pg/v1/pay', [
                    'request' => $payload
                ]);

            $result = $response->json();
            
            // Debug logging
            Log::info('PhonePe payment response', [
                'status_code' => $response->status(),
                'response' => $result
            ]);
            
            if ($result['success'] ?? false) {
                return [
                    'success' => true,
                    'payment_url' => $result['data']['instrumentResponse']['redirectInfo']['url'],
                    'transaction_id' => $transactionId,
                    'gateway_response' => $result
                ];
            }

            // If API fails with credentials issue, try mock mode as fallback
            if (isset($result['code']) && $result['code'] === 'KEY_NOT_CONFIGURED') {
                Log::warning('PhonePe credentials invalid, falling back to mock mode');
                return $this->createMockPayment($order, $transactionId);
            }

            return [
                'success' => false,
                'error' => $result['message'] ?? 'Payment initiation failed',
                'gateway_response' => $result
            ];

        } catch (\Exception $e) {
            Log::error('PhonePe payment creation failed', [
                'error' => $e->getMessage(),
                'order_id' => $order->order_id,
                'trace' => $e->getTraceAsString()
            ]);

            // Try mock mode as fallback for local development
            if (config('app.env') === 'local') {
                Log::warning('PhonePe API failed, falling back to mock mode');
                return $this->createMockPayment($order, $transactionId);
            }

            return [
                'success' => false,
                'error' => 'PhonePe payment service error: ' . $e->getMessage(),
                'exception' => $e->getMessage()
            ];
        }
    }

    private function createMockPayment($order, $transactionId)
    {
        Log::info('Creating mock PhonePe payment', [
            'order_id' => $order->order_id,
            'transaction_id' => $transactionId,
            'amount' => $order->grand_total
        ]);

        // Generate a mock payment URL for testing
        $mockPaymentUrl = config('app.url') . '/payment/phonepe/mock?' . http_build_query([
            'transaction_id' => $transactionId,
            'order_id' => $order->order_id,
            'amount' => $order->grand_total
        ]);

        return [
            'success' => true,
            'payment_url' => $mockPaymentUrl,
            'transaction_id' => $transactionId,
            'gateway_response' => [
                'success' => true,
                'mock' => true,
                'message' => 'Mock payment created for testing'
            ]
        ];
    }

    public function verifyPayment($transactionId)
    {
        $checksum = hash('sha256', '/pg/v1/status/' . $this->merchantId . '/' . $transactionId . $this->saltKey) . '###' . $this->saltIndex;

        try {
            $response = Http::withHeaders([
                'Content-Type' => 'application/json',
                'X-VERIFY' => $checksum,
                'X-MERCHANT-ID' => $this->merchantId,
                'accept' => 'application/json'
            ])->get($this->apiEndpoint . '/pg/v1/status/' . $this->merchantId . '/' . $transactionId);

            return $response->json();

        } catch (\Exception $e) {
            Log::error('PhonePe payment verification failed', [
                'error' => $e->getMessage(),
                'transaction_id' => $transactionId
            ]);

            return ['success' => false, 'error' => $e->getMessage()];
        }
    }
}