<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;

class TestAdminData extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'admin:test-data';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Command description';

    /**
     * Execute the console command.
     *
     * @return int
     */
    public function handle()
    {
        $this->info('=== ADMIN DASHBOARD TEST DATA ===');
        
        $totalOrders = \App\Models\Order::count();
        $confirmedOrders = \App\Models\Order::where('order_status', 'confirmed')->count();
        $totalRevenue = \App\Models\Order::where('payment_status', 'completed')->sum('grand_total');
        $completedPayments = \App\Models\Payment::where('status', 'success')->count();
        
        $this->info("Total Orders: {$totalOrders}");
        $this->info("Confirmed Orders: {$confirmedOrders}");
        $this->info("Total Revenue: ₹" . number_format($totalRevenue, 2));
        $this->info("Successful Payments: {$completedPayments}");
        
        $this->info("\n=== RECENT ORDERS ===");
        $recentOrders = \App\Models\Order::with('user')
            ->orderBy('placed_at', 'desc')
            ->limit(5)
            ->get();
            
        foreach ($recentOrders as $order) {
            $userName = $order->user ? $order->user->name : 'N/A';
            $this->info("Order #{$order->order_id} - {$userName} - ₹{$order->grand_total} - {$order->payment_status}");
        }
        
        return Command::SUCCESS;
    }
}
