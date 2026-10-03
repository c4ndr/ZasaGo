<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ServiceInterestPoll;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ServiceInterestController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'service_key' => ['required', 'string', 'max:40'],
            'interested'  => ['required', 'boolean'],
        ]);

        ServiceInterestPoll::updateOrCreate(
            ['user_id' => $request->user()->id, 'service_key' => $data['service_key']],
            ['interested' => $data['interested']]
        );

        return response()->json(['message' => 'Terima kasih atas masukannya.']);
    }
}
