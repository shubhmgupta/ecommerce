<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class NotificationRecord extends Model
{
    use HasFactory;

    protected $table = 'notifications';
    protected $primaryKey = 'notification_id';
    protected $fillable = ['user_id','type','title','body','is_read','meta','created_at'];
    public $timestamps = false;

    protected $casts = [
        'is_read' => 'boolean',
        'meta' => 'array',
        'created_at' => 'datetime',
    ];
}
