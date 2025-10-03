<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminOrderController extends Controller
{
    /**
     * Get all orders with payment details for admin
     */
    public function index(Request $request)
    {
        $query = Order::with(['user', 'items.product', 'payments'])
            ->orderBy('placed_at', 'desc');

        // Filter by payment status if provided
        if ($request->has('payment_status')) {
            $query->where('payment_status', $request->payment_status);
        }

        // Filter by order status if provided
        if ($request->has('order_status')) {
            $query->where('order_status', $request->order_status);
        }

        // Filter by date range if provided
        if ($request->has('from_date')) {
            $query->whereDate('placed_at', '>=', $request->from_date);
        }
        if ($request->has('to_date')) {
            $query->whereDate('placed_at', '<=', $request->to_date);
        }

        // Search functionality
        if ($request->has('search') && $request->search) {
            $searchTerm = $request->search;
            $query->where(function($q) use ($searchTerm) {
                $q->where('order_number', 'like', "%{$searchTerm}%")
                  ->orWhere('order_id', 'like', "%{$searchTerm}%")
                  ->orWhereHas('user', function($userQuery) use ($searchTerm) {
                      $userQuery->where('name', 'like', "%{$searchTerm}%")
                               ->orWhere('email', 'like', "%{$searchTerm}%");
                  });
            });
        }

        $orders = $query->paginate(15);

        // Append items_count to each order for admin interface
        $orders->each(function ($order) {
            $order->append('items_count');
        });

        return response()->json([
            'success' => true,
            'orders' => $orders
        ]);
    }

    /**
     * Get detailed view of a specific order
     */
    public function show($orderId)
    {
        $order = Order::with([
            'user', 
            'items.product', 
            'payments',
            'shippingAddress'
        ])->findOrFail($orderId);

        return response()->json([
            'success' => true,
            'order' => $order
        ]);
    }

    /**
     * Get payment statistics for dashboard
     */
    public function getPaymentStats()
    {
        $stats = [
            'total_orders' => Order::count(),
            'confirmed_orders' => Order::where('order_status', 'confirmed')->count(),
            'pending_orders' => Order::where('order_status', 'pending')->count(),
            'completed_payments' => Payment::where('status', 'success')->count(),
            'failed_payments' => Payment::where('status', 'failed')->count(),
            'total_revenue' => Order::where('payment_status', 'completed')->sum('grand_total'),
            'today_orders' => Order::whereDate('placed_at', today())->count(),
            'today_revenue' => Order::where('payment_status', 'completed')
                ->whereDate('placed_at', today())
                ->sum('grand_total')
        ];

        // Recent confirmed payments
        $recentPayments = Order::with(['user', 'payments'])
            ->where('payment_status', 'completed')
            ->orderBy('updated_at', 'desc')
            ->limit(10)
            ->get();

        return response()->json([
            'success' => true,
            'stats' => $stats,
            'recent_payments' => $recentPayments
        ]);
    }

    /**
     * Update order status (admin only) with business logic validation
     */
    public function updateStatus(Request $request, $orderId)
    {
        $request->validate([
            'order_status' => 'required|in:payment_pending,payment_failed,pending,confirmed,processing,packed,shipped,out_for_delivery,delivered,cancelled,returned',
            'payment_status' => 'nullable|in:pending,initiated,completed,failed,refunded,declined'
        ]);

        $order = Order::findOrFail($orderId);
        $newStatus = $request->order_status;
        
        // Validate status transition based on business rules
        $validTransitions = $this->getValidStatusTransitions($order->order_status, $order->payment_status, $order->payment_method);
        
        if (!in_array($newStatus, $validTransitions)) {
            return response()->json([
                'success' => false,
                'message' => "Invalid status transition from {$order->order_status} to {$newStatus}",
                'valid_transitions' => $validTransitions
            ], 400);
        }

        // Update order status
        $order->update([
            'order_status' => $newStatus,
            'payment_status' => $request->payment_status ?? $order->payment_status
        ]);

        // Log the status change (optional - for audit trail)
        \Log::info("Order #{$orderId} status changed from {$order->order_status} to {$newStatus}");

        return response()->json([
            'success' => true,
            'message' => 'Order status updated successfully',
            'order' => $order
        ]);
    }

    /**
     * Get valid status transitions based on current status and payment info
     */
    private function getValidStatusTransitions($currentStatus, $paymentStatus, $paymentMethod)
    {
        // If payment failed, only allow cancelled or retry
        if (in_array($paymentStatus, ['failed', 'declined'])) {
            return ['payment_failed', 'cancelled'];
        }

        // If payment is pending
        if (in_array($paymentStatus, ['pending', 'initiated'])) {
            if ($paymentMethod === 'cod') {
                // COD can proceed to confirmed even with pending payment
                return ['confirmed', 'cancelled'];
            }
            // Online payments need payment completion first
            return ['payment_pending', 'cancelled'];
        }

        // Payment completed or COD - normal order flow
        switch ($currentStatus) {
            case 'payment_pending':
                return ['confirmed', 'cancelled'];
            case 'pending':
                return ['confirmed', 'cancelled'];
            case 'confirmed':
                return ['processing', 'cancelled'];
            case 'processing':
                return ['packed', 'cancelled'];
            case 'packed':
                return ['shipped', 'cancelled'];
            case 'shipped':
                return ['out_for_delivery', 'delivered', 'returned'];
            case 'out_for_delivery':
                return ['delivered', 'returned'];
            case 'delivered':
                return ['returned']; // Can only return after delivery
            case 'cancelled':
            case 'returned':
            case 'payment_failed':
                return []; // Final states - no further transitions
            default:
                return ['confirmed', 'cancelled'];
        }
    }
}