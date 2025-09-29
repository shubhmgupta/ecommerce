<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use App\Models\Shipment;
use App\Models\ShipmentEvent;

class TrackingTest extends TestCase
{
    use RefreshDatabase;

    public function test_tracking_by_number_and_id()
    {
    $order = \App\Models\Order::create(['order_number'=>'ORDTRK1','subtotal'=>10,'total_amount'=>10,'grand_total'=>10,'user_id'=>null]);
    $shipment = Shipment::create(['order_id'=>$order->order_id,'carrier'=>'DHL','tracking_number'=>'TRK-XYZ-1','status'=>'in_transit']);
        ShipmentEvent::create(['shipment_id'=>$shipment->shipment_id,'event_time'=>now()->toDateTimeString(),'location'=>'Hub','status'=>'in_transit','description'=>'Arrived at hub']);

        $this->getJson('/api/tracking/number/TRK-XYZ-1')->assertStatus(200)->assertJsonFragment(['tracking_number'=>'TRK-XYZ-1']);
        $this->getJson('/api/tracking/'.$shipment->shipment_id)->assertStatus(200)->assertJsonFragment(['tracking_number'=>'TRK-XYZ-1']);
    }
}
