<?php

namespace App\Services\Payments\Gateways;

class PhonePeHandler
{
    public static function verifySignature($request)
    {
        // PhonePe supports RSA signatures. If PHONEPE_PUBLIC_KEY is configured, verify signature with public key.
        $publicKeyPem = env('PHONEPE_PUBLIC_KEY');
        $sig = $request->header('X-VERIFY');
        $payload = $request->getContent();

        if ($publicKeyPem) {
            if (!$sig) return false;
            // PhonePe signature may be base64-encoded; decode and verify with openssl
            $decoded = base64_decode($sig);
            $pubKey = openssl_pkey_get_public($publicKeyPem);
            if (!$pubKey) return false;
            $ok = openssl_verify($payload, $decoded, $pubKey, OPENSSL_ALGO_SHA256);
            openssl_free_key($pubKey);
            return $ok === 1;
        }

        // Fallback: use shared secret header
        $secret = env('PAYMENT_WEBHOOK_SECRET_PHONEPE');
        if (!$secret) return true;
        if (!$sig) return false;
        return hash_equals($secret, $sig);
    }

    public static function normalize($payload)
    {
        // PhonePe payloads vary; try common shapes
        $gateway_payment_id = $payload['transaction']['id'] ?? $payload['paymentId'] ?? null;
        return [
            'event_id' => $payload['eventId'] ?? null,
            'gateway_payment_id' => $gateway_payment_id,
            'type' => $payload['event'] ?? null,
            'data' => $payload,
        ];
    }
}
