<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\Category;

class CategoryController extends Controller
{
    public function index()
    {
        // Return categories with a products_count to avoid loading all related products
        // which can be large and slow down admin pages. Use withCount for a lightweight count.
        return response()->json(Category::withCount('products')->get());
    }
}
