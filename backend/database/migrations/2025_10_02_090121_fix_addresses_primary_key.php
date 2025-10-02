<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Check if the table still has address_id as primary key
        $columns = DB::select("SHOW COLUMNS FROM addresses");
        $hasAddressId = collect($columns)->where('Field', 'address_id')->isNotEmpty();
        $hasId = collect($columns)->where('Field', 'id')->isNotEmpty();
        
        if ($hasAddressId && !$hasId) {
            // If we still have address_id, rename it to id
            DB::statement('ALTER TABLE addresses CHANGE address_id id INT AUTO_INCREMENT');
        } elseif ($hasAddressId && $hasId) {
            // If we have both, drop address_id and keep id
            Schema::table('addresses', function (Blueprint $table) {
                $table->dropColumn('address_id');
            });
        }
        
        // Ensure the Address model uses the correct primary key
        // This will be handled by updating the model file
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Reverse the change - rename id back to address_id
        DB::statement('ALTER TABLE addresses CHANGE id address_id INT AUTO_INCREMENT');
    }
};
