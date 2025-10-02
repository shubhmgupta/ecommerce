<?php

namespace App\Http\Controllers\API\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Order;
use App\Models\User;
use App\Models\Product;
use App\Models\Payment;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class AdminDashboardController extends Controller
{
    /**
     * Get admin dashboard statistics
     */
    public function stats()
    {
        try {
            // Get comprehensive admin stats
            $totalOrders = Order::count();
            $totalUsers = User::where('role', '!=', 'admin')->count(); // Exclude admin users from count
            $totalProducts = Product::count();
            
            // Calculate total revenue from paid orders
            $totalRevenue = Order::where('payment_status', 'paid')
                ->sum('total_amount');
            
            // Get recent order counts by status
            $ordersByStatus = Order::select('order_status', DB::raw('count(*) as count'))
                ->groupBy('order_status')
                ->get()
                ->pluck('count', 'order_status')
                ->toArray();
            
            // Get monthly revenue for chart (last 6 months)
            $monthlyRevenue = Order::where('payment_status', 'paid')
                ->where('placed_at', '>=', Carbon::now()->subMonths(6))
                ->select(
                    DB::raw('MONTH(placed_at) as month'),
                    DB::raw('YEAR(placed_at) as year'),
                    DB::raw('SUM(total_amount) as revenue')
                )
                ->groupBy('year', 'month')
                ->orderBy('year', 'desc')
                ->orderBy('month', 'desc')
                ->get();
            
            // Get recent orders (last 10)
            $recentOrders = Order::with(['user:id,name,email'])
                ->orderBy('placed_at', 'desc')
                ->take(10)
                ->get();
            
            // System health indicators
            $systemHealth = [
                'database' => 'online',
                'payment_gateway' => 'active',
                'email_service' => 'warning', // You can make this dynamic based on actual service checks
                'storage' => 'online'
            ];
            
            return response()->json([
                'totalOrders' => $totalOrders,
                'totalUsers' => $totalUsers,
                'totalProducts' => $totalProducts,
                'totalRevenue' => $totalRevenue,
                'ordersByStatus' => $ordersByStatus,
                'monthlyRevenue' => $monthlyRevenue,
                'recentOrders' => $recentOrders,
                'systemHealth' => $systemHealth
            ]);
            
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Failed to fetch admin stats',
                'message' => $e->getMessage()
            ], 500);
        }
    }
    
    /**
     * Get admin profile information
     */
    public function profile(Request $request)
    {
        try {
            $admin = $request->user();
            
            // Get admin-specific stats
            $adminStats = [
                'last_login' => $admin->last_login_at,
                'orders_managed_today' => Order::whereDate('updated_at', today())->count(),
                'total_orders_managed' => Order::count(),
                'admin_since' => $admin->created_at
            ];
            
            return response()->json([
                'admin' => $admin,
                'stats' => $adminStats
            ]);
            
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Failed to fetch admin profile',
                'message' => $e->getMessage()
            ], 500);
        }
    }
    
    /**
     * Get system overview for admin
     */
    public function systemOverview()
    {
        try {
            // Database stats
            $dbStats = [
                'total_tables' => DB::select("SELECT COUNT(*) as count FROM information_schema.tables WHERE table_schema = DATABASE()")[0]->count ?? 0,
                'orders_table_size' => Order::count(),
                'users_table_size' => User::count(),
                'products_table_size' => Product::count()
            ];
            
            // Recent activity
            $recentActivity = [
                'new_orders_today' => Order::whereDate('placed_at', today())->count(),
                'new_users_today' => User::whereDate('created_at', today())->count(),
                'orders_updated_today' => Order::whereDate('updated_at', today())->count()
            ];
            
            // Performance metrics
            $performance = [
                'avg_order_value' => Order::where('payment_status', 'paid')->avg('total_amount') ?? 0,
                'conversion_rate' => $this->calculateConversionRate(),
                'customer_retention' => $this->calculateCustomerRetention()
            ];
            
            return response()->json([
                'database' => $dbStats,
                'activity' => $recentActivity,
                'performance' => $performance
            ]);
            
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Failed to fetch system overview',
                'message' => $e->getMessage()
            ], 500);
        }
    }
    
    /**
     * Calculate conversion rate (orders vs users)
     */
    private function calculateConversionRate()
    {
        $totalUsers = User::where('role', '!=', 'admin')->count();
        $usersWithOrders = User::whereHas('orders')->where('role', '!=', 'admin')->count();
        
        if ($totalUsers === 0) return 0;
        
        return round(($usersWithOrders / $totalUsers) * 100, 2);
    }
    
    /**
     * Calculate customer retention rate
     */
    private function calculateCustomerRetention()
    {
        // Users who made orders in last 30 days and had previous orders
        $returningCustomers = User::whereHas('orders', function($query) {
                $query->where('placed_at', '>=', Carbon::now()->subDays(30));
            })
            ->whereHas('orders', function($query) {
                $query->where('placed_at', '<', Carbon::now()->subDays(30));
            })
            ->count();
            
        $totalCustomersWithOrders = User::whereHas('orders')->count();
        
        if ($totalCustomersWithOrders === 0) return 0;
        
        return round(($returningCustomers / $totalCustomersWithOrders) * 100, 2);
    }
}