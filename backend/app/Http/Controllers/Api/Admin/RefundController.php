<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\RefundRequest;
use App\Services\AuditLogService;
use App\Services\RefundService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RefundController extends Controller
{
    public function __construct(
        private RefundService   $refundService,
        private AuditLogService $auditLogService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $status = $request->query('status', 'pending');

        $refunds = RefundRequest::with('user:id,name,email,phone')
            ->when($status !== 'all', fn ($q) => $q->where('status', $status))
            ->latest()
            ->paginate(20);

        return response()->json($refunds);
    }

    public function process(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'status' => ['required', 'in:processed,rejected'],
            'notes'  => ['nullable', 'string', 'max:255'],
        ]);

        $refund = RefundRequest::findOrFail($id);
        $admin  = $request->user();

        $this->refundService->process($refund, $admin, $data['status'], $data['notes'] ?? null);

        $this->auditLogService->log($admin, 'process_refund', $refund, [], $data);

        return response()->json(['message' => 'Refund berhasil diperbarui.', 'data' => $refund->fresh()]);
    }
}
