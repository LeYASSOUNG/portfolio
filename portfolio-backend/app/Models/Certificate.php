<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Certificate extends Model
{
    protected $fillable = ['title', 'issuer', 'issued_at', 'image', 'credential_url', 'description'];

    protected $casts = [
        'issued_at' => 'date:Y-m-d',
    ];
}
