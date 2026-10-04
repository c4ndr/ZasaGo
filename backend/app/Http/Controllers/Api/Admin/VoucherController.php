<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Promo;
use App\Services\AuditLogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class VoucherController extends Controller
{
    private const MODULE_KEYS = [
        'zasamart', 'zasaride', 'zasafood', 'zasago', 'jastip', 'kirim_barang', 'zasahome', 'zasaserv',
    ];

    public function __construct(private AuditLogService $auditLogService) {}

    // "Voucher" di sini = promo yang punya discount_type (kode manual ATAU auto-apply) --
    // beda dari Promo murni banner/iklan (discount_type null), yang dikelola di AdminPromoController.
    // Dulu filternya whereNotNull('code'), tapi promo auto-apply (findAutoApply(), tanpa kode)
    // jadi tidak pernah muncul di sini -- diganti ke discount_type supaya kedua mode ikut tercakup.
    public function index(): JsonResponse
    {
        $vouchers = Promo::whereNotNull('discount_type')
            ->orderByDesc('id')
            ->get();

        return response()->json($vouchers);
    }

    private function rules(Request $request, ?int $ignoreId = null, bool $partial = false): array
    {
        $req = $partial ? ['sometimes', 'required'] : ['required'];

        // 'sometimes' di sini artinya: kalau $partial (update) dan field ini memang
        // tidak dikirim sama sekali, skip requiredIf-nya -- PATCH sebagian tidak boleh
        // dipaksa mengisi ulang code/discount_value yang tidak sedang diubah.
        $sometimesIfPartial = $partial ? ['sometimes'] : [];

        return [
            'code'               => [
                ...$sometimesIfPartial,
                Rule::requiredIf(fn () => !$request->boolean('auto_apply')),
                'nullable', 'string', 'max:50', 'alpha_dash',
                Rule::unique('promos', 'code')->ignore($ignoreId),
            ],
            'title'              => [...$req, 'string', 'max:120'],
            'discount_type'      => [...$req, 'in:fixed,percent,free_shipping'],
            'discount_value'     => [
                ...$sometimesIfPartial,
                Rule::requiredIf(fn () => in_array($request->input('discount_type'), ['fixed', 'percent'])),
                'nullable', 'integer', 'min:1',
            ],
            'max_discount'          => ['nullable', 'integer', 'min:0'],
            'min_order_amount'      => ['nullable', 'integer', 'min:0'],
            'max_uses'              => ['nullable', 'integer', 'min:1'],
            'max_uses_per_user'     => ['nullable', 'integer', 'min:1'],
            'expires_at'            => ['nullable', 'date'],
            'applicable_modules'    => ['nullable', 'array'],
            'applicable_modules.*'  => ['string', Rule::in(self::MODULE_KEYS)],
            'is_active'             => ['boolean'],
            // Auto-apply (tanpa kode) -- lihat PromoService::findAutoApply().
            'auto_apply'            => ['nullable', 'boolean'],
            'audience'              => ['nullable', 'in:all,new_user'],
            'new_user_window_days'  => ['nullable', 'integer', 'min:1', 'max:365'],
        ];
    }

    /** '' lolos validasi nullable tapi tetap string kosong -- rapikan sebelum create()/update(). */
    private function normalize(array $data): array
    {
        foreach (['code', 'max_discount', 'max_uses', 'max_uses_per_user', 'expires_at', 'audience'] as $f) {
            if (($data[$f] ?? null) === '') {
                $data[$f] = null;
            }
        }
        if (($data['discount_value'] ?? null) === '') {
            $data['discount_value'] = 0;
        }
        if (!empty($data['code'])) {
            $data['code'] = strtoupper($data['code']);
        }

        return $data;
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->normalize($request->validate($this->rules($request)));

        $voucher = Promo::create($data);

        $this->auditLogService->log($request->user(), 'create_voucher', $voucher, [], $voucher->toArray());

        return response()->json(['message' => 'Voucher berhasil dibuat.', 'data' => $voucher], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $voucher = Promo::whereNotNull('discount_type')->findOrFail($id);

        $data = $this->normalize($request->validate($this->rules($request, $id, partial: true)));

        $old = $voucher->toArray();
        $voucher->update($data);

        $this->auditLogService->log($request->user(), 'update_voucher', $voucher, $old, $voucher->fresh()->toArray());

        return response()->json(['message' => 'Voucher berhasil diperbarui.', 'data' => $voucher->fresh()]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $voucher = Promo::whereNotNull('discount_type')->findOrFail($id);

        $this->auditLogService->log($request->user(), 'delete_voucher', $voucher, $voucher->toArray(), []);
        $voucher->delete();

        return response()->json(['message' => 'Voucher berhasil dihapus.']);
    }
}
