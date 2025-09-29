<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class IdempotencyKey extends Model
{
    use HasFactory;

    protected $table = 'idempotency_keys';
    protected $primaryKey = 'key_id';
    public $incrementing = false;
    protected $keyType = 'string';
    protected $fillable = ['key_id','user_id','created_at','last_used_at','response_snapshot'];
    public $timestamps = false;

    protected $casts = [
        'response_snapshot' => 'array',
        'created_at' => 'datetime',
        'last_used_at' => 'datetime',
    ];
}
