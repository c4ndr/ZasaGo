<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\ServiceInterestPoll;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class ServiceInterestController extends Controller
{
    public function index(): JsonResponse
    {
        $rows = ServiceInterestPoll::select('service_key')
            ->selectRaw('COUNT(*) as total')
            ->selectRaw('SUM(CASE WHEN interested = 1 THEN 1 ELSE 0 END) as interested_count')
            ->selectRaw('SUM(CASE WHEN interested = 0 THEN 1 ELSE 0 END) as not_interested_count')
            ->groupBy('service_key')
            ->orderByDesc(DB::raw('SUM(CASE WHEN interested = 1 THEN 1 ELSE 0 END)'))
            ->get()
            ->map(fn ($r) => [
                'service_key'          => $r->service_key,
                'total'                => (int) $r->total,
                'interested_count'     => (int) $r->interested_count,
                'not_interested_count' => (int) $r->not_interested_count,
                'interested_percent'   => $r->total > 0 ? round($r->interested_count / $r->total * 100, 1) : 0,
            ]);

        return response()->json($rows);
    }
}
