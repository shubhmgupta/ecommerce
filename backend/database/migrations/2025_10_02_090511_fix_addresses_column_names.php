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
        // Check which columns exist and rename them appropriately
        $columns = DB::select("SHOW COLUMNS FROM addresses");
        $columnNames = collect($columns)->pluck('Field')->toArray();
        
        // Use raw SQL to rename columns since Laravel's renameColumn doesn't work well with MySQL
        if (in_array('address_line1', $columnNames) && !in_array('address_line_1', $columnNames)) {
            DB::statement('ALTER TABLE addresses CHANGE address_line1 address_line_1 VARCHAR(255)');
        }
        
        if (in_array('address_line2', $columnNames) && !in_array('address_line_2', $columnNames)) {
            DB::statement('ALTER TABLE addresses CHANGE address_line2 address_line_2 VARCHAR(255)');
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Reverse the changes using raw SQL
        DB::statement('ALTER TABLE addresses CHANGE address_line_1 address_line1 VARCHAR(255)');
        DB::statement('ALTER TABLE addresses CHANGE address_line_2 address_line2 VARCHAR(255)');
    }
};
