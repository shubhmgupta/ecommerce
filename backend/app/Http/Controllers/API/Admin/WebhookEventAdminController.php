<?php

namespace App\Http\Controllers\API\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\WebhookEvent;
use App\Jobs\ProcessWebhookEvent;
use Illuminate\Support\Facades\Gate;
use Carbon\Carbon;

class WebhookEventAdminController extends Controller
{
    // List webhook events (paginated)
    public function index(Request $request)
    {
        $q = WebhookEvent::query();

        // Filters
        if ($request->filled('status')) {
            // allow comma-separated list of statuses
            $statuses = array_filter(array_map('trim', explode(',', $request->get('status'))));
            if (count($statuses) === 1) {
                $q->where('status', $statuses[0]);
            } else {
                $q->whereIn('status', $statuses);
            }
        }

        if ($request->filled('gateway')) {
            $q->where('gateway', $request->get('gateway'));
        }

        if ($request->filled('event_id')) {
            // partial match to help searching
            $q->where('event_id', 'like', '%'.$request->get('event_id').'%');
        }

        // Date range filter (received_at)
        $from = $request->get('from');
        $to = $request->get('to');
        try {
            if ($from) {
                $fromDt = Carbon::parse($from)->startOfDay();
                $q->where('received_at', '>=', $fromDt);
            }
            if ($to) {
                $toDt = Carbon::parse($to)->endOfDay();
                $q->where('received_at', '<=', $toDt);
            }
        } catch (\Exception $e) {
            // ignore invalid date formats and proceed without date filtering
        }

        // Sorting and pagination
        $sortBy = $request->get('sort_by', 'received_at');
        $order = strtolower($request->get('order', 'desc')) === 'asc' ? 'asc' : 'desc';

        $perPage = (int) $request->get('per_page', 25);
        $perPage = $perPage > 0 && $perPage <= 200 ? $perPage : 25;

        $q->orderBy($sortBy, $order);

        return response()->json($q->paginate($perPage));
    }

    // Show a single event
    public function show(Request $request, $id)
    {
        $event = WebhookEvent::findOrFail($id);
        return response()->json($event);
    }

    // Replay an event by dispatching the processing job again
    public function replay(Request $request, $id)
    {
        $event = WebhookEvent::findOrFail($id);
        // Reset status for replay
        $event->status = 'received';
        $event->processed_at = null;
        $event->save();

        ProcessWebhookEvent::dispatch($event->id);
        return response()->json(['message'=>'replayed']);
    }
}
