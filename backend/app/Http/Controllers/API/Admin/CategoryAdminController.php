<?php

namespace App\Http\Controllers\API\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Category;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\DB;

class CategoryAdminController extends Controller
{
    public function index()
    {
        return response()->json(Category::all());
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:100',
            'slug' => 'required|string|max:150|unique:categories,slug',
            'parent_id' => 'nullable|integer|exists:categories,category_id',
            'image' => 'nullable|string',
        ]);

        // Handle base64 image data or 'remove' sentinel
        if (array_key_exists('image', $data)) {
            if ($data['image'] === 'remove') {
                $data['image'] = null;
            } elseif (is_string($data['image']) && strlen($data['image']) > 0) {
                // Accept either data:[mime];base64,XXX or raw base64 string
                $imgStr = $data['image'];
                $mime = null;
                $base64 = null;
                if (str_contains($imgStr, 'base64,')) {
                    // non-greedy match and DOTALL to allow newlines
                    if (preg_match('/^data:(.+?);base64,(.+)$/s', $imgStr, $matches)) {
                        $mime = $matches[1];
                        $base64 = $matches[2];
                    }
                } else {
                    $base64 = $imgStr;
                }

                if ($base64) {
                    $decoded = base64_decode($base64, true);
                    if ($decoded === false) {
                        return response()->json(['message' => 'Invalid base64 image data'], 422);
                    }
                    $ext = 'png';
                    if ($mime) {
                        $parts = explode('/', $mime);
                        $ext = $parts[1] ?? 'png';
                        // sanitize extension
                        $ext = preg_replace('/[^a-z0-9+]/i', '', $ext);
                        if ($ext === '') $ext = 'png';
                    }
                    try {
                        $filename = 'categories/' . uniqid() . '.' . $ext;
                        Storage::disk('public')->put($filename, $decoded);
                        $data['image'] = url(Storage::url($filename));
                    } catch (\Exception $e) {
                        return response()->json(['message' => 'Failed to store image'], 500);
                    }
                }
            }
        }

        $category = Category::create($data);
        return response()->json($category,201);
    }

    public function show($id)
    {
        return response()->json(Category::findOrFail($id));
    }

    public function update(Request $request,$id)
    {
        $category = Category::findOrFail($id);
        $data = $request->validate([
            'name' => 'sometimes|required|string|max:100',
            'slug' => "sometimes|required|string|max:150|unique:categories,slug,{$id},category_id",
            'parent_id' => 'nullable|integer|exists:categories,category_id',
            'image' => 'nullable|string',
        ]);

        // Handle image updates (base64 or remove)
        if (array_key_exists('image', $data)) {
            if ($data['image'] === 'remove') {
                // Delete previous file if it lives on public disk
                if ($category->image && str_starts_with($category->image, '/storage/')) {
                    $path = ltrim(str_replace('/storage/', '', $category->image), '/');
                    if (Storage::disk('public')->exists($path)) {
                        Storage::disk('public')->delete($path);
                    }
                }
                $data['image'] = null;
            } elseif (is_string($data['image']) && strlen($data['image']) > 0) {
                $imgStr = $data['image'];
                $mime = null;
                $base64 = null;
                if (str_contains($imgStr, 'base64,')) {
                    if (preg_match('/^data:(.+?);base64,(.+)$/s', $imgStr, $matches)) {
                        $mime = $matches[1];
                        $base64 = $matches[2];
                    }
                } else {
                    $base64 = $imgStr;
                }

                if ($base64) {
                    $decoded = base64_decode($base64, true);
                    if ($decoded === false) {
                        return response()->json(['message' => 'Invalid base64 image data'], 422);
                    }
                    $ext = 'png';
                    if ($mime) {
                        $parts = explode('/', $mime);
                        $ext = $parts[1] ?? 'png';
                        $ext = preg_replace('/[^a-z0-9+]/i', '', $ext);
                        if ($ext === '') $ext = 'png';
                    }
                    try {
                        $filename = 'categories/' . uniqid() . '.' . $ext;
                        Storage::disk('public')->put($filename, $decoded);
                        if ($category->image && str_starts_with($category->image, '/storage/')) {
                            $oldPath = ltrim(str_replace('/storage/', '', $category->image), '/');
                            if (Storage::disk('public')->exists($oldPath)) {
                                Storage::disk('public')->delete($oldPath);
                            }
                        }
                        $data['image'] = url(Storage::url($filename));
                    } catch (\Exception $e) {
                        return response()->json(['message' => 'Failed to store image'], 500);
                    }
                }
            }
        }

        $category->update($data);
        return response()->json($category);
    }

    public function destroy(Request $request, $id)
    {
        $category = Category::withCount('products')->findOrFail($id);

        // allow client to force deletion (e.g. ?force=1 or {force: true})
        $force = false;
        if ($request->query('force')) $force = true;
        if ($request->input('force')) $force = true;

        if ($category->products_count > 0 && ! $force) {
            return response()->json([
                'message' => "Category has {$category->products_count} product(s). To delete the category and its products, call this endpoint with ?force=1 or send {\"force\":true} in the request body."
            ], 409);
        }

        try {
            DB::transaction(function() use ($category, $force) {
                if ($category->products_count > 0 && $force) {
                    // delete products belonging to this category
                    $category->products()->delete();
                }

                // delete category (model events will run)
                $category->delete();
            });

            return response()->json(['message' => 'deleted']);
        } catch (\Exception $e) {
            return response()->json(['message' => 'Delete failed', 'error' => $e->getMessage()], 500);
        }
    }
}
