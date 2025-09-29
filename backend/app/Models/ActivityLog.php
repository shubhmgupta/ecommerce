<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ActivityLog extends Model
{
    use HasFactory;

    protected $table = 'activity_logs';
    protected $primaryKey = 'log_id';
    protected $fillable = ['user_id','action','entity_type','entity_id','details','ip_address','created_at'];
    public $timestamps = false;

    protected $casts = [
        'details' => 'array',
        'created_at' => 'datetime',
    ];
}
