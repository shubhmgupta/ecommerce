<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;

class CheckCartItems extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'cart:check {user_id}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Check cart items for a user';

    /**
     * Execute the console command.
     *
     * @return int
     */
    public function handle()
    {
        $userId = $this->argument('user_id');
        
        $cart = \App\Models\Cart::where('user_id', $userId)->with('items')->first();
        
        if (!$cart) {
            $this->error("No cart found for user {$userId}");
            return Command::FAILURE;
        }
        
        $this->info("Cart ID: {$cart->cart_id}");
        $this->info("User ID: {$cart->user_id}");
        $this->info("Items count: " . $cart->items->count());
        
        if ($cart->items->count() > 0) {
            $this->table(['ID', 'Product ID', 'Variant ID', 'Qty', 'Price'], 
                $cart->items->map(function($item) {
                    return [
                        $item->cart_item_id ?? $item->id,
                        $item->product_id,
                        $item->variant_id ?? 'N/A',
                        $item->qty,
                        $item->price_at_add
                    ];
                })->toArray()
            );
        } else {
            $this->warn('No items in cart');
        }
        
        return Command::SUCCESS;
    }
}
