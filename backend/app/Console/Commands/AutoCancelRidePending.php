<?php

namespace App\Console\Commands;

use App\Events\RideStatusUpdated;
use App\Models\AdminSetting;
use App\Models\RideOrder;
use App\Services\NotificationService;
use App\Services\RefundService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class AutoCancelRidePending extends Command
{
    protected $signature   = 'ride:auto-cancel-pending';
    protected $description = 'Auto-cancel ZasaRide order pending yang tidak diambil mitra melebihi batas waktu';

    public function __construct(
        private NotificationService $notif,
        private RefundService       $refundService,
    ) {
        parent::__construct();
    }

    public function handle(): void
    {
        $minutes = (int) (AdminSetting::where('key', 'ride_pending_timeout_minutes')->value('value') ?? 10);
        $cutoff  = now()->subMinutes($minutes);

        $orders = RideOrder::where('status', 'pending')
            ->where('created_at', '<=', $cutoff)
            ->get();

        foreach ($orders as $order) {
            try {
                DB::transaction(function () use ($order) {
                    $order->update([
                        'status'        => 'cancelled',
                        'cancel_reason' => 'Tidak ada driver yang tersedia. Silakan coba lagi.',
                        'cancelled_at'  => now(),
                    ]);

                    // Order Tripay yang SUDAH dibayar sebelum timeout (customer bayar lalu
                    // tidak ada mitra yang accept): uang sudah ditangkap gateway, ajukan
                    // refund request manual. COD atau Tripay belum dibayar: tidak ada reversal.
                    if ($order->payment_method === 'tripay' && $order->payment_status === 'paid') {
                        $this->refundService->requestRefund(
                            $order,
                            $order->customer,
                            (float) $order->fare + (float) $order->handling_fee,
                            "Auto-cancel ZasaRide #{$order->order_number}: tidak ada driver yang tersedia."
                        );
                    }
                });

                $fresh = $order->fresh(['customer']);
                broadcast(new RideStatusUpdated($fresh, 'pending'));

                // Beritahu pelanggan via push + in-app notification
                if ($fresh->customer) {
                    $this->notif->send(
                        $fresh->customer,
                        'ride_cancelled',
                        'Ride Dibatalkan',
                        "Order ZasaRide #{$fresh->order_number} dibatalkan karena tidak ada driver tersedia. Silakan coba lagi.",
                        ['order_id' => $fresh->id, 'module' => 'zasaride']
                    );
                }

                $this->info("Auto-cancel ride order #{$order->order_number}");
            } catch (\Throwable $e) {
                $this->error("Gagal cancel ride #{$order->order_number}: {$e->getMessage()}");
            }
        }

        $this->info("Ride auto-cancel selesai. {$orders->count()} order diproses.");
    }
}
