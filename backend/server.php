<?php
// Simple router for PHP's built-in webserver to forward requests to Laravel's public/index.php
// Place this file at the project root and run: php -S localhost:8000 server.php

$uri = urldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));

// Serve the requested resource as-is if it exists in the public directory
$publicPath = __DIR__ . '/public' . $uri;
if ($uri !== '/' && file_exists($publicPath) && is_file($publicPath)) {
    return false; // serve the file directly
}

// Otherwise, route the request to public/index.php
require_once __DIR__ . '/public/index.php';

?>
