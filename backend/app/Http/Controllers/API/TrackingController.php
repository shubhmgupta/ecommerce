<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Shipment;

class TrackingController extends Controller
{
    // Public: get shipment by tracking number
    public function byTrackingNumber($trackingNumber)
    {
        $shipment = Shipment::with('events')->where('tracking_number', $trackingNumber)->firstOrFail();
        // Provide current status and events
        $latest = $shipment->events()->orderBy('event_time','desc')->first();
        return response()->json([
            'shipment' => $shipment,
            'latest_event' => $latest
        ]);
    }

    // Public: get shipment status by shipment id
    public function statusById($id)
    {
        $shipment = Shipment::with('events')->findOrFail($id);
        $latest = $shipment->events()->orderBy('event_time','desc')->first();
        return response()->json([
            'shipment' => $shipment,
            'latest_event' => $latest
        ]);
    }
}
