<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;

class TestAdminAPI extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'admin:test-api';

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
        $this->info('=== TESTING ADMIN API ENDPOINTS ===');
        
        try {
            // Test AdminOrderController methods directly
            $controller = new \App\Http\Controllers\API\AdminOrderController();
            
            // Test getPaymentStats
            $statsRequest = new \Illuminate\Http\Request();
            $response = $controller->getPaymentStats();
            $statsData = $response->getData(true);
            
            if ($statsData['success']) {
                $this->info('✅ Dashboard stats endpoint working');
                $this->info("   Total orders: {$statsData['stats']['total_orders']}");
                $this->info("   Confirmed orders: {$statsData['stats']['confirmed_orders']}");
                $this->info("   Recent payments: " . count($statsData['recent_payments']));
            } else {
                $this->error('❌ Dashboard stats endpoint failed');
            }
            
            // Test index method
            $indexRequest = new \Illuminate\Http\Request();
            $indexResponse = $controller->index($indexRequest);
            $indexData = $indexResponse->getData(true);
            
            if ($indexData['success']) {
                $this->info('✅ Orders list endpoint working');
                $this->info("   Orders found: " . count($indexData['orders']['data']));
            } else {
                $this->error('❌ Orders list endpoint failed');
            }
            
        } catch (\Exception $e) {
            $this->error('❌ Error testing admin API: ' . $e->getMessage());
        }
        
        return Command::SUCCESS;
    }
}
