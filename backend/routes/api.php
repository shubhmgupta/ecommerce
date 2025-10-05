<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\API\AuthController;
use App\Http\Controllers\API\ProductController;
use App\Http\Controllers\API\CategoryController;
use App\Http\Controllers\API\CartController;
use App\Http\Controllers\API\CheckoutController;
use App\Http\Controllers\API\AddressController;
use App\Http\Controllers\API\Admin\ProductAdminController;
use App\Http\Controllers\API\Admin\CategoryAdminController;
use App\Http\Controllers\API\Admin\AttributeDefinitionAdminController;
use App\Http\Controllers\API\Admin\AttributeValueAdminController;
use App\Http\Controllers\API\PaymentMethodController;
use App\Http\Controllers\API\PaymentOptionController;
use App\Http\Controllers\API\Admin\ProductAttributeAdminController;
use App\Http\Controllers\API\PaymentController;
use App\Http\Controllers\API\PaymentVerificationController;
use App\Http\Controllers\API\AdminOrderController;

// Auth routes
Route::post('register', [AuthController::class, 'register']);
Route::post('login', [AuthController::class, 'login']);
Route::post('forgot-password', [AuthController::class, 'forgotPassword']);
Route::post('reset-password', [AuthController::class, 'resetPassword']);
Route::post('email/verification-notification', [AuthController::class, 'resendVerificationEmail']);
Route::get('email/verify/{id}/{hash}', [AuthController::class, 'verifyEmail'])->name('verification.verify');

// Authenticated routes
Route::middleware('auth:sanctum')->get('/user', [AuthController::class, 'user']);
Route::middleware('auth:sanctum')->post('/logout', [AuthController::class, 'logout']);

Route::get('products',[ProductController::class,'index']);
Route::get('products/{id}',[ProductController::class,'show']);

Route::get('categories',[CategoryController::class,'index']);
Route::get('categories/{id}',[CategoryController::class,'show']);
Route::get('categories/slug/{slug}',[CategoryController::class,'showBySlug']);
Route::get('categories/{id}/subcategories',[CategoryController::class,'subcategories']);
Route::get('categories/{id}/products',[CategoryController::class,'products']);

Route::get('attributes',[App\Http\Controllers\API\AttributeController::class,'index']);
// Public banners for homepage
Route::get('banners', [\App\Http\Controllers\API\BannerController::class, 'index']);
Route::get('attributes/products',[App\Http\Controllers\API\AttributeController::class,'getProductAttributes']);

// User routes
Route::get('cart',[CartController::class,'getCart']);
Route::post('cart/items',[CartController::class,'addItem']);
Route::put('cart/items/{id}',[CartController::class,'updateItem']);
Route::delete('cart/items/{id}',[CartController::class,'removeItem']);

// payments (public list)
Route::get('payments',[PaymentController::class,'index']);
Route::get('payments/{id}',[PaymentController::class,'show']);

// public tracking endpoints
Route::get('tracking/number/{tracking_number}',[\App\Http\Controllers\API\TrackingController::class,'byTrackingNumber']);
Route::get('tracking/{shipment}',[\App\Http\Controllers\API\TrackingController::class,'statusById']);

