<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use App\Models\Payment;
use App\Models\Order;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

class PaymentTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_update_payment_status()
    {
        $admin = User::create(['name'=>'Admin','email'=>'admin-pay@example.com','password'=>bcrypt('secret'),'role'=>'admin']);
        Sanctum::actingAs($admin, ['*']);

        $order = Order::create(['order_number'=>'ORDP1','subtotal'=>100,'total_amount'=>100,'grand_total'=>100,'user_id'=>null]);
        $payment = Payment::create(['order_id'=>$order->order_id,'amount'=>100,'status'=>'initiated','is_captured'=>false]);

        $this->putJson('/api/admin/payments/'.$payment->payment_id, ['status'=>'success','is_captured'=>true])
            ->assertStatus(200)
            ->assertJsonFragment(['status'=>'success','is_captured'=>true]);

        $this->assertDatabaseHas('payments',['payment_id'=>$payment->payment_id,'status'=>'success','is_captured'=>1]);
    }

    public function test_user_can_view_their_payment()
    {
        $user = User::create(['name'=>'Alice','email'=>'alice-pay@example.com','password'=>bcrypt('secret'),'role'=>'customer']);
        Sanctum::actingAs($user, ['*']);

        $order = Order::create(['order_number'=>'ORDP2','subtotal'=>50,'total_amount'=>50,'grand_total'=>50,'user_id'=>$user->id]);
        $payment = Payment::create(['order_id'=>$order->order_id,'user_id'=>$user->id,'amount'=>50,'status'=>'initiated','is_captured'=>false]);

        $this->getJson('/api/my/payments')->assertStatus(200)->assertJsonFragment(['payment_id'=>$payment->payment_id]);
        $this->getJson('/api/my/payments/'.$payment->payment_id)->assertStatus(200)->assertJsonFragment(['payment_id'=>$payment->payment_id]);
    }
}
