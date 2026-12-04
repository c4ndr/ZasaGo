<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\PartnerLedger;
use App\Models\RefundRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'users' => [
                'total'     => User::where('role', '!=', 'admin')->count(),
                'pelanggan' => User::where('role', 'pelanggan')->count(),
                'mitra'     => User::whereIn('role', ['mitra_motor', 'mitra_mobil'])->count(),
                'suspended' => User::where('status', 'suspended')->count(),
                'banned'    => User::where('status', 'banned')->count(),
            ],
            'ledger' => [
                'total_balance' => (float) PartnerLedger::sum('balance'),
                'total_debt'    => (float) PartnerLedger::where('balance', '<', 0)->sum('balance'),
            ],
            'refunds' => [
                'pending'      => RefundRequest::where('status', 'pending')->count(),
                'today'        => RefundRequest::where('status', 'processed')->whereDate('processed_at', today())->count(),
                'today_amount' => (float) RefundRequest::where('status', 'processed')->whereDate('processed_at', today())->sum('amount'),
            ],
        ]);
    }
}
