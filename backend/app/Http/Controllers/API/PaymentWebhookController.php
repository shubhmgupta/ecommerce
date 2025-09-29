<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Payment;
use App\Models\Order;
use App\Models\WebhookEvent;
use Illuminate\Support\Facades\Log;
use App\Services\Payments\Gateways\RazorpayHandler;
use App\Services\Payments\Gateways\PhonePeHandler;
use Illuminate\Support\Str;
use App\Jobs\ProcessWebhookEvent;

class PaymentWebhookController extends Controller
{
    /**
     * Generic payment gateway webhook endpoint.
     * URL: POST /api/webhooks/payments/{gateway}
     * Expects JSON payload containing at minimum 'gateway_payment_id' and an event 'type' (e.g. 'payment.succeeded', 'payment.captured', 'payment.failed').
     */
    public function handle(Request $request, $gateway)
    {
        $payload = $request->all();

        // Use gateway-specific handler if available
        $normalized = ['event_id'=>null,'gateway_payment_id'=>null,'type'=>null,'data'=>$payload];
        $verified = true;
        if (strtolower($gateway) === 'razorpay') {
            $verified = RazorpayHandler::verifySignature($request);
            $normalized = RazorpayHandler::normalize($payload);
        } elseif (strtolower($gateway) === 'phonepe') {
            $verified = PhonePeHandler::verifySignature($request);
            $normalized = PhonePeHandler::normalize($payload);
        } else {
            // Generic signature header check
            $secretEnv = 'PAYMENT_WEBHOOK_SECRET_' . strtoupper($gateway);
            $secret = env($secretEnv);
            if ($secret) {
                $sig = $request->header('X-Payment-Signature');
                if (!$sig || !hash_equals($secret, $sig)) {
                    $verified = false;
                }
            }
            $normalized['gateway_payment_id'] = $payload['gateway_payment_id'] ?? $payload['id'] ?? null;
            $normalized['type'] = $payload['type'] ?? $payload['event'] ?? null;
        }

        if (!$verified) {
            return response()->json(['message' => 'Invalid signature'], 403);
        }

        $gatewayPaymentId = $normalized['gateway_payment_id'];
        $eventType = $normalized['type'];
        $eventId = $normalized['event_id'];

        // compute payload hash for dedup when event_id absent
        $payloadHash = hash('sha256', json_encode($payload));

        // Deduplication: if event_id present, ensure uniqueness, otherwise check payload_hash
        if ($eventId) {
            $existing = WebhookEvent::where('gateway', $gateway)->where('event_id', $eventId)->first();
            if ($existing) {
                // Already processed
                return response()->json(['message' => 'ok']);
            }
        } else {
            $existing = WebhookEvent::where('gateway', $gateway)->where('payload_hash', $payloadHash)->first();
            if ($existing) {
                return response()->json(['message' => 'ok']);
            }
        }

        // Persist event record
        $event = WebhookEvent::create([
            'gateway' => $gateway,
            'event_id' => $eventId,
            'payload_hash' => $payloadHash,
            'payload' => $payload,
            'status' => 'received',
        ]);

        // If there's no gateway payment id, mark event and return 400 (client error)
        if (!$gatewayPaymentId) {
            $event->status = 'no_gateway_payment_id';
            $event->save();
            return response()->json(['message' => 'gateway_payment_id required'], 400);
        }

        // dispatch async job to process the webhook
        ProcessWebhookEvent::dispatch($event->id);

        return response()->json(['message' => 'ok']);
    }
}
