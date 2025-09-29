<?php

namespace App\Services\Payments\Gateways;

class RazorpayHandler
{
    public static function verifySignature($request)
    {
        // Razorpay uses HMAC SHA256 of the raw request body using the webhook secret.
        // See: https://razorpay.com/docs/webhooks/ (HMAC SHA256)
        $secret = env('PAYMENT_WEBHOOK_SECRET_RAZORPAY');
        if (!$secret) return true; // no secret configured in env -> allow (useful for local/dev)

        $signatureHeader = $request->header('X-Razorpay-Signature');
        if (!$signatureHeader) return false;

        $payload = $request->getContent();
        $computed = hash_hmac('sha256', $payload, $secret);
        return hash_equals($computed, $signatureHeader);
    }

    public static function normalize($payload)
    {
        // Razorpay payload shapes vary; try to extract common fields
        $id = $payload['payload']['payment']??($payload['payload']['entity']??null);
        $gateway_payment_id = null;
        if (is_array($id) && isset($id['entity']['id'])) {
            $gateway_payment_id = $id['entity']['id'];
        } elseif (is_array($id) && isset($id['entity']['payment_id'])) {
            $gateway_payment_id = $id['entity']['payment_id'];
        } elseif (isset($payload['payload']['payment']['entity']['id'])) {
            $gateway_payment_id = $payload['payload']['payment']['entity']['id'];
        }

        return [
            'event_id' => $payload['id'] ?? null,
            'gateway_payment_id' => $gateway_payment_id,
            'type' => $payload['event'] ?? $payload['type'] ?? null,
            'data' => $payload,
        ];
    }
}
