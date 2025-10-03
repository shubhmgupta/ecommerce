<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use App\Models\PaymentOption;

class PaymentOptionSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $paymentOptions = [
            [
                'gateway' => 'cod',
                'method_type' => 'cod',
                'display_name' => 'Cash on Delivery',
                'description' => 'Pay when you receive your order',
                'icon' => '💵',
                'is_enabled' => true,
                'sort_order' => 1,
                'min_amount' => null,
                'max_amount' => null,
                'fees_fixed' => 0,
                'fees_percentage' => 0,
                'supports_refund' => false,
                'supports_partial_refund' => false,
                'currency' => 'INR',
            ],
            [
                'gateway' => 'phonepe',
                'method_type' => 'upi',
                'display_name' => 'PhonePe',
                'description' => 'Pay instantly with PhonePe UPI',
                'icon' => '📱',
                'is_enabled' => false, // Admin can enable this
                'sort_order' => 2,
                'min_amount' => 1,
                'max_amount' => 100000,
                'fees_fixed' => 0,
                'fees_percentage' => 0,
                'supports_refund' => true,
                'supports_partial_refund' => true,
                'currency' => 'INR',
                'gateway_config' => json_encode([
                    'app_id' => '',
                    'merchant_id' => '',
                    'salt_key' => '',
                    'salt_index' => '',
                ])
            ],
            [
                'gateway' => 'razorpay',
                'method_type' => 'gateway',
                'display_name' => 'Razorpay',
                'description' => 'Credit/Debit Card, UPI, Net Banking & Wallets',
                'icon' => '💳',  
                'is_enabled' => false, // Admin can enable this
                'sort_order' => 3,
                'min_amount' => 1,
                'max_amount' => 500000,
                'fees_fixed' => 0,
                'fees_percentage' => 2.95,
                'supports_refund' => true,
                'supports_partial_refund' => true,
                'currency' => 'INR',
                'gateway_config' => json_encode([
                    'key_id' => '',
                    'key_secret' => '',
                    'webhook_secret' => '',
                ])
            ]
        ];

        foreach ($paymentOptions as $option) {
            PaymentOption::updateOrCreate(
                ['gateway' => $option['gateway']],
                $option
            );
        }
    }
}