<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Payment;
use App\Models\Order;
use Illuminate\Support\Facades\Auth;

class PaymentController extends Controller
{
    // User: list their payments
    public function index(Request $request)
    {
        $user = $request->user();
        $query = Payment::query();
        if ($user) {
            $query->where('user_id', $user->id);
        }
        return response()->json($query->orderBy('created_at','desc')->get());
    }

    // User: view a single payment (only owner or admin)
    public function show(Request $request, $id)
    {
        $payment = Payment::findOrFail($id);
        $user = $request->user();
        if ($user && ($user->role === 'admin' || $payment->user_id == $user->id)) {
            return response()->json($payment);
        }
        return response()->json(['message'=>'Forbidden'],403);
    }

    // Admin: update status / capture
    public function update(Request $request, $id)
    {
        $payment = Payment::findOrFail($id);
        $data = $request->only(['status','is_captured','gateway_payment_id','method_detail']);
        if (array_key_exists('is_captured', $data)) {
            $data['is_captured'] = (bool) $data['is_captured'];
        }
        $payment->update($data);

        // Optionally update related order payment_status
        if (isset($data['status'])) {
            $order = Order::find($payment->order_id);
            if ($order) {
                if ($data['status'] === 'success') {
                    $order->payment_status = 'paid';
                    $order->save();
                } elseif ($data['status'] === 'failed') {
                    $order->payment_status = 'failed';
                    $order->save();
                }
            }
        }

        return response()->json($payment);
    }

    // Admin: list all payments
    public function adminIndex(Request $request)
    {
        $q = Payment::orderBy('created_at','desc');
        return response()->json($q->paginate(25));
    }
}
