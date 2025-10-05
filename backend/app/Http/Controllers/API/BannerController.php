<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Banner;

class BannerController extends Controller
{
    /**
     * Return active banners for the public homepage
     */
    public function index(Request $request)
    {
        $banners = Banner::where('is_active', true)->orderBy('sort_order', 'asc')->get();
        // Ensure image_url is absolute
        $root = rtrim(request()->root(), '/');
        $banners->transform(function($b) use ($root){
            if ($b->image_url && !preg_match('#^https?://#i', $b->image_url)) {
                // If image_url starts with '/storage' or '/public/storage' etc, prefix with root
                $b->image_url = $root . (strpos($b->image_url, '/') === 0 ? $b->image_url : ('/' . $b->image_url));
            }
            return $b;
        });
        return response()->json(['data' => $banners]);
    }
}
