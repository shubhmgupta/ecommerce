<?php

namespace App\Http\Middleware;

use Illuminate\Auth\Middleware\Authenticate as Middleware;
use Illuminate\Support\Facades\Route;

class Authenticate extends Middleware
{
    /**
     * Get the path the user should be redirected to when they are not authenticated.
     *
     * @param  \Illuminate\Http\Request  $request
     * @return string|null
     */
    protected function redirectTo($request)
    {
        if (! $request->expectsJson()) {
            // Only attempt to generate the named login route if it exists.
            // In API-only setups the named web "login" route may not be defined
            // and calling route('login') would throw a RouteNotFoundException
            // which previously surfaced in the logs. Return null instead so
            // the framework returns a 401 for API requests and doesn't attempt
            // to redirect.
            if (Route::has('login')) {
                return route('login');
            }
            return null;
        }
    }
}
