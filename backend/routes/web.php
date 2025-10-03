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
