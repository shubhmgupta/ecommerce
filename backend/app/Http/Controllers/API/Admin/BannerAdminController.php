<?php

namespace App\Http\Controllers\API\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Banner;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;

class BannerAdminController extends Controller
{
    public function index(Request $request)
    {
        $perPage = (int) $request->query('per_page', 15);
        $banners = Banner::orderBy('sort_order','asc')->paginate($perPage);
        return response()->json($banners);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'title' => 'nullable|string|max:255',
            'subtitle' => 'nullable|string|max:255',
            'image' => 'sometimes|file|image|max:5120', // optional image upload
            'image_url' => 'nullable|string',
            'link' => 'nullable|string',
            'button_text' => 'nullable|string|max:255',
            'show_button' => 'sometimes|in:0,1,true,false,on,off',
            // Accept common boolean representations from FormData (0/1/true/false/on/off)
            'is_active' => 'sometimes|in:0,1,true,false,on,off',
            'sort_order' => 'nullable|integer',
            'show_title' => 'sometimes|in:0,1,true,false,on,off',
            'show_subtitle' => 'sometimes|in:0,1,true,false,on,off',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

    $data = $request->only(['title','subtitle','image_url','link','button_text','show_button','is_active','sort_order','show_title','show_subtitle']);
        // Coerce boolean-like strings into real booleans
        foreach (['is_active','show_title','show_subtitle','show_button'] as $key) {
            if ($request->has($key)) {
                $val = $request->input($key);
                // filter_var handles 'true','false','1','0','on','off'
                $bool = filter_var($val, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
                if (is_null($bool)) {
                    // fallback: treat '1' as true, otherwise false
                    $data[$key] = ($val === '1' || $val === 1) ? true : false;
                } else {
                    $data[$key] = $bool;
                }
            }
        }
        // Coerce sort_order numeric strings into integer (allow null/default)
        if ($request->has('sort_order')) {
            $so = $request->input('sort_order');
            if (is_numeric($so)) {
                $data['sort_order'] = (int) $so;
            } else {
                // remove invalid sort_order so DB default / previous value remains
                unset($data['sort_order']);
            }
        }
        if ($request->hasFile('image')) {
            $path = $request->file('image')->store('banners', 'public');
            // Use request root + storage path so URLs include any /public prefix when present
            $data['image_url'] = rtrim($request->root(), '/') . Storage::url($path);
        }
        $banner = Banner::create($data);

        return response()->json($banner, 201);
    }

    public function show($id)
    {
        $banner = Banner::findOrFail($id);
        return response()->json($banner);
    }

    public function update(Request $request, $id)
    {
        $banner = Banner::findOrFail($id);

        $validator = Validator::make($request->all(), [
            'title' => 'nullable|string|max:255',
            'subtitle' => 'nullable|string|max:255',
            'image' => 'sometimes|file|image|max:5120',
            'image_url' => 'sometimes|required|string',
            'link' => 'nullable|string',
            'button_text' => 'nullable|string|max:255',
            'show_button' => 'sometimes|in:0,1,true,false,on,off',
            'is_active' => 'sometimes|in:0,1,true,false,on,off',
            'sort_order' => 'integer',
            'show_title' => 'sometimes|in:0,1,true,false,on,off',
            'show_subtitle' => 'sometimes|in:0,1,true,false,on,off',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

    $data = $request->only(['title','subtitle','image_url','link','button_text','show_button','is_active','sort_order','show_title','show_subtitle']);
        // Coerce boolean-like strings into real booleans
        foreach (['is_active','show_title','show_subtitle','show_button'] as $key) {
            if ($request->has($key)) {
                $val = $request->input($key);
                $bool = filter_var($val, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
                if (is_null($bool)) {
                    $data[$key] = ($val === '1' || $val === 1) ? true : false;
                } else {
                    $data[$key] = $bool;
                }
            }
        }
        if ($request->hasFile('image')) {
            $path = $request->file('image')->store('banners', 'public');
            $data['image_url'] = rtrim($request->root(), '/') . Storage::url($path);
        }
        $banner->update($data);

        return response()->json($banner);
    }

    public function destroy($id)
    {
        $banner = Banner::findOrFail($id);
        $banner->delete();
        return response()->json(['message' => 'Banner deleted']);
    }
}
