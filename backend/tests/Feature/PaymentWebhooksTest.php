<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use App\Models\User;
use App\Models\Order;
use App\Models\Payment;

class PaymentWebhooksTest extends TestCase
{
    use RefreshDatabase;

    public function test_payment_succeeded_webhook_updates_payment_and_order()
    {
        $user = User::factory()->create();
    $order = Order::create(['user_id'=>$user->id,'order_number'=>'ORD-1001','subtotal'=>1000,'total_amount'=>1000,'grand_total'=>1000,'currency'=>'USD','payment_status'=>'pending','placed_at'=>now()]);
        $payment = Payment::create(['order_id'=>$order->order_id,'user_id'=>$user->id,'payment_gateway'=>'stripe','gateway_payment_id'=>'gw_123','amount'=>1000,'currency'=>'USD','status'=>'pending','is_captured'=>false]);

        $resp = $this->postJson('/api/webhooks/payments/stripe', ['gateway_payment_id'=>'gw_123','type'=>'payment.succeeded']);
        $resp->assertStatus(200)->assertJson(['message'=>'ok']);

        $this->assertDatabaseHas('payments',['payment_id'=>$payment->payment_id,'status'=>'success']);
        $this->assertDatabaseHas('orders',['order_id'=>$order->order_id,'payment_status'=>'paid']);
    }

    public function test_payment_failed_webhook_marks_failed()
    {
        $user = User::factory()->create();
    $order = Order::create(['user_id'=>$user->id,'order_number'=>'ORD-1002','subtotal'=>2000,'total_amount'=>2000,'grand_total'=>2000,'currency'=>'USD','payment_status'=>'pending','placed_at'=>now()]);
        $payment = Payment::create(['order_id'=>$order->order_id,'user_id'=>$user->id,'payment_gateway'=>'stripe','gateway_payment_id'=>'gw_456','amount'=>2000,'currency'=>'USD','status'=>'pending','is_captured'=>false]);

        $resp = $this->postJson('/api/webhooks/payments/stripe', ['gateway_payment_id'=>'gw_456','type'=>'payment.failed']);
        $resp->assertStatus(200)->assertJson(['message'=>'ok']);

        $this->assertDatabaseHas('payments',['payment_id'=>$payment->payment_id,'status'=>'failed']);
        $this->assertDatabaseHas('orders',['order_id'=>$order->order_id,'payment_status'=>'failed']);
    }

    public function test_webhook_missing_gateway_payment_id_returns_400()
    {
        $resp = $this->postJson('/api/webhooks/payments/stripe', ['type'=>'payment.succeeded']);
        $resp->assertStatus(400);
    }

    public function test_duplicate_webhook_is_idempotent()
    {
        \Illuminate\Support\Facades\Bus::fake();

        $user = User::factory()->create();
        $order = Order::create(['user_id'=>$user->id,'order_number'=>'ORD-1003','subtotal'=>500,'total_amount'=>500,'grand_total'=>500,'currency'=>'USD','payment_status'=>'pending','placed_at'=>now()]);
        $payment = Payment::create(['order_id'=>$order->order_id,'user_id'=>$user->id,'payment_gateway'=>'razorpay','gateway_payment_id'=>'rzp_123','amount'=>500,'currency'=>'USD','status'=>'pending','is_captured'=>false]);

    $payload = ['id'=>'evt_1','event'=>'payment.captured','payload'=>['payment'=>['entity'=>['id'=>'rzp_123']]]];

    // Compute Razorpay HMAC using test secret
    $secret = 'test_razor_secret';
    putenv('PAYMENT_WEBHOOK_SECRET_RAZORPAY=' . $secret);
    $raw = json_encode($payload);
    $sig = hash_hmac('sha256', $raw, $secret);

    $resp1 = $this->withHeaders(['X-Razorpay-Signature'=>$sig])->postJson('/api/webhooks/payments/razorpay', $payload);
    $resp1->assertStatus(200);

    \Illuminate\Support\Facades\Bus::assertDispatched(\App\Jobs\ProcessWebhookEvent::class);

    // Simulate worker processing the job: run the job against the created webhook event
    $eventRow = \App\Models\WebhookEvent::where('gateway','razorpay')->where('event_id','evt_1')->first();
    $job = new \App\Jobs\ProcessWebhookEvent($eventRow->id);
    $job->handle();

    // Run duplicate post (should be idempotent - event exists so controller will return ok)
    $resp2 = $this->withHeaders(['X-Razorpay-Signature'=>$sig])->postJson('/api/webhooks/payments/razorpay', $payload);
    $resp2->assertStatus(200);
    $resp2 = $this->withHeaders(['X-Razorpay-Signature'=>$sig])->postJson('/api/webhooks/payments/razorpay', $payload);
        $resp2->assertStatus(200);

        // Payment should be updated once to captured/success
        $this->assertDatabaseHas('payments',['payment_id'=>$payment->payment_id,'is_captured'=>1]);
        $this->assertDatabaseHas('webhook_events',['gateway'=>'razorpay','event_id'=>'evt_1']);
        // Only one webhook event row should exist for that event
        $this->assertEquals(1, \App\Models\WebhookEvent::where('gateway','razorpay')->where('event_id','evt_1')->count());
    }
}
