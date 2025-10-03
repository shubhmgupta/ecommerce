<?php

namespace App\Http\Controllers\API\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Shipment;
use App\Models\ShipmentEvent;
use App\Models\Order;
use App\Models\User;
use App\Models\Address;

class OrdersAdminController extends Controller
{
    public function index(Request $request)
    {
        try {
            $query = Order::with(['user:id,name,email', 'items']);
            
            // Apply filters
            if ($request->has('status') && $request->status !== 'all') {
                $query->where('order_status', $request->status);
            }
            
            if ($request->has('search') && !empty($request->search)) {
                $search = $request->search;
                $query->where(function($q) use ($search) {
                    $q->where('order_id', 'like', "%{$search}%")
                      ->orWhereHas('user', function($userQuery) use ($search) {
                          $userQuery->where('name', 'like', "%{$search}%")
                                   ->orWhere('email', 'like', "%{$search}%");
                      });
                });
            }
            
            // Default sorting by creation date (newest first)
            // Note: Order model uses 'placed_at' as the created timestamp
            $sortBy = $request->get('sort_by', 'placed_at');
            $sortOrder = $request->get('sort_order', 'desc');
            $query->orderBy($sortBy, $sortOrder);
            
            // Pagination
            $perPage = $request->get('limit', 50);
            $orders = $query->paginate($perPage);
            
            // Transform the data for frontend
            $transformedOrders = $orders->getCollection()->map(function ($order) {
                return [
                    'id' => $order->order_id,
                    'customer_name' => $order->user->name ?? 'Guest',
                    'customer_email' => $order->user->email ?? 'N/A',
                    'total_amount' => $order->total_amount,
                    'status' => $order->order_status,
                    'payment_status' => $order->payment_status,
                    'items_count' => $order->items->count(),
                    'created_at' => $order->placed_at, // Use placed_at as created_at for frontend
                    'updated_at' => $order->updated_at
                ];
            });
            
            return response()->json([
                'orders' => $transformedOrders,
                'total' => $orders->total(),
                'totalPages' => $orders->lastPage(),
                'currentPage' => $orders->currentPage(),
                'perPage' => $orders->perPage()
            ]);
            
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Failed to fetch orders',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    public function show($id)
    {
        try {
            $order = Order::with([
                'user:id,name,email,phone',
                'items'
            ])
            ->where('order_id', $id)
            ->firstOrFail();
            
            // Get addresses if they exist
            $shippingAddress = null;
            $billingAddress = null;
            
            if ($order->shipping_address_id) {
                $shippingAddress = Address::find($order->shipping_address_id);
            }
            
            if ($order->billing_address_id) {
                $billingAddress = Address::find($order->billing_address_id);
            }
            
            // Transform the response
            $orderData = [
                'order_id' => $order->order_id,
                'order_number' => $order->order_number,
                'user' => $order->user,
                'total_amount' => $order->total_amount,
                'subtotal' => $order->subtotal,
                'discount_amount' => $order->discount_amount,
                'shipping_amount' => $order->shipping_amount,
                'tax_amount' => $order->tax_amount,
                'grand_total' => $order->grand_total,
                'currency' => $order->currency,
                'payment_method' => $order->payment_method,
                'payment_status' => $order->payment_status,
                'order_status' => $order->order_status,
                'placed_at' => $order->placed_at,
                'updated_at' => $order->updated_at,
                'shipping_address' => $shippingAddress,
                'billing_address' => $billingAddress,
                'items' => $order->items->map(function($item) {
                    return [
                        'product_name' => $item->product_name, // Already stored in order_items
                        'sku' => $item->sku, // SKU stored in order_items
                        'quantity' => $item->qty, // Correct field name from schema
                        'unit_price' => $item->unit_price,
                        'total_price' => $item->total_price,
                        'tax_rate' => $item->tax_rate,
                        'tax_amount' => $item->tax_amount,
                        'item_attributes' => $item->item_attributes ? json_decode($item->item_attributes, true) : null
                    ];
                })
            ];
            
            return response()->json($orderData);
            
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Failed to fetch order details',
                'message' => $e->getMessage()
            ], 500);
        }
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
    
    /**
     * Update order status
     */
    public function updateStatus(Request $request, $id)
    {
        try {
            $request->validate([
                'status' => 'required|in:payment_pending,payment_failed,pending,confirmed,processing,packed,shipped,out_for_delivery,delivered,cancelled,returned'
            ]);
            
            $order = Order::where('order_id', $id)->firstOrFail();
            $order->order_status = $request->status;
            $order->save();
            
            // Handle shipment creation for shipped orders
            if ($request->status === 'shipped') {
                $shipment = Shipment::firstOrCreate(
                    ['order_id' => $order->order_id],
                    ['status' => 'shipped']
                );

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
            
            return response()->json([
                'message' => 'Order status updated successfully',
                'order' => $order
            ]);
            
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Failed to update order status',
                'message' => $e->getMessage()
            ], 500);
        }
    }
    
    /**
     * Bulk update order status
     */
    public function bulkUpdateStatus(Request $request)
    {
        try {
            $request->validate([
                'order_ids' => 'required|array',
                'order_ids.*' => 'required|string',
                'status' => 'required|in:payment_pending,payment_failed,pending,confirmed,processing,packed,shipped,out_for_delivery,delivered,cancelled,returned'
            ]);
            
            $updated = 0;
            foreach ($request->order_ids as $orderId) {
                $order = Order::where('order_id', $orderId)->first();
                if ($order) {
                    $order->order_status = $request->status;
                    $order->save();
                    $updated++;
                    
                    // Handle shipment creation for shipped orders
                    if ($request->status === 'shipped') {
                        $shipment = Shipment::firstOrCreate(
                            ['order_id' => $order->order_id],
                            ['status' => 'shipped']
                        );

                        if ($shipment->events()->count() === 0) {
                            ShipmentEvent::create([
                                'shipment_id' => $shipment->shipment_id,
                                'event_time' => now()->toDateTimeString(),
                                'location' => 'Warehouse',
                                'status' => 'shipped',
                                'description' => 'Order marked shipped by admin (bulk update)'
                            ]);
                        }
                    }
                }
            }
            
            return response()->json([
                'message' => "Successfully updated {$updated} orders",
                'updated_count' => $updated
            ]);
            
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Failed to bulk update orders',
                'message' => $e->getMessage()
            ], 500);
        }
    }
    
    /**
     * Get order statistics for admin dashboard
     */
    public function stats()
    {
        try {
            $totalOrders = Order::count();
            $totalRevenue = Order::where('payment_status', 'paid')->sum('total_amount');
            $ordersByStatus = Order::selectRaw('order_status, count(*) as count')
                ->groupBy('order_status')
                ->get()
                ->pluck('count', 'order_status');
            
            return response()->json([
                'totalOrders' => $totalOrders,
                'totalRevenue' => $totalRevenue,
                'ordersByStatus' => $ordersByStatus
            ]);
            
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Failed to fetch order stats',
                'message' => $e->getMessage()
            ], 500);
        }
    }
}
