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
        
        $paymentData = [
            'merchantId' => $this->merchantId,
            'merchantTransactionId' => $transactionId,
            'merchantUserId' => 'USER_' . $order->user_id,
            'amount' => $order->grand_total * 100, // Convert to paise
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
            $response = Http::withHeaders([
                'Content-Type' => 'application/json',
                'X-VERIFY' => $checksum,
                'accept' => 'application/json'
            ])->post($this->apiEndpoint . '/pg/v1/pay', [
                'request' => $payload
            ]);

            $result = $response->json();
            
            if ($result['success'] ?? false) {
                return [
                    'success' => true,
                    'payment_url' => $result['data']['instrumentResponse']['redirectInfo']['url'],
                    'transaction_id' => $transactionId,
                    'gateway_response' => $result
                ];
            }

            return [
                'success' => false,
                'error' => $result['message'] ?? 'Payment initiation failed',
                'gateway_response' => $result
            ];

        } catch (\Exception $e) {
            Log::error('PhonePe payment creation failed', [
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