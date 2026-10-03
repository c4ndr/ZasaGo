<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ServiceInterestPoll extends Model
{
    protected $fillable = ['user_id', 'service_key', 'interested'];

    protected $casts = ['interested' => 'boolean'];

    public function user() { return $this->belongsTo(User::class); }
}
