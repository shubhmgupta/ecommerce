<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\ShipmentEvent;
use App\Models\Shipment;

class ShipmentEventController extends Controller
{
    // Admin: list events for a shipment
    public function index($shipmentId)
    {
        $shipment = Shipment::findOrFail($shipmentId);
        return response()->json($shipment->events()->orderBy('event_time','desc')->get());
    }

    // Admin: add event
    public function store(Request $request, $shipmentId)
    {
        $shipment = Shipment::findOrFail($shipmentId);
        $data = $request->validate([
            'event_time'=>'required|date',
            'location'=>'nullable|string',
            'status'=>'nullable|string',
            'description'=>'nullable|string'
        ]);
        $data['shipment_id'] = $shipment->shipment_id;
        $event = ShipmentEvent::create($data);
        return response()->json($event,201);
    }
}
