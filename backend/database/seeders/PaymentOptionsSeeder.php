<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class PaymentOptionsSeeder extends Seeder
{
    /**
     * Run the database seeds.
     *
     * @return void
     */
    public function run()
    {
        $paymentOptions = [
            [
                'gateway' => 'phonepe',
                'method_type' => 'upi',
                'display_name' => 'PhonePe UPI',
                'description' => 'Pay securely using PhonePe app with UPI',
                'icon' => '📱',
                'is_enabled' => true,
                'sort_order' => 1,
                'gateway_config' => [
                    'merchant_id' => env('PHONEPE_MERCHANT_ID'),
                    'salt_key' => env('PHONEPE_SALT_KEY'),
                    'salt_index' => env('PHONEPE_SALT_INDEX', 1),
                    'env' => env('PHONEPE_ENV', 'sandbox'),
                    'callback_url' => env('APP_URL') . '/api/payments/phonepe/callback',
                    'redirect_url' => env('FRONTEND_URL') . '/payment/success',
                ],
                'min_amount' => 1.00,
                'max_amount' => 100000.00,
                'fees_fixed' => 0,
                'fees_percentage' => 0,
                'supports_refund' => true,
                'supports_partial_refund' => true,
                'currency' => 'INR',
            ],
            [
                'gateway' => 'razorpay',
                'method_type' => 'card',
                'display_name' => 'Razorpay Cards',
                'description' => 'Multiple payment options through Razorpay gateway',
                'icon' => '💳',
                'is_enabled' => true,
                'sort_order' => 2,
                'gateway_config' => [
                    'key_id' => env('RAZORPAY_KEY'),
                    'key_secret' => env('RAZORPAY_SECRET'),
                    'webhook_secret' => env('RAZORPAY_WEBHOOK_SECRET'),
                    'callback_url' => env('APP_URL') . '/api/payments/razorpay/callback',
                ],
                'min_amount' => 1.00,
                'max_amount' => 1500000.00,
                'fees_fixed' => 2,
                'fees_percentage' => 2.4,
                'supports_refund' => true,
                'supports_partial_refund' => true,
                'currency' => 'INR',
            ],
            [
                'gateway' => 'internal',
                'method_type' => 'cod',
                'display_name' => 'Cash on Delivery',
                'description' => 'Pay cash when your order is delivered',
                'icon' => '💵',
                'is_enabled' => true,
                'sort_order' => 3,
                'gateway_config' => null,
                'min_amount' => 1.00,
                'max_amount' => 5000.00,
                'fees_fixed' => 50,
                'fees_percentage' => 0,
                'supports_refund' => true,
                'supports_partial_refund' => false,
                'currency' => 'INR',
            ],
            [
                'gateway' => 'internal',
                'method_type' => 'card',
                'display_name' => 'Credit/Debit Card',
                'description' => 'Pay directly with your saved cards',
                'icon' => '💳',
                'is_enabled' => true,
                'sort_order' => 4,
                'gateway_config' => null,
                'min_amount' => 1.00,
                'max_amount' => 200000.00,
                'fees_fixed' => 0,
                'fees_percentage' => 1.8,
                'supports_refund' => true,
                'supports_partial_refund' => true,
                'currency' => 'INR',
            ],
            [
                'gateway' => 'internal',
                'method_type' => 'upi',
                'display_name' => 'UPI Payment',
                'description' => 'Pay using your saved UPI IDs',
                'icon' => '📲',
                'is_enabled' => true,
                'sort_order' => 5,
                'gateway_config' => null,
                'min_amount' => 1.00,
                'max_amount' => 100000.00,
                'fees_fixed' => 0,
                'fees_percentage' => 0,
                'supports_refund' => true,
                'supports_partial_refund' => true,
                'currency' => 'INR',
            ],
            [
                'gateway' => 'internal',
                'method_type' => 'netbanking',
                'display_name' => 'Net Banking',
                'description' => 'Pay directly from your bank account',
                'icon' => '🏦',
                'is_enabled' => true,
                'sort_order' => 6,
                'gateway_config' => null,
                'min_amount' => 1.00,
                'max_amount' => 500000.00,
                'fees_fixed' => 5,
                'fees_percentage' => 1.2,
                'supports_refund' => true,
                'supports_partial_refund' => true,
                'currency' => 'INR',
            ]
        ];

        foreach ($paymentOptions as $option) {
            \App\Models\PaymentOption::updateOrCreate(
                [
                    'gateway' => $option['gateway'],
                    'method_type' => $option['method_type']
                ],
                $option
            );
        }
    }
}
