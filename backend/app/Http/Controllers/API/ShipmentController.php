<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Shipment;
use App\Models\Order;

class ShipmentController extends Controller
{
    // Admin: list shipments
    public function index(Request $request)
    {
        return response()->json(Shipment::with('order')->orderBy('created_at','desc')->paginate(25));
    }

    // Admin: create a shipment for an order
    public function store(Request $request)
    {
        $data = $request->validate([
            'order_id'=>'required|exists:orders,order_id',
            'carrier'=>'nullable|string',
            'tracking_number'=>'nullable|string',
            'shipped_at'=>'nullable|date',
            'expected_delivery_date'=>'nullable|date',
            'status'=>'nullable|in:pending,shipped,in_transit,out_for_delivery,delivered,exception'
        ]);

        $shipment = Shipment::create($data);
        return response()->json($shipment,201);
    }

    // Admin: show shipment
    public function show($id)
    {
        return response()->json(Shipment::with('events')->findOrFail($id));
    }

    // Admin: update shipment (status, tracking)
    public function update(Request $request, $id)
    {
        $shipment = Shipment::findOrFail($id);
        $data = $request->only(['carrier','tracking_number','shipped_at','expected_delivery_date','delivered_at','status']);
        $shipment->update($data);
        return response()->json($shipment);
    }
}
