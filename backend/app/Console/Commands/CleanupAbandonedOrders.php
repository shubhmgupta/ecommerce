<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\Order;
use Carbon\Carbon;

class CleanupAbandonedOrders extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'orders:cleanup-abandoned {--minutes=30 : Minutes after which pending orders are considered abandoned}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Clean up abandoned orders that are pending payment for too long';

    /**
     * Execute the console command.
     *
     * @return int
     */
    public function handle()
    {
        $minutes = $this->option('minutes');
        $cutoffTime = Carbon::now()->subMinutes($minutes);

        $abandonedOrders = Order::where('order_status', 'payment_pending')
            ->where('created_at', '<', $cutoffTime)
            ->with('payment')
            ->get();

        $count = $abandonedOrders->count();

        if ($count === 0) {
            $this->info('No abandoned orders found.');
            return Command::SUCCESS;
        }

        $this->info("Found {$count} abandoned orders. Cleaning up...");

        foreach ($abandonedOrders as $order) {
            // Update order status
            $order->update([
                'order_status' => 'cancelled',
                'payment_status' => 'failed'
            ]);

            // Update payment record if exists
            if ($order->payment) {
                $order->payment->update([
                    'status' => 'expired'
                ]);
            }

            $this->line("Cancelled order #{$order->order_number} (ID: {$order->order_id})");
        }

        $this->info("Successfully cleaned up {$count} abandoned orders.");
        return Command::SUCCESS;
    }
}
