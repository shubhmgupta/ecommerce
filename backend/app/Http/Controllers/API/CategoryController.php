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
}
