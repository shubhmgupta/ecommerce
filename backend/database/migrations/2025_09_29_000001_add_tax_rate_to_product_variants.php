<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up()
    {
        if (! Schema::hasColumn('product_variants', 'tax_rate')) {
            Schema::table('product_variants', function (Blueprint $table) {
                $table->decimal('tax_rate', 5, 2)->default(0)->after('price');
            });
        }
    }

    public function down()
    {
        if (Schema::hasColumn('product_variants', 'tax_rate')) {
            Schema::table('product_variants', function (Blueprint $table) {
                $table->dropColumn('tax_rate');
            });
        }
    }
};
