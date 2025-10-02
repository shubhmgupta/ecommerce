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
        Schema::table('addresses', function (Blueprint $table) {
            // Add new columns that frontend expects
            $table->string('type', 20)->default('home')->after('user_id');
            $table->string('first_name', 100)->nullable()->after('label');
            $table->string('last_name', 100)->nullable()->after('first_name');
            $table->string('full_name', 200)->nullable()->after('last_name');
            $table->string('company', 150)->nullable()->after('full_name');
            
            // Add unified default column
            $table->boolean('is_default')->default(false)->after('address_line2');
        });
        
        // Update existing data - migrate recipient_name to first_name/last_name/full_name
        DB::statement("
            UPDATE addresses 
            SET 
                full_name = COALESCE(recipient_name, ''),
                first_name = CASE 
                    WHEN recipient_name IS NOT NULL AND recipient_name != '' 
                    THEN SUBSTRING_INDEX(recipient_name, ' ', 1)
                    ELSE ''
                END,
                last_name = CASE 
                    WHEN recipient_name IS NOT NULL AND LOCATE(' ', recipient_name) > 0 
                    THEN SUBSTRING(recipient_name, LOCATE(' ', recipient_name) + 1)
                    ELSE ''
                END,
                is_default = CASE 
                    WHEN is_default_shipping = 1 OR is_default_billing = 1 
                    THEN 1 
                    ELSE 0 
                END
        ");
        
        // Now remove old columns after migrating data
        Schema::table('addresses', function (Blueprint $table) {
            $table->dropColumn(['is_default_shipping', 'is_default_billing']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('addresses', function (Blueprint $table) {
            // Add back old columns
            $table->boolean('is_default_shipping')->default(false);
            $table->boolean('is_default_billing')->default(false);
            
            // Remove new columns
            $table->dropColumn(['type', 'first_name', 'last_name', 'full_name', 'company', 'is_default']);
        });
    }
};
