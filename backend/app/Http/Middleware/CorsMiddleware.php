<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CorsMiddleware
{
    /**
     * Handle an incoming request.
     */
    public function handle(Request $request, Closure $next)
    {
        $origin = $request->headers->get('Origin');

        // Read allowed origins from env (comma-separated)
        $allowed = array_map('trim', explode(',', env('CORS_ALLOWED_ORIGINS', '')));
        $allowAll = in_array('*', $allowed, true);

        // Determine if this origin is allowed
        $allowOrigin = null;
        if ($origin && ($allowAll || in_array($origin, $allowed, true))) {
            $allowOrigin = $origin;
        } elseif ($allowAll) {
            $allowOrigin = '*';
        }

        $allowMethods = env('CORS_ALLOWED_METHODS', 'GET,POST,PUT,DELETE,OPTIONS');
        $allowHeaders = env('CORS_ALLOWED_HEADERS', 'X-Requested-With,Content-Type,X-Token-Auth,Authorization');
        $allowCredentials = filter_var(env('CORS_ALLOW_CREDENTIALS', 'true'), FILTER_VALIDATE_BOOLEAN);

        // Preflight - respond immediately
        if ($request->isMethod('OPTIONS')) {
            $response = response('', 200);
            if ($allowOrigin !== null) $response->headers->set('Access-Control-Allow-Origin', $allowOrigin);
            $response->headers->set('Access-Control-Allow-Methods', $allowMethods);
            $response->headers->set('Access-Control-Allow-Headers', $allowHeaders);
            if ($allowCredentials) $response->headers->set('Access-Control-Allow-Credentials', 'true');
            // Optional exposed headers
            $exposed = env('CORS_EXPOSED_HEADERS', '');
            if ($exposed !== '') $response->headers->set('Access-Control-Expose-Headers', $exposed);
            return $response;
        }

        // For normal requests, add CORS headers to response
        $response = $next($request);
        if ($allowOrigin !== null) $response->headers->set('Access-Control-Allow-Origin', $allowOrigin);
        $response->headers->set('Access-Control-Allow-Methods', $allowMethods);
        $response->headers->set('Access-Control-Allow-Headers', $allowHeaders);
        if ($allowCredentials) $response->headers->set('Access-Control-Allow-Credentials', 'true');
        $exposed = env('CORS_EXPOSED_HEADERS', '');
        if ($exposed !== '') $response->headers->set('Access-Control-Expose-Headers', $exposed);

        return $response;
    }
}
