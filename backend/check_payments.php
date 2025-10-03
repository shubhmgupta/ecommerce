<?php<?php<?php require_once 'vendor/autoload.php'; use Illuminate\Database\Capsule\Manager as Capsule; \ = new Capsule; \->addConnection(include 'config/database.php'); \->setAsGlobal(); \->bootEloquent(); use App\Models\PaymentOption; foreach(PaymentOption::all() as \) { echo \->method_type . ' (' . \->gateway . ') - ' . (\->is_enabled ? 'ENABLED' : 'DISABLED') . PHP_EOL; }



require_once __DIR__ . '/vendor/autoload.php';

require_once __DIR__ . '/vendor/autoload.php';

$app = require_once __DIR__ . '/bootstrap/app.php';

$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();$app = require_once __DIR__ . '/bootstrap/app.php';

$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\PaymentOption;

use App\Models\PaymentOption;

echo "Payment Options in Database:\n";

echo "============================\n";echo "Payment Options in Database:\n";

echo "============================\n";

$options = PaymentOption::all();

$options = PaymentOption::all();

if ($options->isEmpty()) {

    echo "No payment options found.\n";if ($options->isEmpty()) {

} else {    echo "No payment options found.\n";

    foreach ($options as $option) {} else {

        $status = $option->is_enabled ? 'ENABLED' : 'DISABLED';    foreach ($options as $option) {

        echo "- {$option->display_name} ({$option->gateway}) - {$status}\n";        $status = $option->is_enabled ? 'ENABLED' : 'DISABLED';

        echo "  Type: {$option->method_type}\n";        echo "- {$option->display_name} ({$option->gateway}) - {$status}\n";

        echo "\n";        echo "  Type: {$option->method_type}\n";

    }        if ($option->gateway_config) {

}            $config = json_decode($option->gateway_config, true);
            echo "  Config: " . json_encode($config, JSON_PRETTY_PRINT) . "\n";
        }
        echo "\n";
    }
}