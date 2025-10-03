<?php

use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Web Routes
|--------------------------------------------------------------------------
|
| Here is where you can register web routes for your application. These
| routes are loaded by the RouteServiceProvider within a group which
| contains the "web" middleware group. Now create something great!
|
*/

Route::get('/', function () {
    return view('welcome');
});

// PhonePe Payment Routes
Route::post('/payment/phonepe/callback', [App\Http\Controllers\PaymentCallbackController::class, 'phonePeCallback'])->name('phonepe.callback');
Route::get('/payment/phonepe/mock', [App\Http\Controllers\PaymentCallbackController::class, 'phonePeMock'])->name('phonepe.mock');

// Password reset route for email links (redirects to frontend)
Route::get('/password/reset/{token}', function ($token) {
    $email = request()->query('email');
    $frontendUrl = config('app.frontend_url', 'http://localhost:5173');
    return redirect()->away("{$frontendUrl}/reset-password?token={$token}&email={$email}");
})->name('password.reset');
