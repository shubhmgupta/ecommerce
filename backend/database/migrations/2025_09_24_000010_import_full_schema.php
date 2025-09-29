<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up()
    {
        // Try to load schema.sql from parent folder (workspace root) so you don't need to copy it.
        $paths = [
            base_path('schema.sql'),
            base_path('../schema.sql'),
            base_path('database/schema.sql'),
        ];

        $found = null;
        foreach ($paths as $p) {
            if (file_exists($p)) { $found = $p; break; }
        }

        if (! $found) {
            throw new RuntimeException("schema.sql not found. Place schema.sql in project root or one of: " . implode(',', $paths));
        }

        $sql = file_get_contents($found);
        DB::unprepared($sql);
    }

    public function down()
    {
        // Rolling back raw SQL is unsafe — keep empty. If you need safe down, implement drop statements.
    }
};
