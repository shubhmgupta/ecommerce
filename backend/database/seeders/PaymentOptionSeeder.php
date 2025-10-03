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
                'method_type' => 'phonepe',
                'display_name' => 'PhonePe',
                'description' => 'Pay instantly with PhonePe UPI',
                'icon' => '📱',
                'is_enabled' => true,
                'sort_order' => 2,
                'min_amount' => 1,
                'max_amount' => 100000,
                'fees_fixed' => 0,
                'fees_percentage' => 0,
                'supports_refund' => true,
                'supports_partial_refund' => true,
                'currency' => 'INR',
                'gateway_config' => json_encode([
                    'merchant_id' => env('PHONEPE_MODE', 'mock') === 'mock' ? 'MOCK_MERCHANT' : env('PHONEPE_MERCHANT_ID', 'PGTESTPAYUAT86'),
                    'salt_key' => env('PHONEPE_SALT_KEY', '96434309-7796-489d-8924-ab56988a6076'),
                    'salt_index' => env('PHONEPE_SALT_INDEX', '1'),
                    'api_endpoint' => env('PHONEPE_API_ENDPOINT', 'https://api-preprod.phonepe.com/apis/pg-sandbox'),
                    'mode' => env('PHONEPE_MODE', 'mock')
                ])
            ],
            [
                'gateway' => 'razorpay',
                'method_type' => 'razorpay',
                'display_name' => 'Razorpay',
                'description' => 'Credit/Debit Card, UPI, Net Banking & Wallets',
                'icon' => '💳',  
                'is_enabled' => true,
                'sort_order' => 3,
                'min_amount' => 1,
                'max_amount' => 500000,
                'fees_fixed' => 0,
                'fees_percentage' => 2.95,
                'supports_refund' => true,
                'supports_partial_refund' => true,
                'currency' => 'INR',
                'gateway_config' => json_encode([
                    'key_id' => env('RAZORPAY_KEY_ID'),
                    'key_secret' => env('RAZORPAY_KEY_SECRET'),
                    'webhook_secret' => env('RAZORPAY_WEBHOOK_SECRET', ''),
                    'api_endpoint' => 'https://api.razorpay.com/v1'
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
