<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Banner extends Model
{
    use HasFactory;
    // Use plural table name 'banners' and default primary key 'id'
    protected $table = 'banners';
    protected $primaryKey = 'id';
    protected $fillable = ['title','subtitle','image_url','link','button_text','show_button','is_active','sort_order','show_title','show_subtitle'];
    public $timestamps = true;

    protected $casts = [
    'is_active' => 'boolean',
    'show_button' => 'boolean',
    'show_title' => 'boolean',
    'show_subtitle' => 'boolean',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];
}
