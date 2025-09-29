<?php

namespace App\Jobs;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use App\Models\WebhookEvent;
use App\Models\Payment;
use App\Models\Order;
use Illuminate\Support\Facades\Log;

class ProcessWebhookEvent implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public $eventId;

    public function __construct($eventId)
    {
        $this->eventId = $eventId;
        $this->onQueue('webhooks');
    }

    public function handle()
    {
        $event = WebhookEvent::find($this->eventId);
        if (!$event) return;

        $payload = $event->payload ?? [];
        $gateway = $event->gateway;

        // Attempt to find gateway_payment_id robustly (nested structures first)
        $gatewayPaymentId = null;
        if (!empty($payload['payload']['payment']['entity']['id'])) {
            $gatewayPaymentId = $payload['payload']['payment']['entity']['id'];
        } elseif (!empty($payload['payload']['entity']['id'])) {
            $gatewayPaymentId = $payload['payload']['entity']['id'];
        } elseif (!empty($payload['gateway_payment_id'])) {
            $gatewayPaymentId = $payload['gateway_payment_id'];
        } elseif (!empty($payload['paymentId'])) {
            $gatewayPaymentId = $payload['paymentId'];
        } elseif (!empty($payload['transaction']['id'])) {
            $gatewayPaymentId = $payload['transaction']['id'];
        } elseif (!empty($payload['data']['object']['id'])) {
            $gatewayPaymentId = $payload['data']['object']['id'];
        } elseif (!empty($payload['id']) && strpos(($payload['id'] ?? ''),'evt_') !== 0) {
            // Fallback: only use top-level id if it does not look like an event id (avoid choosing event id)
            $gatewayPaymentId = $payload['id'];
        }

        if (!$gatewayPaymentId) {
            $event->status = 'no_gateway_payment_id';
            $event->save();
            return;
        }

        $payment = Payment::where('gateway_payment_id', $gatewayPaymentId)->where('payment_gateway', $gateway)->first();
        if (!$payment) {
            if (!empty($payload['order_id'])) {
                $payment = Payment::where('order_id', $payload['order_id'])->first();
            }
        }

        if (!$payment) {
            $event->status = 'payment_not_found';
            $event->save();
            return;
        }

        $data = [];
        $type = $payload['type'] ?? $payload['event'] ?? null;
        if ($type === 'payment.succeeded' || $type === 'payment.completed') {
            $data['status'] = 'success';
        } elseif ($type === 'payment.failed') {
            $data['status'] = 'failed';
        } elseif ($type === 'payment.captured') {
            $data['is_captured'] = true;
            $data['status'] = $payment->status ?? 'success';
        }

        if (!empty($data)) {
            $payment->update($data);
            $order = Order::find($payment->order_id);
            if ($order) {
                if (($data['status'] ?? null) === 'success') {
                    $order->payment_status = 'paid';
                    $order->save();
                } elseif (($data['status'] ?? null) === 'failed') {
                    $order->payment_status = 'failed';
                    $order->save();
                }
            }

            $event->payment_id = $payment->payment_id;
            $event->order_id = $payment->order_id;
            $event->status = 'processed';
            $event->processed_at = now();
            $event->save();
        }
    }
}
