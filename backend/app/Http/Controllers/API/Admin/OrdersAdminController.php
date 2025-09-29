<?php

namespace App\Http\Controllers\API\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Shipment;
use App\Models\ShipmentEvent;
use App\Models\Order;

class OrdersAdminController extends Controller
{
    public function index()
    {
        return response()->json(Order::with('items')->paginate(25));
    }

    public function show($id)
    {
        return response()->json(Order::with('items')->where('order_id',$id)->firstOrFail());
    }

    public function update(Request $request,$id)
    {
        $order = Order::findOrFail($id);
        $data = $request->validate([
            'order_status' => 'nullable|in:pending,confirmed,processing,shipped,delivered,cancelled,returned',
            'payment_status' => 'nullable|in:pending,paid,failed,refunded',
        ]);
        $order->update($data);
        // If order was marked shipped, ensure a Shipment exists and log an initial event
        if (isset($data['order_status']) && $data['order_status'] === 'shipped') {
            $shipment = Shipment::firstOrCreate(
                ['order_id' => $order->order_id],
                ['status' => 'shipped']
            );

            // create an initial event if there are none
            if ($shipment->events()->count() === 0) {
                ShipmentEvent::create([
                    'shipment_id' => $shipment->shipment_id,
                    'event_time' => now()->toDateTimeString(),
                    'location' => 'Warehouse',
                    'status' => 'shipped',
                    'description' => 'Order marked shipped by admin'
                ]);
            }
        }

        return response()->json($order);
    }
}
