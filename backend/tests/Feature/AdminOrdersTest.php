<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use App\Models\User;
use App\Models\Order;
use Laravel\Sanctum\Sanctum;

class AdminOrdersTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_update_order_status()
    {
        $admin = User::create(['name'=>'Admin','email'=>'admin@example.com','password'=>bcrypt('secret'),'role'=>'admin']);
        Sanctum::actingAs($admin, ['*']);

        $order = Order::create(['order_number'=>'ORD123','subtotal'=>100,'total_amount'=>100,'grand_total'=>100,'user_id'=>null]);

        $this->putJson('/api/admin/orders/'.$order->order_id, ['order_status'=>'confirmed'])
            ->assertStatus(200)
            ->assertJsonFragment(['order_status'=>'confirmed']);
    }
}
