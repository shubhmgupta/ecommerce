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
        Schema::create('payment_options', function (Blueprint $table) {
            $table->id();
            $table->string('gateway'); // phonepe, razorpay, internal, etc.
            $table->string('method_type'); // card, upi, netbanking, wallet, cod, bnpl
            $table->string('display_name'); // User-friendly name
            $table->text('description')->nullable();
            $table->string('icon')->nullable(); // Icon class or emoji
            $table->boolean('is_enabled')->default(true);
            $table->integer('sort_order')->default(0);
            
            // Gateway configuration
            $table->json('gateway_config')->nullable(); // API keys, URLs, etc.
            
            // Features and limits
            $table->decimal('min_amount', 10, 2)->nullable();
            $table->decimal('max_amount', 10, 2)->nullable();
            $table->decimal('fees_fixed', 8, 2)->default(0);
            $table->decimal('fees_percentage', 5, 2)->default(0); // 0-100
            $table->boolean('supports_refund')->default(false);
            $table->boolean('supports_partial_refund')->default(false);
            $table->string('currency', 3)->default('INR');
            
            $table->timestamps();
            
            // Indexes
            $table->index(['is_enabled', 'sort_order']);
            $table->index(['gateway', 'method_type']);
            $table->index('method_type');
        });
    }

    /**
     * Reverse the migrations.
     *
     * @return void
     */
    public function down()
    {
        Schema::dropIfExists('payment_options');
    }
};