Route::middleware('auth:sanctum')->group(function(){
    Route::post('checkout',[CheckoutController::class,'checkout']);
    
    // User profile management
    Route::get('profile', [\App\Http\Controllers\API\UserController::class, 'profile']);
    Route::put('profile', [\App\Http\Controllers\API\UserController::class, 'updateProfile']);
    Route::put('profile/password', [\App\Http\Controllers\API\UserController::class, 'updatePassword']);
    Route::get('profile/stats', [\App\Http\Controllers\API\UserController::class, 'stats']);
    Route::get('profile/health', [\App\Http\Controllers\API\UserController::class, 'accountHealth']);
    
    // user's orders
    Route::get('orders',[\App\Http\Controllers\API\OrderController::class,'index']);
    Route::get('orders/{id}',[\App\Http\Controllers\API\OrderController::class,'show']);
    Route::put('orders/{id}/addresses',[\App\Http\Controllers\API\OrderController::class,'updateAddresses']);
    Route::get('addresses',[AddressController::class,'index']);
    Route::post('addresses',[AddressController::class,'store']);
    Route::put('addresses/{id}',[AddressController::class,'update']);
    Route::delete('addresses/{id}',[AddressController::class,'destroy']);
    
    // payment methods (user)
    Route::resource('payment-methods', PaymentMethodController::class);
    Route::patch('payment-methods/{id}/default', [PaymentMethodController::class, 'setDefault']);
    
    // user's payments
    Route::get('my/payments',[PaymentController::class,'index']);
    Route::get('my/payments/{id}',[PaymentController::class,'show']);
});

// Admin routes
Route::middleware(['auth:sanctum','is_admin'])->prefix('admin')->group(function(){
    Route::apiResource('categories',CategoryAdminController::class);
    Route::apiResource('products',ProductAdminController::class);
    Route::post('products/full',[\App\Http\Controllers\API\Admin\ProductAdminController::class,'storeFull']);
        Route::put('products/{product}/full',[\App\Http\Controllers\API\Admin\ProductAdminController::class,'updateFull']);
    Route::apiResource('attributes',AttributeDefinitionAdminController::class);
    Route::apiResource('attribute-values',AttributeValueAdminController::class);
    // Banners admin
    Route::apiResource('banners', \App\Http\Controllers\API\Admin\BannerAdminController::class);
    Route::apiResource('coupons',\App\Http\Controllers\API\Admin\CouponAdminController::class);
    Route::get('products/{product}/attributes',[ProductAttributeAdminController::class,'index']);
    Route::post('products/{product}/attributes',[ProductAttributeAdminController::class,'store']);
    Route::delete('products/{product}/attributes/{attribute}',[ProductAttributeAdminController::class,'destroy']);
    Route::post('products/{product}/variants',[ProductAdminController::class,'addVariant']);
    Route::delete('products/{product}/variants/{variant}',[ProductAdminController::class,'deleteVariant']);
    Route::post('products/{product}/images',[ProductAdminController::class,'addImage']);
    
    // Admin Dashboard
    Route::get('dashboard/stats', [\App\Http\Controllers\API\Admin\AdminDashboardController::class, 'stats']);
    Route::get('dashboard/profile', [\App\Http\Controllers\API\Admin\AdminDashboardController::class, 'profile']);
    Route::get('dashboard/overview', [\App\Http\Controllers\API\Admin\AdminDashboardController::class, 'systemOverview']);
    
    // Orders admin
    Route::get('orders',[\App\Http\Controllers\API\Admin\OrdersAdminController::class,'index']);
    Route::get('orders/stats',[\App\Http\Controllers\API\Admin\OrdersAdminController::class,'stats']);
    Route::get('orders/{order}',[\App\Http\Controllers\API\Admin\OrdersAdminController::class,'show']);
    Route::put('orders/{order}',[\App\Http\Controllers\API\Admin\OrdersAdminController::class,'update']);
    Route::patch('orders/{order}/status',[\App\Http\Controllers\API\Admin\OrdersAdminController::class,'updateStatus']);
    Route::patch('orders/bulk-status',[\App\Http\Controllers\API\Admin\OrdersAdminController::class,'bulkUpdateStatus']);
    // payments admin
    Route::get('payments',[PaymentController::class,'adminIndex']);
    Route::put('payments/{id}',[PaymentController::class,'update']);
    // shipments admin
    Route::get('shipments',[\App\Http\Controllers\API\ShipmentController::class,'index']);
    Route::post('shipments',[\App\Http\Controllers\API\ShipmentController::class,'store']);
    Route::get('shipments/{shipment}',[\App\Http\Controllers\API\ShipmentController::class,'show']);
    Route::put('shipments/{shipment}',[\App\Http\Controllers\API\ShipmentController::class,'update']);
    // shipment events
    Route::get('shipments/{shipment}/events',[\App\Http\Controllers\API\ShipmentEventController::class,'index']);
    Route::post('shipments/{shipment}/events',[\App\Http\Controllers\API\ShipmentEventController::class,'store']);
    // Variant attribute management
    Route::get('products/{product}/variants/{variant}/attributes',[\App\Http\Controllers\API\Admin\VariantAttributeAdminController::class,'index']);
    Route::post('products/{product}/variants/{variant}/attributes',[\App\Http\Controllers\API\Admin\VariantAttributeAdminController::class,'store']);
    Route::delete('products/{product}/variants/{variant}/attributes/{attribute}',[\App\Http\Controllers\API\Admin\VariantAttributeAdminController::class,'destroy']);
    // Webhook events admin
    Route::get('webhook-events', [\App\Http\Controllers\API\Admin\WebhookEventAdminController::class, 'index']);
    Route::get('webhook-events/{id}', [\App\Http\Controllers\API\Admin\WebhookEventAdminController::class, 'show']);
    Route::post('webhook-events/{id}/replay', [\App\Http\Controllers\API\Admin\WebhookEventAdminController::class, 'replay']);
    
    // Payment options admin management
    Route::get('payment-options', [PaymentOptionController::class, 'adminIndex']);
    Route::post('payment-options', [PaymentOptionController::class, 'store']);
    Route::put('payment-options/{id}', [PaymentOptionController::class, 'update']);
    Route::patch('payment-options/{id}/toggle', [PaymentOptionController::class, 'toggle']);
    Route::delete('payment-options/{id}', [PaymentOptionController::class, 'destroy']);
});

