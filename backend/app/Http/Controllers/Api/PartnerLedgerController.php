<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PartnerLedgerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Ledger pendapatan/komisi milik mitra/provider/seller/merchant sendiri — read-only,
 * tidak ada top up, tidak ada self-withdraw. Settle payout dilakukan admin manual
 * (lihat Admin\UserController::settlePayout/collectCommission).
 */
class PartnerLedgerController extends Controller
{
    public function __construct(private PartnerLedgerService $partnerLedgerService) {}

    public function summary(Request $request): JsonResponse
    {
        return response()->json($this->partnerLedgerService->getSummary($request->user()));
    }

    public function entries(Request $request): JsonResponse
    {
        return response()->json($this->partnerLedgerService->getEntries($request->user()));
    }
}
