<?php

namespace App\Services;

use App\Events\JastipOrderPlaced;
use App\Events\NewOrderAvailable;
use App\Events\OrderNoLongerAvailable;
use App\Events\OrderStatusUpdated;
use App\Models\AdminSetting;
use App\Models\JastipSession;
use App\Models\Order;
use App\Models\Promo;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class OrderService
{
    public function __construct(
        private PartnerLedgerService $partnerLedgerService,
        private TripayService        $tripayService,
        private RefundService        $refundService,
        private CommissionService    $commissionService,
        private NotificationService  $notifService,
        private PromoService         $promoService,
    ) {}

    // ─── Buat order master ──────────────────────────────────────────────────

    public function createMasterOrder(User $customer, array $data): Order
    {
        // Validasi promo sebelum transaksi -- kode manual menang kalau diisi,
        // kalau tidak baru coba auto-apply (mis. promo "gratis ongkir" user baru).
        $promoDiscount = 0;
        $validatedPromo = null;
        $shippingFeeInt = (int) $data['shipping_fee'];
        if (!empty($data['promo_code'])) {
            ['promo' => $validatedPromo, 'discount' => $promoDiscount] =
                $this->promoService->validate($customer, $data['promo_code'], 'zasago', $shippingFeeInt, $shippingFeeInt);
        } else {
            $auto = $this->promoService->findAutoApply($customer, 'zasago', $shippingFeeInt, $shippingFeeInt);
            if ($auto) {
                $validatedPromo = $auto['promo'];
                $promoDiscount  = $auto['discount'];
            }
        }

        $handlingFee = (int) AdminSetting::valueOf('handling_fee', 0);

        $order = DB::transaction(function () use ($customer, $data, $promoDiscount, $validatedPromo, $handlingFee) {
            $fee     = max(0, (float) $data['shipping_fee'] - $promoDiscount);
            $vtype   = $data['vehicle_type'];

            // Snapshot tarif saat order dibuat
            $baseSetting    = $vtype === 'motor' ? 'shipping_motor_base'   : 'shipping_mobil_base';
            $perKmSetting   = $vtype === 'motor' ? 'shipping_motor_per_km' : 'shipping_mobil_per_km';
            $commSetting    = 'commission_master_percent';
            $settings       = AdminSetting::whereIn('key', [$baseSetting, $perKmSetting, $commSetting])
                                ->pluck('value', 'key');

            // Validasi asuransi: item_value melebihi batas maksimal yang tidak diasuransikan
            $insuranceMax = (float) (AdminSetting::where('key', 'insurance_max_value')->value('value') ?? 200000);
            if (($data['item_value'] ?? 0) > $insuranceMax && !($data['requires_disclaimer'] ?? false)) {
                throw new \Exception("Nilai barang melebihi Rp " . number_format($insuranceMax, 0, ',', '.') . ". Wajib menyetujui disclaimer risiko pengiriman.");
            }

            // Tripay: tidak ada penahanan saldo -- uang customer ditangkap gateway saat bayar.
            // COD: bayar tunai saat barang diterima, tidak ada reversal finansial platform.

            return Order::create([
                'order_number'      => $this->generateOrderNumber(),
                'customer_id'       => $customer->id,
                'type'              => 'master',
                'status'            => 'pending',
                'is_jastip_enabled' => $data['is_jastip_enabled'] ?? false,
                'require_photo'     => $data['require_photo'] ?? false,
                'pickup_address'    => $data['pickup_address'],
                'pickup_lat'        => $data['pickup_lat'],
                'pickup_lng'        => $data['pickup_lng'],
                'dropoff_address'   => $data['dropoff_address'],
                'dropoff_lat'       => $data['dropoff_lat'],
                'dropoff_lng'       => $data['dropoff_lng'],
                'item_category_id'  => $data['item_category_id'] ?? null,
                'item_description'  => $data['item_description'],
                'item_value'        => $data['item_value'] ?? 0,
                'vehicle_type'      => $vtype,
                'requires_disclaimer' => $data['requires_disclaimer'] ?? false,
                'shipping_fee'      => $fee,
                'rate_base_fee'     => (float) ($settings[$baseSetting]  ?? 5000),
                'rate_per_km'       => (float) ($settings[$perKmSetting] ?? 3000),
                'commission_rate'   => (float) ($settings[$commSetting]  ?? 10),
                'payment_method'    => $data['payment_method'] ?? 'cod',
                'payment_status'    => 'pending',
                'promo_code'        => $data['promo_code'] ?? null,
                'discount_amount'   => $promoDiscount,
                'handling_fee'      => $handlingFee,
                'notes'             => $data['notes'] ?? null,
            ]);
        });

        if ($validatedPromo) {
            $this->promoService->use($validatedPromo, $customer, 'zasago', $order, $promoDiscount);
        }

        // Buat transaksi Tripay DI LUAR DB transaction (panggilan HTTP eksternal) —
        // hasil pay info ditempel ke $order agar ikut terserialisasi di response API.
        if ($order->payment_method === 'tripay') {
            $this->attachTripayPayment($order, $customer, (int) ($order->shipping_fee + $order->handling_fee), $data['channel'] ?? '');
        }

        // Broadcast setelah transaction commit — order sudah ada di DB
        broadcast(new NewOrderAvailable($order));

        return $order;
    }

    // Satu pintu untuk membuat transaksi Tripay atas sebuah Order (master/jastip)
    // dan menempelkan pay info ke objek Order supaya terbawa di response JSON controller.
    private function attachTripayPayment(Order $order, User $customer, int $amount, string $channel): void
    {
        $tx = $this->tripayService->createForPayable(
            $order,
            $customer,
            $amount,
            $channel,
            [['name' => 'Ongkir ZasaGo #' . $order->order_number, 'price' => $amount, 'quantity' => 1]]
        );

        // Field lengkap (termasuk merchant_ref/method/amount/status) -- dipakai
        // frontend TripayPaymentPanel buat polling status pembayaran.
        $order->payment = [
            'merchant_ref' => $tx->merchant_ref,
            'method'       => $tx->method,
            'amount'       => $tx->amount,
            'status'       => $tx->status,
            'pay_code'     => $tx->pay_code,
            'pay_url'      => $tx->pay_url,
            'qr_url'       => $tx->qr_url,
            'checkout_url' => $tx->checkout_url,
            'instructions' => $tx->instructions,
            'reference'    => $tx->reference,
            'expired_at'   => $tx->expired_at,
        ];
    }

    // Dipanggil dari luar jika perlu notify mitra tersedia
    public function notifyMitrasNewOrder(Order $order, array $mitras): void
    {
        foreach ($mitras as $mitra) {
            $this->notifService->newOrderAvailable($mitra, $order->order_number, $order->id);
        }
    }

    // ─── Buat order jastip ──────────────────────────────────────────────────

    public function createJastipOrder(User $customer, JastipSession $session, array $data, CorridorService $corridorService): Order
    {
        if (!$session->isActive()) {
            throw new \Exception('Sesi JastipQu sudah tidak aktif.');
        }
        if ($session->isFull()) {
            throw new \Exception('Kapasitas titipan mitra sudah penuh.');
        }

        // Validasi koridor
        if ($session->route_polyline) {
            [$valid, $reason] = $corridorService->isValidJastipRoute(
                $data['pickup_lat'], $data['pickup_lng'],
                $data['dropoff_lat'], $data['dropoff_lng'],
                $session->route_polyline,
                $session->corridor_width
            );
            if (!$valid) {
                throw new \Exception($reason);
            }
        }

        // Validasi promo sebelum transaksi -- kode manual menang kalau diisi,
        // kalau tidak baru coba auto-apply (mis. promo "gratis ongkir" user baru).
        $promoDiscount  = 0;
        $validatedPromo = null;
        $shippingFeeInt = (int) $data['shipping_fee'];
        if (!empty($data['promo_code'])) {
            ['promo' => $validatedPromo, 'discount' => $promoDiscount] =
                $this->promoService->validate($customer, $data['promo_code'], 'zasago', $shippingFeeInt, $shippingFeeInt);
        } else {
            $auto = $this->promoService->findAutoApply($customer, 'zasago', $shippingFeeInt, $shippingFeeInt);
            if ($auto) {
                $validatedPromo = $auto['promo'];
                $promoDiscount  = $auto['discount'];
            }
        }

        $handlingFee = (int) AdminSetting::valueOf('handling_fee', 0);

        $order = DB::transaction(function () use ($customer, $session, $data, $promoDiscount, $validatedPromo, $handlingFee) {
            $fee = max(0, (float) $data['shipping_fee'] - $promoDiscount);

            // Validasi asuransi untuk order jastip
            $insuranceMax = (float) (AdminSetting::where('key', 'insurance_max_value')->value('value') ?? 200000);
            if (($data['item_value'] ?? 0) > $insuranceMax && !($data['requires_disclaimer'] ?? false)) {
                throw new \Exception("Nilai barang melebihi Rp " . number_format($insuranceMax, 0, ',', '.') . ". Wajib menyetujui disclaimer risiko pengiriman.");
            }

            // Tripay: tidak ada penahanan saldo -- uang customer ditangkap gateway saat bayar.
            // COD: bayar tunai saat barang diterima, tidak ada reversal finansial platform.

            // Snapshot komisi saat order dibuat agar tidak terpengaruh perubahan admin setting
            $commRate = (float) (AdminSetting::where('key', 'commission_jastip_percent')->value('value') ?? 10.0);

            $order = Order::create([
                'order_number'      => $this->generateOrderNumber(),
                'customer_id'       => $customer->id,
                'mitra_id'          => $session->mitra_id,
                'jastip_session_id' => $session->id,
                'type'              => 'jastip',
                'status'            => 'accepted', // langsung accepted karena mitra sudah aktif
                'is_jastip_enabled' => false,
                'pickup_address'    => $data['pickup_address'],
                'pickup_lat'        => $data['pickup_lat'],
                'pickup_lng'        => $data['pickup_lng'],
                'dropoff_address'   => $data['dropoff_address'],
                'dropoff_lat'       => $data['dropoff_lat'],
                'dropoff_lng'       => $data['dropoff_lng'],
                'item_category_id'  => $data['item_category_id'] ?? null,
                'item_description'  => $data['item_description'],
                'item_value'        => $data['item_value'] ?? 0,
                'vehicle_type'      => $session->vehicle_type,
                'requires_disclaimer' => $data['requires_disclaimer'] ?? false,
                'shipping_fee'      => $fee,
                'commission_rate'   => $commRate,
                'payment_method'    => $data['payment_method'] ?? 'cod',
                'payment_status'    => 'pending',
                'accepted_at'       => now(),
                'notes'             => $data['notes'] ?? null,
                'promo_code'        => $data['promo_code'] ?? null,
                'discount_amount'   => $promoDiscount,
                'handling_fee'      => $handlingFee,
            ]);

            if ($validatedPromo) {
                $this->promoService->use($validatedPromo, $customer, 'zasago', $order, $promoDiscount);
            }

            // Update sesi: tambah jumlah jastip & akumulasi ongkir
            $session->increment('jastip_count');
            $session->increment('total_jastip_fee', $fee);
            $session->refresh();

            // Broadcast ke pelanggan master
            if ($session->master_order_id) {
                broadcast(new JastipOrderPlaced(
                    $session->master_order_id,
                    $order,
                    $session->jastip_count
                ));
            }

            $this->notifService->jastipOrderReceived($customer, $order->order_number, $order->id);

            return $order;
        });

        // Buat transaksi Tripay DI LUAR DB transaction (panggilan HTTP eksternal) —
        // hasil pay info ditempel ke $order agar ikut terserialisasi di response API.
        if ($order->payment_method === 'tripay') {
            $this->attachTripayPayment($order, $customer, (int) ($order->shipping_fee + $order->handling_fee), $data['channel'] ?? '');
        }

        return $order;
    }

    // ─── Mitra terima order master ──────────────────────────────────────────

    public function acceptOrder(Order $order, User $mitra): void
    {
        if ($order->status !== 'pending') {
            throw new \Exception('Order tidak dalam status pending.');
        }

        if ($order->payment_method === 'tripay' && $order->payment_status !== 'paid') {
            throw new \Exception('Order belum dibayar. Menunggu pembayaran Tripay dikonfirmasi.');
        }

        if (!$this->partnerLedgerService->canAcceptOrder($mitra)) {
            throw new \Exception('Utang komisi melebihi batas. Lunasi dulu sebelum menerima order baru.');
        }

        $order->update([
            'mitra_id'    => $mitra->id,
            'status'      => 'accepted',
            'accepted_at' => now(),
        ]);

        broadcast(new OrderStatusUpdated($order->fresh(), 'pending'));
        broadcast(new OrderNoLongerAvailable($order->id, $order->vehicle_type));

        $this->notifService->orderAccepted($order->customer, $order->order_number, $order->id);
    }

    // ─── Update status order oleh mitra ────────────────────────────────────

    public function updateStatus(Order $order, string $newStatus): void
    {
        // Cek foto sebelum masuk transaction (tidak butuh lock, hanya baca)
        if ($order->require_photo) {
            $photoGate = [
                'picked_up'   => ['stage' => 'pickup',   'label' => 'tiba di pickup'],
                'on_delivery' => ['stage' => 'packing',  'label' => 'barang dikemas'],
                'delivered'   => ['stage' => 'delivery', 'label' => 'sampai tujuan'],
            ];
            if (isset($photoGate[$newStatus])) {
                $gate = $photoGate[$newStatus];
                if (!$order->photos()->where('stage', $gate['stage'])->exists()) {
                    throw new \Exception("Wajib upload foto {$gate['label']} sebelum melanjutkan.");
                }
            }
        }

        // Auto-complete: mitra menandai selesai → langsung completed, tidak perlu konfirmasi customer
        $requestedStatus = $newStatus;
        if ($newStatus === 'delivered') {
            $newStatus = 'completed';
        }

        $timestamps = [
            'on_pickup'   => 'on_pickup_at',
            'picked_up'   => 'picked_up_at',
            'on_delivery' => 'on_delivery_at',
            'delivered'   => 'delivered_at',
            'completed'   => 'completed_at',
        ];

        $prevStatus = DB::transaction(function () use ($order, $requestedStatus, $newStatus, $timestamps) {
            // Lock baris order agar concurrent request (mis. mitra double-tap + admin force-complete)
            // tidak bisa keduanya lolos validasi status dan double-trigger finalizeOrder
            $locked = Order::lockForUpdate()->findOrFail($order->id);

            $allowed = $this->allowedNextStatus($locked->status);
            if (!in_array($requestedStatus, $allowed)) {
                throw new \Exception("Tidak bisa ubah status dari '{$locked->status}' ke '{$requestedStatus}'.");
            }

            $updateData = ['status' => $newStatus];
            if (!empty($timestamps[$newStatus])) {
                $updateData[$timestamps[$newStatus]] = now();
            }
            // Jika skip delivered → completed, isi delivered_at juga
            if ($requestedStatus === 'delivered' && $newStatus === 'completed') {
                $updateData['delivered_at'] = now();
            }

            $prev = $locked->status;
            $locked->update($updateData);

            // Sync objek $order agar caller mendapat data terbaru
            $order->setRawAttributes($locked->fresh()->getAttributes());

            if ($newStatus === 'completed') {
                $this->finalizeOrder($locked);
            }

            return $prev;
        });

        broadcast(new OrderStatusUpdated($order->fresh(), $prevStatus));

        $customer = $order->customer;
        match ($newStatus) {
            'accepted'    => $this->notifService->orderAccepted($customer, $order->order_number, $order->id),
            'on_pickup'   => $this->notifService->orderOnPickup($customer, $order->order_number, $order->id),
            'picked_up'   => $this->notifService->orderPickedUp($customer, $order->order_number, $order->id),
            'on_delivery' => $this->notifService->orderOnDelivery($customer, $order->order_number, $order->id),
            'completed'   => $this->notifService->orderCompleted($customer, $order->mitra, $order->order_number, $order->id),
            default       => null,
        };
    }

    // ─── Selesaikan order dan transfer saldo ────────────────────────────────

    private function finalizeOrder(Order $order): void
    {
        DB::transaction(function () use ($order) {
            $this->commissionService->applyCommission($order);
            $order->refresh();

            $mitra = $order->mitra;

            // Customer sudah bayar penuh di awal -- Tripay (gateway) atau COD (tunai saat
            // barang diterima). Tidak ada saldo tertahan, jadi tidak ada apa pun yang
            // perlu didebit dari customer di sini.

            // Mitra income: COD vs Tripay berbeda alurnya
            if ($mitra) {
                if ($order->payment_method === 'cod') {
                    // COD: mitra terima cash penuh dari pelanggan (termasuk biaya penanganan).
                    // Biaya penanganan bukan hak mitra -- ikut ditarik balik ke platform di sini,
                    // sama seperti komisi. Pakai chargeCommission agar order SELALU bisa diselesaikan
                    // meski saldo pas-pasan (saldo minus = hutang ke platform).
                    $commission = (float) $order->platform_commission + (float) $order->handling_fee;
                    if ($commission > 0) {
                        $this->partnerLedgerService->chargeCommission($mitra, $commission,
                            "Komisi platform order #{$order->order_number} (COD)", $order, 'zasago');
                    }
                } else {
                    $this->partnerLedgerService->creditIncome($mitra, (float) $order->mitra_income,
                        "Pendapatan order #{$order->order_number}", $order, 'zasago');
                }

                // Update total transaksi dan badge mitra
                $detail = $mitra->mitraDetail;
                if ($detail) {
                    $newTotal = $detail->total_transactions + 1;
                    $badge = match (true) {
                        $newTotal >= 50 => 'master',
                        $newTotal >= 10 => 'trusted',
                        default         => 'starter',
                    };
                    $detail->update(['total_transactions' => $newTotal, 'badge' => $badge]);
                }
            }

            $order->update(['payment_status' => 'paid']);

            // Jika order jastip: cek apakah master order selesai untuk hitung diskon
            if ($order->isJastip() && $order->jastipSession) {
                $this->checkAndApplyMasterDiscount($order->jastipSession);
            }
        });
    }

    // ─── Hitung dan terapkan diskon ke master setelah semua jastip selesai ─

    private function checkAndApplyMasterDiscount(JastipSession $session): void
    {
        $masterOrder = $session->masterOrder;
        if (!$masterOrder || !$masterOrder->is_jastip_enabled) return;

        $discount = $this->commissionService->calculateMasterDiscount($session);
        if ($discount <= 0) return;

        $masterOrder->update(['jastip_discount_applied' => $discount]);
    }

    // ─── Tutup sesi JastipQu ────────────────────────────────────────────────

    public function closeJastipSession(JastipSession $session, string $reason = 'manual'): void
    {
        $session->update([
            'status'        => 'closed',
            'closed_reason' => $reason,
            'closed_at'     => now(),
        ]);

        // Hitung diskon akhir untuk master
        $this->checkAndApplyMasterDiscount($session);
    }

    // ─── Cancel order ───────────────────────────────────────────────────────

    public function cancelOrder(Order $order, string $reason): void
    {
        DB::transaction(function () use ($order, $reason) {
            // Lock baris order agar status check dan update berjalan atomik
            // — mencegah double-cancel yang bisa double-trigger refund request
            $locked = Order::lockForUpdate()->findOrFail($order->id);

            if (in_array($locked->status, ['completed', 'cancelled'])) {
                throw new \Exception('Order tidak bisa dibatalkan.');
            }

            $prevStatus = $locked->status;

            // COD atau Tripay yang belum dibayar: tidak ada reversal finansial (uang
            // belum pernah berpindah ke platform). Tripay yang SUDAH paid: uang sudah
            // ditangkap gateway, ajukan refund request manual (diproses admin, bukan instan).
            $needsRefund = $locked->payment_method === 'tripay' && $locked->payment_status === 'paid';
            $refundAmount = (float) $locked->shipping_fee + (float) $locked->handling_fee;

            // Jika jastip: kurangi count di sesi
            if ($locked->isJastip() && $locked->jastipSession) {
                $session = $locked->jastipSession;
                $session->decrement('jastip_count');
                $session->decrement('total_jastip_fee', (float) $locked->shipping_fee);
            }

            $locked->update([
                'status'        => 'cancelled',
                'cancelled_at'  => now(),
                'cancel_reason' => $reason,
            ]);

            // Broadcast ke semua listener agar UI mitra & pelanggan langsung update
            broadcast(new OrderStatusUpdated($locked->fresh(), $prevStatus));

            if ($needsRefund) {
                $this->refundService->requestRefund($locked, $locked->customer, $refundAmount,
                    "Pembatalan order #{$locked->order_number}: {$reason}");
            }

            // Notifikasi ke mitra jika order sudah diterima — mungkin sedang di jalan
            if ($locked->mitra_id) {
                $this->notifService->orderCancelledForMitra($locked->mitra, $locked->order_number, $locked->id);
            }
        });
    }

    private function generateOrderNumber(): string
    {
        return 'ZG' . strtoupper(Str::random(8));
    }

    private function allowedNextStatus(string $current): array
    {
        return match ($current) {
            'accepted'    => ['on_pickup', 'cancelled'],
            'on_pickup'   => ['picked_up'],
            'picked_up'   => ['on_delivery'],
            'on_delivery' => ['delivered'],
            'delivered'   => ['completed'],
            default       => [],
        };
    }
}
