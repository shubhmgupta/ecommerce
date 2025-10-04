<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Category extends Model
{
    use HasFactory;

    protected $primaryKey = 'category_id';
    protected $fillable = ['name','slug','parent_id','image'];

    // Ensure image returns an absolute URL when stored as a /storage path
    protected $appends = [];

    public function getImageAttribute($value)
    {
        if (!$value) return null;
        // If already absolute (http/https) return as-is
        if (str_starts_with($value, 'http://') || str_starts_with($value, 'https://')) {
            return $value;
        }
        // If it's a storage relative path like /storage/..., convert to full URL
        if (str_starts_with($value, '/storage/') || str_starts_with($value, 'storage/')) {
            return url($value);
        }
        return $value;
    }

    public function products()
    {
        return $this->hasMany(Product::class,'category_id','category_id');
    }

    public function parent()
    {
        return $this->belongsTo(Category::class, 'parent_id', 'category_id');
    }

    public function children()
    {
        return $this->hasMany(Category::class, 'parent_id', 'category_id');
    }

    public function subcategories()
    {
        return $this->hasMany(Category::class, 'parent_id', 'category_id');
    }
}