// Public coupon check
Route::get('coupons/{code}',[\App\Http\Controllers\API\Admin\CouponAdminController::class,'show']);
// Coupon validation (returns per-user remaining when authenticated). Accepts optional ?subtotal=.
Route::get('coupons/{code}/validate',[\App\Http\Controllers\API\Admin\CouponAdminController::class,'validateCoupon']);

// Public payment options (available for customers)
Route::get('payment-options', [PaymentOptionController::class, 'index']);
Route::get('payment-options/grouped', [PaymentOptionController::class, 'grouped']);
Route::get('payment-options/{id}', [PaymentOptionController::class, 'show']);
Route::post('payment-options/{id}/calculate-fees', [PaymentOptionController::class, 'calculateFees']);

// Payment gateway webhooks (public endpoints)
Route::post('webhooks/payments/{gateway}', [\App\Http\Controllers\API\PaymentWebhookController::class, 'handle']);

// Payment verification (authenticated endpoints)
Route::middleware('auth:sanctum')->group(function(){
    Route::post('payment/verify/razorpay', [\App\Http\Controllers\API\PaymentVerificationController::class, 'verifyRazorpay']);
    Route::post('payment/verify/phonepe', [\App\Http\Controllers\API\PaymentVerificationController::class, 'verifyPhonePe']);
});

// Webhook routes (outside auth middleware)
Route::post('/webhooks/payments/phonepe', [\App\Http\Controllers\PaymentCallbackController::class, 'phonePeWebhook']);

Route::middleware('auth:sanctum')->group(function () {
    
    // Admin routes
    Route::prefix('admin')->group(function() {
        Route::get('orders', [\App\Http\Controllers\API\AdminOrderController::class, 'index']);
        Route::get('orders/{id}', [\App\Http\Controllers\API\AdminOrderController::class, 'show']);
        Route::put('orders/{id}/status', [\App\Http\Controllers\API\AdminOrderController::class, 'updateStatus']);
        Route::get('dashboard/stats', [\App\Http\Controllers\API\AdminOrderController::class, 'getPaymentStats']);
    });
});
