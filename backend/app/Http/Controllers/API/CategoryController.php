<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Category;
use Illuminate\Http\Request;

class CategoryController extends Controller
{
    public function index(Request $request)
    {
        $query = Category::withCount('products');

        // Search functionality
        if ($request->filled('search')) {
            $searchTerm = $request->query('search');
            $query->where('name', 'like', "%{$searchTerm}%");
        }

        // Return categories with products count
        return response()->json($query->get());
    }

    public function show($id)
    {
        $category = Category::withCount('products')->find($id);
        
        if (!$category) {
            return response()->json(['message' => 'Category not found'], 404);
        }

        return response()->json(['category' => $category]);
    }

    public function showBySlug($slug)
    {
        $category = Category::withCount('products')->where('slug', $slug)->first();
        
        if (!$category) {
            return response()->json(['message' => 'Category not found'], 404);
        }

        return response()->json(['category' => $category]);
    }

    public function subcategories($id)
    {
        $category = Category::find($id);
        
        if (!$category) {
            return response()->json(['message' => 'Category not found'], 404);
        }

        $subcategories = Category::where('parent_id', $id)
            ->withCount('products')
            ->get();

        return response()->json(['subcategories' => $subcategories]);
    }

    public function products($id)
    {
        $category = Category::find($id);
        
        if (!$category) {
            return response()->json(['message' => 'Category not found'], 404);
        }

        // Get products directly in this category and in subcategories
        $subcategoryIds = Category::where('parent_id', $id)->pluck('category_id')->toArray();
        $allCategoryIds = array_merge([$id], $subcategoryIds);

        $products = \App\Models\Product::whereIn('category_id', $allCategoryIds)
            ->with(['images', 'category'])
            ->get();

        return response()->json(['products' => $products]);
    }
}
