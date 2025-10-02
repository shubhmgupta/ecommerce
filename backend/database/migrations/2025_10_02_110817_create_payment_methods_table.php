<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * @return void
     */
    public function up()
    {
        Schema::create('payment_methods', function (Blueprint $table) {
            $table->id();
            $table->integer('user_id')->unsigned();
            $table->enum('type', ['card', 'upi', 'netbanking', 'wallet']);
            $table->string('name')->nullable(); // Display name for the method
            
            // Card-specific fields
            $table->string('card_type')->nullable(); // visa, mastercard, etc.
            $table->string('last_four')->nullable(); // Last 4 digits of card
            $table->string('expiry_month')->nullable();
            $table->string('expiry_year')->nullable();
            $table->string('cardholder_name')->nullable();
            
            // UPI-specific fields
            $table->string('upi_id')->nullable();
            
            // Net banking fields
            $table->string('bank_name')->nullable();
            $table->string('account_number_masked')->nullable(); // Masked account number
            $table->string('account_holder_name')->nullable();
            $table->string('ifsc_code')->nullable();
            
            // Wallet fields (PhonePe, Google Pay, etc.)
            $table->string('wallet_provider')->nullable();
            $table->string('wallet_identifier')->nullable(); // Phone number or email
            
            // Gateway integration fields
            $table->string('gateway_method_id')->nullable(); // ID from payment gateway
            $table->json('gateway_metadata')->nullable(); // Additional gateway-specific data
            
            // Security and status
            $table->boolean('is_default')->default(false);
            $table->boolean('is_verified')->default(false);
            $table->boolean('is_active')->default(true);
            $table->timestamp('verified_at')->nullable();
            $table->timestamp('last_used_at')->nullable();
            
            $table->timestamps();
            $table->softDeletes(); // Add soft deletes support
            
            // Indexes
            $table->index(['user_id', 'type']);
            $table->index(['user_id', 'is_default']);
        });
    }

    /**
     * Reverse the migrations.
     *
     * @return void
     */
    public function down()
    {
        Schema::dropIfExists('payment_methods');
    }
};
