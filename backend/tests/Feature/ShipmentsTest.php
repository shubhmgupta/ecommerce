<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use App\Models\User;
use App\Models\Order;
use App\Models\Shipment;
use App\Models\ShipmentEvent;
use Laravel\Sanctum\Sanctum;

class ShipmentsTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_shipment_and_add_event()
    {
        $admin = User::create(['name'=>'Admin','email'=>'admin-ship@example.com','password'=>bcrypt('secret'),'role'=>'admin']);
        Sanctum::actingAs($admin, ['*']);

        $order = Order::create(['order_number'=>'ORDS1','subtotal'=>200,'total_amount'=>200,'grand_total'=>200,'user_id'=>null]);

        $resp = $this->postJson('/api/admin/shipments', ['order_id'=>$order->order_id,'carrier'=>'DHL','tracking_number'=>'TRK123','status'=>'shipped']);
        $resp->assertStatus(201)->assertJsonFragment(['carrier'=>'DHL','tracking_number'=>'TRK123']);

        $shipmentId = $resp->json('shipment_id');

        $eventResp = $this->postJson('/api/admin/shipments/'.$shipmentId.'/events', ['event_time'=>now()->toDateTimeString(),'location'=>'Warehouse','status'=>'shipped','description'=>'Dispatched']);
        $eventResp->assertStatus(201)->assertJsonFragment(['location'=>'Warehouse','description'=>'Dispatched']);

        // update shipment status
        $updateResp = $this->putJson('/api/admin/shipments/'.$shipmentId, ['status'=>'in_transit']);
        $updateResp->assertStatus(200)->assertJsonFragment(['status'=>'in_transit']);
    }
}
