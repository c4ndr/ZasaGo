<?php

namespace App\Http\Controllers\Api\Ride;

use App\Events\RideOrderPlaced;
use App\Events\RideStatusUpdated;
use App\Http\Controllers\Controller;
use App\Models\AdminSetting;
use App\Models\RideFare;
use App\Models\RideOrder;
use App\Models\User;
use App\Services\NotificationService;
use App\Services\PromoService;
use App\Services\RefundService;
use App\Services\TripayService;
use Illuminate\Support\Facades\Redis;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CustomerController extends Controller
{
    public function __construct(
        private NotificationService $notifService,
        private PromoService $promoService,
        private TripayService $tripayService,
        private RefundService $refundService,
    ) {}
    // Estimasi harga sebelum pesan
    public function estimate(Request $request): JsonResponse
    {
        $data = $request->validate([
            'vehicle_type'    => ['required', 'in:motor,mobil'],
            'pickup_lat'      => ['required', 'numeric', 'between:-90,90'],
            'pickup_lng'      => ['required', 'numeric', 'between:-180,180'],
            'destination_lat' => ['required', 'numeric', 'between:-90,90'],
            'destination_lng' => ['required', 'numeric', 'between:-180,180'],
        ]);

        $fare = RideFare::where('vehicle_type', $data['vehicle_type'])->where('is_active', true)->first();
        if (!$fare) return response()->json(['message' => 'Tarif tidak tersedia untuk kendaraan ini.'], 422);

        $straight = RideOrder::straightDistance(
            $data['pickup_lat'], $data['pickup_lng'],
            $data['destination_lat'], $data['destination_lng'],
        );
        $calc = $fare->calculateFare($straight);

        return response()->json([
            'vehicle_type'   => $data['vehicle_type'],
            'straight_km'    => round($straight, 2),
            'distance_km'    => $calc['distance_km'],
            'fare'           => $calc['fare'],
            'base_fare'      => (float) $fare->base_fare,
            'per_km_fare'    => (float) $fare->per_km_fare,
            'minimum_fare'   => (float) $fare->minimum_fare,
        ]);
    }

    // Buat order baru
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'vehicle_type'        => ['required', 'in:motor,mobil'],
            'ride_type'           => ['nullable', 'in:regular,school'],
            'passenger_name'      => ['nullable', 'string', 'max:100'],
            'school_name'         => ['nullable', 'string', 'max:150'],
            'pickup_address'      => ['required', 'string', 'max:255'],
            'pickup_lat'          => ['required', 'numeric', 'between:-90,90'],
            'pickup_lng'          => ['required', 'numeric', 'between:-180,180'],
            'destination_address' => ['required', 'string', 'max:255'],
            'destination_lat'     => ['required', 'numeric', 'between:-90,90'],
            'destination_lng'     => ['required', 'numeric', 'between:-180,180'],
            'payment_method'      => ['required', 'in:cod,tripay'],
            'channel'             => ['required_if:payment_method,tripay', 'string', 'max:50'],
            'promo_code'          => ['nullable', 'string', 'max:50'],
            'notes'               => ['nullable', 'string', 'max:255'],
        ]);

        if (($data['ride_type'] ?? 'regular') === 'school') {
            if (empty($data['passenger_name'])) return response()->json(['message' => 'Nama anak wajib diisi untuk antar sekolah.'], 422);
            if (empty($data['school_name']))    return response()->json(['message' => 'Nama sekolah wajib diisi.'], 422);
        }

        $user = $request->user();

        // Pastikan tidak ada ride aktif
        $active = RideOrder::where('customer_id', $user->id)
            ->whereIn('status', ['pending', 'accepted', 'on_pickup', 'on_ride'])
            ->exists();
        if ($active) return response()->json(['message' => 'Anda masih memiliki perjalanan yang aktif.'], 422);

        $fare = RideFare::where('vehicle_type', $data['vehicle_type'])->where('is_active', true)->first();
        if (!$fare) return response()->json(['message' => 'Tarif tidak tersedia.'], 422);

        $straight = RideOrder::straightDistance(
            $data['pickup_lat'], $data['pickup_lng'],
            $data['destination_lat'], $data['destination_lng'],
        );
        $calc = $fare->calculateFare($straight);

        // Validasi promo jika ada -- kode manual menang kalau diisi,
        // kalau tidak baru coba auto-apply (mis. promo "gratis ongkir" user baru).
        $promoDiscount = 0;
        $validatedPromo = null;
        $fareInt = (int) $calc['fare'];
        if (!empty($data['promo_code'])) {
            try {
                ['promo' => $validatedPromo, 'discount' => $promoDiscount] =
                    $this->promoService->validate($user, $data['promo_code'], 'zasaride', $fareInt, $fareInt);
            } catch (\Exception $e) {
                return response()->json(['message' => $e->getMessage()], 422);
            }
        } else {
            $auto = $this->promoService->findAutoApply($user, 'zasaride', $fareInt, $fareInt);
            if ($auto) {
                $validatedPromo = $auto['promo'];
                $promoDiscount  = $auto['discount'];
            }
        }

        $finalFare = max(0, (int) $calc['fare'] - $promoDiscount);
        $handlingFee = (int) AdminSetting::valueOf('handling_fee', 0);

        // Hitung ulang commission dan income dari finalFare (setelah promo),
        // bukan dari $calc yang dihitung dari fare sebelum promo. Biaya penanganan
        // TIDAK ikut jadi basis komisi -- itu murni platform, bukan hak mitra.
        $commissionRate   = (float) ($fare->commission_rate ?? 10);
        $finalCommission  = (int) round($finalFare * $commissionRate / 100);
        $finalMitraIncome = $finalFare - $finalCommission;

        // Tripay: tidak ada penahanan saldo -- uang customer ditangkap gateway saat bayar.
        // COD: bayar tunai saat sampai tujuan, tidak ada reversal finansial platform.

        try {
            $order = DB::transaction(function () use ($data, $user, $calc, $promoDiscount, $finalFare, $finalCommission, $finalMitraIncome, $validatedPromo, $handlingFee) {
                $order = RideOrder::create([
                    'order_number'        => RideOrder::generateNumber(),
                    'customer_id'         => $user->id,
                    'vehicle_type'        => $data['vehicle_type'],
                    'ride_type'           => $data['ride_type'] ?? 'regular',
                    'passenger_name'      => $data['passenger_name'] ?? null,
                    'school_name'         => $data['school_name'] ?? null,
                    'pickup_address'      => $data['pickup_address'],
                    'pickup_lat'          => $data['pickup_lat'],
                    'pickup_lng'          => $data['pickup_lng'],
                    'destination_address' => $data['destination_address'],
                    'destination_lat'     => $data['destination_lat'],
                    'destination_lng'     => $data['destination_lng'],
                    'distance_km'         => $calc['distance_km'],
                    'fare'                => $finalFare,
                    'platform_commission' => $finalCommission,
                    'mitra_income'        => $finalMitraIncome,
                    'payment_method'      => $data['payment_method'],
                    'status'              => 'pending',
                    'promo_code'          => $data['promo_code'] ?? null,
                    'discount_amount'     => $promoDiscount,
                    'handling_fee'        => $handlingFee,
                    'notes'               => $data['notes'] ?? null,
                ]);

                return $order;
            });
        } catch (\Exception $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        if ($validatedPromo) {
            $this->promoService->use($validatedPromo, $user, 'zasaride', $order, $promoDiscount);
        }

        // Buat transaksi Tripay DI LUAR DB transaction (panggilan HTTP eksternal) —
        // hasil pay info ditempel ke $order agar ikut terserialisasi di response API.
        if ($order->payment_method === 'tripay') {
            $amount = (int) ($order->fare + $order->handling_fee);
            $tx = $this->tripayService->createForPayable(
                $order,
                $user,
                $amount,
                $data['channel'],
                [['name' => 'ZasaRide #' . $order->order_number, 'price' => $amount, 'quantity' => 1]]
            );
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

        broadcast(new RideOrderPlaced($order))->toOthers();

        // FCM push ke semua mitra yang sesuai vehicle_type dan punya token
        $mitraRole = $order->vehicle_type === 'mobil' ? 'mitra_mobil' : 'mitra_motor';
        User::where('role', $mitraRole)->whereNotNull('fcm_token')
            ->each(fn($m) => $this->notifService->newOrderAvailable($m, $order->order_number, $order->id));

        return response()->json($order->load('customer'), 201);
    }

    // Daftar order customer
    public function index(Request $request): JsonResponse
    {
        $orders = RideOrder::where('customer_id', $request->user()->id)
            ->with(['mitra', 'customerRating'])
            ->latest()
            ->paginate(20);

        $orders->getCollection()->transform(function ($order) {
            $arr = $order->toArray();
            $arr['my_rating'] = $order->customerRating;
            unset($arr['customer_rating']);
            return $arr;
        });

        return response()->json($orders);
    }

    // Detail order
    public function show(Request $request, int $id): JsonResponse
    {
        $order = RideOrder::where('customer_id', $request->user()->id)
            ->with(['customer', 'mitra'])
            ->findOrFail($id);
        return response()->json($order);
    }

    // Batalkan order (hanya saat pending)
    public function cancel(Request $request, int $id): JsonResponse
    {
        $order = RideOrder::where('customer_id', $request->user()->id)
            ->whereIn('status', ['pending'])
            ->findOrFail($id);

        $prev = $order->status;
        $reason = $request->input('reason', 'Dibatalkan oleh pelanggan');
        DB::transaction(function () use ($order, $reason) {
            $order->update([
                'status'        => 'cancelled',
                'cancel_reason' => $reason,
                'cancelled_at'  => now(),
            ]);

            // COD atau Tripay yang belum dibayar: tidak ada reversal finansial.
            // Tripay yang sudah paid: uang sudah ditangkap gateway, ajukan refund
            // request manual (diproses admin, bukan instan).
            if ($order->payment_method === 'tripay' && $order->payment_status === 'paid') {
                $this->refundService->requestRefund(
                    $order,
                    $order->customer,
                    (float) $order->fare + (float) $order->handling_fee,
                    "Pembatalan ZasaRide #{$order->order_number} oleh pelanggan: {$reason}"
                );
            }
        });

        broadcast(new RideStatusUpdated($order, $prev));
        return response()->json(['message' => 'Order dibatalkan.']);
    }

    public function mitraLocation(Request $request, int $id): JsonResponse
    {
        $order = RideOrder::where('customer_id', $request->user()->id)->findOrFail($id);

        if (!$order->mitra_id) {
            return response()->json(['location' => null, 'gps_active' => false]);
        }

        $data = Redis::get("gps:mitra:{$order->mitra_id}");
        if (!$data) {
            return response()->json(['location' => null, 'gps_active' => false]);
        }

        return response()->json(['location' => json_decode($data, true), 'gps_active' => true]);
    }
}
