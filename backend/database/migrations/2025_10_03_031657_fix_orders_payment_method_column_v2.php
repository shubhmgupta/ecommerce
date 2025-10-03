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
        // First, update existing data to prevent data loss
        DB::statement("UPDATE orders SET payment_method = 'cod' WHERE payment_method IS NULL OR payment_method = ''");
        
        Schema::table('orders', function (Blueprint $table) {
            // Drop the existing column and recreate with proper size
            $table->dropColumn('payment_method');
        });
        
        Schema::table('orders', function (Blueprint $table) {
            // Recreate with proper size
            $table->string('payment_method', 50)->default('cod')->after('currency');
        });
    }

    /**
     * Reverse the migrations.
     *
     * @return void
     */
    public function down()
    {
        Schema::table('orders', function (Blueprint $table) {
            // Drop the new column
            $table->dropColumn('payment_method');
        });
        
        Schema::table('orders', function (Blueprint $table) {
            // Recreate with original smaller size
            $table->string('payment_method', 20)->default('cod')->after('currency');
        });
    }
};
