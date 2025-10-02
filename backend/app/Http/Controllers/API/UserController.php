<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use App\Models\Order;
use App\Models\Address;

class UserController extends Controller
{
    /**
     * Get user profile data
     */
    public function profile(Request $request)
    {
        $user = $request->user();
        
        return response()->json([
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'email_verified_at' => $user->email_verified_at,
            'phone' => $user->phone,
            'created_at' => $user->created_at,
            'updated_at' => $user->updated_at,
        ]);
    }

    /**
     * Update user profile
     */
    public function updateProfile(Request $request)
    {
        $user = $request->user();

        $request->validate([
            'name' => 'required|string|max:255',
            'email' => [
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique('users')->ignore($user->id),
            ],
            'phone' => 'nullable|string|max:20',
        ]);

        $user->update([
            'name' => $request->name,
            'email' => $request->email,
            'phone' => $request->phone,
        ]);

        return response()->json([
            'message' => 'Profile updated successfully',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'email_verified_at' => $user->email_verified_at,
                'phone' => $user->phone,
                'created_at' => $user->created_at,
                'updated_at' => $user->updated_at,
            ]
        ]);
    }

    /**
     * Update user password
     */
    public function updatePassword(Request $request)
    {
        $request->validate([
            'current_password' => 'required',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $user = $request->user();

        if (!Hash::check($request->current_password, $user->password)) {
            return response()->json([
                'message' => 'The current password is incorrect.',
                'errors' => [
                    'current_password' => ['The current password is incorrect.']
                ]
            ], 422);
        }

        $user->update([
            'password' => Hash::make($request->password),
        ]);

        return response()->json([
            'message' => 'Password updated successfully'
        ]);
    }

    /**
     * Get user dashboard stats
     */
    public function stats(Request $request)
    {
        try {
            $user = $request->user();
            
            // Get user orders with error handling
            $orders = collect();
            try {
                $orders = Order::where('user_id', $user->id)->get();
            } catch (\Exception $e) {
                \Log::error('Error fetching orders for user stats: ' . $e->getMessage());
            }
            
            // Calculate stats
            $totalOrders = $orders->count();
            $totalSpent = $orders->sum('grand_total') ?? 0;
            $pendingOrders = $orders->whereIn('order_status', ['pending', 'processing', 'confirmed'])->count();
            $completedOrders = $orders->whereIn('order_status', ['delivered', 'completed'])->count();
            
            // Get addresses count with error handling
            $addressesCount = 0;
            try {
                $addressesCount = Address::where('user_id', $user->id)->count();
            } catch (\Exception $e) {
                \Log::error('Error fetching addresses count for user stats: ' . $e->getMessage());
            }
            
            // Get recent orders (last 5) with error handling
            $recentOrders = collect();
            try {
                $recentOrders = Order::where('user_id', $user->id)
                    ->orderBy('created_at', 'desc')
                    ->limit(5)
                    ->get()
                    ->map(function ($order) {
                        return [
                            'order_id' => $order->id,
                            'order_number' => $order->order_number ?? 'N/A',
                            'grand_total' => $order->grand_total ?? 0,
                            'order_status' => $order->order_status ?? 'unknown',
                            'placed_at' => $order->created_at,
                        ];
                    });
            } catch (\Exception $e) {
                \Log::error('Error fetching recent orders for user stats: ' . $e->getMessage());
            }

            return response()->json([
                'stats' => [
                    'totalOrders' => $totalOrders,
                    'totalSpent' => (float) $totalSpent,
                    'pendingOrders' => $pendingOrders,
                    'completedOrders' => $completedOrders,
                ],
                'recentOrders' => $recentOrders,
                'addressesCount' => $addressesCount,
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'email_verified_at' => $user->email_verified_at,
                    'phone' => $user->phone ?? null,
                    'created_at' => $user->created_at,
                ]
            ]);
        } catch (\Exception $e) {
            \Log::error('Error in user stats endpoint: ' . $e->getMessage());
            return response()->json([
                'error' => 'Failed to fetch user stats',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Get account health and notifications
     */
    public function accountHealth(Request $request)
    {
        try {
            $user = $request->user();
            
            // Initialize counts with error handling
            $ordersCount = 0;
            $addressesCount = 0;
            $pendingOrders = 0;
            
            try {
                $ordersCount = Order::where('user_id', $user->id)->count();
            } catch (\Exception $e) {
                \Log::error('Error fetching orders count for account health: ' . $e->getMessage());
            }
            
            try {
                $addressesCount = Address::where('user_id', $user->id)->count();
            } catch (\Exception $e) {
                \Log::error('Error fetching addresses count for account health: ' . $e->getMessage());
            }
            
            try {
                $pendingOrders = Order::where('user_id', $user->id)
                    ->whereIn('order_status', ['pending', 'processing', 'confirmed'])
                    ->count();
            } catch (\Exception $e) {
                \Log::error('Error fetching pending orders for account health: ' . $e->getMessage());
            }
            
            // Calculate health score
            $healthScore = 70; // Base score
            $issues = [];
            
            if ($addressesCount > 0) {
                $healthScore += 15;
            } else {
                $issues[] = 'No saved addresses';
            }
            
            if ($ordersCount > 0) {
                $healthScore += 10;
            } else {
                $issues[] = 'No order history';
            }
            
            if ($user->email_verified_at) {
                $healthScore += 5;
            } else {
                $issues[] = 'Email not verified';
            }
            
            // Generate notifications
            $notifications = [];
            
            if ($pendingOrders > 0) {
                $notifications[] = [
                    'id' => 'pending-orders',
                    'type' => 'info',
                    'message' => "You have {$pendingOrders} pending order" . ($pendingOrders > 1 ? 's' : ''),
                    'action' => 'View Orders',
                    'href' => '/orders'
                ];
            }
            
            if ($addressesCount === 0) {
                $notifications[] = [
                    'id' => 'no-address',
                    'type' => 'warning',
                    'message' => 'Add a shipping address for faster checkout',
                    'action' => 'Add Address',
                    'href' => '/account/addresses'
                ];
            }
            
            if (!$user->email_verified_at) {
                $notifications[] = [
                    'id' => 'email-unverified',
                    'type' => 'warning',
                    'message' => 'Please verify your email address',
                    'action' => 'Verify Email',
                    'href' => '/account/verify-email'
                ];
            }

            return response()->json([
                'accountHealth' => [
                    'score' => min($healthScore, 100),
                    'issues' => $issues
                ],
                'notifications' => $notifications
            ]);
        } catch (\Exception $e) {
            \Log::error('Error in account health endpoint: ' . $e->getMessage());
            return response()->json([
                'error' => 'Failed to fetch account health',
                'message' => $e->getMessage()
            ], 500);
        }
    }
}
