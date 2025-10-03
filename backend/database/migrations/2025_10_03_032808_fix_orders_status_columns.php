<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * @return void
     */
    public function up()
    {
        // Update existing data to prevent data loss
        DB::statement("UPDATE orders SET payment_status = 'pending' WHERE payment_status IS NULL OR payment_status = ''");
        DB::statement("UPDATE orders SET order_status = 'pending' WHERE order_status IS NULL OR order_status = ''");
        
        // Drop and recreate payment_status column
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn('payment_status');
        });
        
        Schema::table('orders', function (Blueprint $table) {
            $table->string('payment_status', 50)->default('pending')->after('payment_method');
        });
        
        // Drop and recreate order_status column
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn('order_status');
        });
        
        Schema::table('orders', function (Blueprint $table) {
            $table->string('order_status', 50)->default('pending')->after('payment_status');
        });
    }

    /**
     * Reverse the migrations.
     *
     * @return void
     */
    public function down()
    {
        // Drop the new columns
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['payment_status', 'order_status']);
        });
        
        // Recreate with original smaller sizes
        Schema::table('orders', function (Blueprint $table) {
            $table->string('payment_status', 20)->default('pending')->after('payment_method');
            $table->string('order_status', 20)->default('pending')->after('payment_status');
        });
    }
};
