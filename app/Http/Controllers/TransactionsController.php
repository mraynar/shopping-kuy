<?php

namespace App\Http\Controllers;

use App\Models\Cart;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;
use Inertia\Response;
use Illuminate\Http\RedirectResponse;
use Midtrans\Config;
use Midtrans\Snap;
use Midtrans\Notification;
use Midtrans\Transaction;

class TransactionsController extends Controller
{
    public function cart(): Response
    {
        return Inertia::render('Transactions/CartPage', [
            'cartItems' => $this->getCartItems()
        ]);
    }

    public function addToCart(Request $request): RedirectResponse
    {
        $request->validate([
            'product_id' => 'required|exists:products,id',
            'quantity' => 'required|integer|min:1',
            'type' => 'nullable|string'
        ]);

        $userId = Auth::id();
        $productId = $request->input('product_id');
        $product = Product::query()->where('id', $productId)->first();

        if (!$product || !$product->is_available || $product->stock < 1) {
            return redirect()->back()->withErrors(['cart' => 'Produk sedang tidak tersedia atau stok habis.']);
        }

        $cart = Cart::query()
            ->where('user_id', $userId)
            ->where('product_id', $productId)
            ->first();

        if ($cart) {
            $newQty = $request->input('type') === 'update'
                ? (int) $request->quantity
                : $cart->quantity + (int) $request->quantity;

            if ($newQty > $product->stock) {
                return redirect()->back()->withErrors(['cart' => "Stok hanya tersedia {$product->stock} item."]);
            }

            $cart->quantity = $newQty;
            $cart->save();
        } else {
            if ((int) $request->quantity > $product->stock) {
                return redirect()->back()->withErrors(['cart' => "Stok hanya tersedia {$product->stock} item."]);
            }

            Cart::query()->create([
                'user_id' => $userId,
                'product_id' => $productId,
                'quantity' => (int) $request->quantity,
            ]);
        }

        return redirect()->back();
    }

    public function removeFromCart(string $id): RedirectResponse
    {
        Cart::query()->where('id', $id)->where('user_id', Auth::id())->delete();
        return redirect()->route('cart.index');
    }

    public function checkout(): Response
    {
        return Inertia::render('Transactions/CheckoutPage', [
            'cartItems' => $this->getCartItems()
        ]);
    }

    public function getShippingCost(Request $request)
    {
        $request->validate([
            'destination' => 'required',
            'weight'      => 'required|integer|min:1',
            'courier'     => 'required|string',
        ]);

        // RajaOngkir Komerce minimum weight adalah 1000g
        $weight = max((int) $request->weight, 1000);

        try {
            $payload = [
                'origin'      => config('services.rajaongkir.origin_id', env('RAJAONGKIR_ORIGIN_ID', '17473')),
                'destination' => $request->destination,
                'weight'      => $weight,
                'courier'     => $request->courier,
            ];

            Log::info('RAJAONGKIR COST REQUEST', $payload);

            $baseUrl = rtrim(config('services.rajaongkir.base_url', 'https://rajaongkir.komerce.id/api/v1/'), '/');
            $response = Http::withHeaders([
                'key' => config('services.rajaongkir.key'),
            ])->asForm()->post("{$baseUrl}/calculate/domestic-cost", $payload);

            $data = $response->json();

            Log::info('RAJAONGKIR COST RESPONSE', [
                'status'     => $response->status(),
                'meta_code'  => $data['meta']['code'] ?? null,
                'data_count' => count($data['data'] ?? []),
            ]);

            if (($data['meta']['code'] ?? 0) !== 200) {
                Log::warning('RAJAONGKIR COST: meta code not 200', $data);
                return response()->json([], 422);
            }

            // Normalize ke format flat: [{service, description, cost, etd}]
            $services = collect($data['data'] ?? [])->map(function ($item) {
                return [
                    'service'     => $item['courier_service_code'] ?? $item['service'] ?? '',
                    'description' => $item['description'] ?? '',
                    'cost'        => (int) ($item['cost'] ?? 0),
                    'etd'         => $item['etd'] ?? '-',
                ];
            })->values()->toArray();

            return response()->json($services);
        } catch (\Throwable $e) {
            Log::error('RajaOngkir Cost Error: ' . $e->getMessage());
            return response()->json([], 500);
        }
    }

    public function placeOrder(Request $request)
    {
        $request->validate([
            'courier'       => 'required|string',
            'service'       => 'required|string',
            'shipping_cost' => 'required|integer',
            'payment_type'  => 'required|string',
            'item_ids'      => 'required|array'
        ]);

        $user = Auth::user();

        $itemsToOrder = Cart::query()
            ->with('product')
            ->whereIn('id', $request->item_ids)
            ->where('user_id', $user->id)
            ->get();

        if ($itemsToOrder->isEmpty()) {
            return response()->json([
                'message' => 'Tidak ada item terpilih'
            ], 422);
        }

        // Validasi ketersediaan & stok sebelum membuat order
        foreach ($itemsToOrder as $item) {
            if (!$item->product || !$item->product->is_available || $item->product->stock < $item->quantity) {
                return response()->json([
                    'message' => 'Stok produk "' . ($item->product->name ?? 'Item') . '" tidak mencukupi.',
                ], 422);
            }
        }

        // =========================
        // HITUNG TOTAL
        // =========================
        $subtotal = $itemsToOrder->sum(function ($item) {
            $unitPrice = $item->negotiated_price ?? $item->product->price;
            return $unitPrice * $item->quantity;
        });

        $shippingCost = (int) $request->shipping_cost;

        $grossAmount = $subtotal + $shippingCost;

        // =========================
        // ALAMAT
        // =========================
        $shippingAddress = implode(', ', array_filter([
            $user->address_notes,
            $user->rajaongkir_destination_label,
            $user->postal_code,
        ]));

        // =========================
        // BUAT ORDER + KURANGI STOK (TRANSAKSI)
        // =========================
        $order = DB::transaction(function () use ($user, $grossAmount, $shippingCost, $request, $shippingAddress, $itemsToOrder) {
            $order = Order::create([
                'order_number'     => 'ORD-' . strtoupper(uniqid()),
                'user_id'          => $user->id,
                'total_amount'     => $grossAmount,
                'shipping_cost'    => $shippingCost,
                'courier'          => strtoupper($request->courier),
                'service'          => strtoupper($request->service),
                'status'           => 'pending',
                'payment_type'     => $request->payment_type,
                'shipping_address' => $shippingAddress ?: '-',
            ]);

            foreach ($itemsToOrder as $item) {
                if (!$item->product) {
                    continue;
                }

                $unitPrice = $item->negotiated_price ?? $item->product->price;

                OrderItem::create([
                    'order_id'          => $order->id,
                    'product_id'        => $item->product_id,
                    'quantity'          => $item->quantity,
                    'price_at_purchase' => $unitPrice,
                ]);

                $newStock = max(0, $item->product->stock - $item->quantity);
                $item->product->update([
                    'stock'        => $newStock,
                    'is_available' => $newStock > 0,
                ]);
            }

            return $order;
        });

        // =========================
        // MIDTRANS CONFIG
        // =========================
        Config::$serverKey    = config('services.midtrans.server_key');
        Config::$isProduction = config('services.midtrans.is_production', false);
        Config::$isSanitized  = true;
        Config::$is3ds        = true;

        // =========================
        // ITEM DETAILS
        // =========================
        $itemDetails = [];

        foreach ($itemsToOrder as $item) {

            if (!$item->product) {
                continue;
            }

            $unitPrice = $item->negotiated_price ?? $item->product->price;

            $itemDetails[] = [
                'id'       => (string) $item->product_id,
                'price'    => (int) $unitPrice,
                'quantity' => (int) $item->quantity,
                'name'     => substr($item->product->name, 0, 50),
            ];
        }

        // TAMBAH ONGKIR
        $itemDetails[] = [
            'id'       => 'SHIPPING',
            'price'    => $shippingCost,
            'quantity' => 1,
            'name'     => 'Ongkos Kirim',
        ];

        // =========================
        // PARAMS MIDTRANS
        // =========================
        $params = [
            'transaction_details' => [
                'order_id'     => $order->order_number,
                'gross_amount' => (int) $grossAmount,
            ],

            'customer_details' => [
                'first_name' => $user->name,
                'email'      => $user->email,
                'phone'      => $user->phone ?? '',
            ],

            'item_details' => $itemDetails,
        ];

        try {

            Log::info('MIDTRANS PARAMS', [
                'order_number' => $order->order_number,
                'gross_amount' => $grossAmount,
                'item_count'   => count($itemDetails),
                'customer'     => [
                    'name'  => $user->name,
                    'email' => $user->email,
                    'phone' => $user->phone ?? '(kosong)',
                ],
                'params'       => $params,
            ]);

            $snapToken = Snap::getSnapToken($params);

            Log::info('MIDTRANS SNAP TOKEN BERHASIL', [
                'order_number' => $order->order_number,
                'token_length' => strlen($snapToken),
            ]);

            $order->update([
                'snap_token' => $snapToken
            ]);

            // HAPUS CART SETELAH TOKEN BERHASIL DIBUAT
            Cart::query()
                ->whereIn('id', $request->item_ids)
                ->where('user_id', $user->id)
                ->delete();

            return response()->json([
                'success'      => true,
                'snap_token'   => $snapToken,
                'order_number' => $order->order_number,
            ]);
        } catch (\Throwable $e) {

            Log::error('MIDTRANS ERROR', [
                'order_number' => $order->order_number ?? null,
                'message'      => $e->getMessage(),
                'code'         => $e->getCode(),
                'file'         => $e->getFile(),
                'line'         => $e->getLine(),
                'params'       => $params ?? [],
            ]);

            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 500);
        }
    }

    public function midtransNotification(Request $request)
    {
        $serverKey = config('services.midtrans.server_key');
        Config::$serverKey    = $serverKey;
        Config::$isProduction = config('services.midtrans.is_production', false);

        try {
            $notif = new Notification();

            // Verifikasi signature key Midtrans
            $expectedSignature = hash(
                'sha512',
                $notif->order_id . $notif->status_code . $notif->gross_amount . $serverKey
            );
            if (!empty($notif->signature_key) && !hash_equals($expectedSignature, $notif->signature_key)) {
                Log::warning('Midtrans Invalid Signature', ['order_id' => $notif->order_id]);
                return response()->json(['message' => 'Invalid signature'], 403);
            }

            $order = Order::with('items.product')->where('order_number', $notif->order_id)->first();

            if (!$order) return response()->json(['message' => 'Order tidak ditemukan'], 404);

            $previousStatus    = $order->status;
            $transactionStatus = $notif->transaction_status;
            $paymentType       = $notif->payment_type;
            $fraudStatus       = $notif->fraud_status;

            if ($transactionStatus == 'capture') {
                $order->status = $fraudStatus == 'accept' ? 'paid' : 'cancelled';
            } elseif ($transactionStatus == 'settlement') {
                $order->status = 'paid';
            } elseif (in_array($transactionStatus, ['cancel', 'deny', 'expire'])) {
                $order->status = 'cancelled';
            } elseif ($transactionStatus == 'pending') {
                $order->status = 'pending';
            }

            $order->payment_type = $paymentType;
            $order->save();

            // Pulihkan stok jika order dibatalkan/kedaluwarsa dari status non-cancelled
            if ($order->status === Order::STATUS_CANCELLED && $previousStatus !== Order::STATUS_CANCELLED) {
                $this->restoreOrderStock($order);
            }

            return response()->json(['message' => 'OK']);
        } catch (\Throwable $e) {
            Log::error('Midtrans Notification Error: ' . $e->getMessage());
            return response()->json(['message' => 'Error'], 500);
        }
    }

    public function orders(): Response
    {
        $orders = Order::query()
            ->with(['items.product.shop'])
            ->where('user_id', Auth::id())
            ->latest()
            ->get();

        return Inertia::render('Transactions/OrdersPage', [
            'orders' => $orders
        ]);
    }

    public function cancelOrder(string $id): RedirectResponse
    {
        $order = Order::with('items.product')
            ->where('id', $id)
            ->where('user_id', Auth::id())
            ->first();

        if (!$order) {
            return redirect()->route('orders.index')
                ->with('message', 'Pesanan tidak ditemukan.');
        }

        if ($order->status !== 'pending') {
            return redirect()->route('orders.index')
                ->with('message', 'Pesanan tidak dapat dibatalkan karena sudah diproses.');
        }

        DB::transaction(function () use ($order) {
            $order->update(['status' => Order::STATUS_CANCELLED]);
            $this->restoreOrderStock($order);
        });

        return redirect()->route('orders.index')
            ->with('message', 'Pesanan berhasil dibatalkan.');
    }

    public function confirmOrderReceived(string $id): RedirectResponse
    {
        $order = Order::where('id', $id)
            ->where('user_id', Auth::id())
            ->first();

        if (!$order) {
            return redirect()->route('orders.index')->with('message', 'Pesanan tidak ditemukan.');
        }

        if ($order->status !== Order::STATUS_SHIPPING) {
            return redirect()->route('orders.index')->with('message', 'Pesanan belum dalam status pengiriman.');
        }

        $order->update(['status' => Order::STATUS_COMPLETED]);

        return redirect()->route('orders.index')->with('message', 'Pesanan telah dikonfirmasi selesai. Terima kasih!');
    }

    public function syncPaymentStatus(string $id): \Illuminate\Http\JsonResponse
    {
        $order = Order::with('items.product')
            ->where('id', $id)
            ->where('user_id', Auth::id())
            ->first();

        if (!$order) {
            return response()->json(['success' => false, 'message' => 'Order tidak ditemukan.'], 404);
        }

        Config::$serverKey    = config('services.midtrans.server_key');
        Config::$isProduction = config('services.midtrans.is_production', false);

        try {
            $status = (object) Transaction::status($order->order_number);
            $txStatus = $status->transaction_status ?? 'pending';
            $fraudStatus = $status->fraud_status ?? 'accept';
            $prevStatus = $order->status;

            if ($txStatus === 'capture') {
                $order->status = $fraudStatus === 'accept' ? Order::STATUS_PAID : Order::STATUS_CANCELLED;
            } elseif ($txStatus === 'settlement') {
                $order->status = Order::STATUS_PAID;
            } elseif (in_array($txStatus, ['cancel', 'deny', 'expire'])) {
                $order->status = Order::STATUS_CANCELLED;
            }

            if (!empty($status->payment_type)) {
                $order->payment_type = $status->payment_type;
            }
            $order->save();

            if ($order->status === Order::STATUS_CANCELLED && $prevStatus !== Order::STATUS_CANCELLED) {
                $this->restoreOrderStock($order);
            }

            return response()->json([
                'success' => true,
                'status'  => $order->status,
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Status pembayaran belum tersedia di Midtrans: ' . $e->getMessage(),
            ], 422);
        }
    }

    public function trackWaybill(string $id): \Illuminate\Http\JsonResponse
    {
        $order = Order::where('id', $id)
            ->where('user_id', Auth::id())
            ->first();

        if (!$order || !$order->waybill) {
            return response()->json(['success' => false, 'message' => 'Nomor resi belum tersedia.'], 404);
        }

        $apiKey = config('services.rajaongkir.key');
        if (!$apiKey) {
            return response()->json([
                'success' => true,
                'mock'    => true,
                'waybill' => $order->waybill,
                'courier' => $order->courier,
                'summary' => ['status' => strtoupper($order->status), 'courier_name' => $order->courier],
                'manifest' => [
                    ['manifest_date' => $order->updated_at->format('Y-m-d'), 'manifest_time' => $order->updated_at->format('H:i'), 'manifest_description' => 'Paket diserahkan ke kurir ' . $order->courier . ' (Resi: ' . $order->waybill . ')'],
                ],
            ]);
        }

        try {
            $baseUrl = rtrim(config('services.rajaongkir.base_url', 'https://rajaongkir.komerce.id/api/v1/'), '/');
            $response = Http::withHeaders(['key' => $apiKey])
                ->asForm()
                ->post("{$baseUrl}/track/waybill", [
                    'awb'     => $order->waybill,
                    'courier' => strtolower($order->courier),
                ]);

            $data = $response->json();
            if (($data['meta']['code'] ?? 0) === 200 && !empty($data['data'])) {
                return response()->json([
                    'success'  => true,
                    'waybill'  => $order->waybill,
                    'courier'  => $order->courier,
                    'summary'  => $data['data']['summary'] ?? [],
                    'manifest' => $data['data']['manifest'] ?? [],
                ]);
            }

            return response()->json([
                'success' => true,
                'mock'    => true,
                'waybill' => $order->waybill,
                'courier' => $order->courier,
                'summary' => ['status' => 'ON PROCESS', 'courier_name' => $order->courier],
                'manifest' => [
                    ['manifest_date' => $order->updated_at->format('Y-m-d'), 'manifest_time' => $order->updated_at->format('H:i'), 'manifest_description' => 'Resi terdaftar: ' . $order->waybill . ' (' . $order->courier . ' ' . $order->service . ')'],
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Gagal melacak resi.'], 500);
        }
    }

    public function success(): Response
    {
        // Kirim order terbaru (pending/paid) ke SuccessPage
        $order = Order::query()
            ->with('items.product')
            ->where('user_id', Auth::id())
            ->whereIn('status', [Order::STATUS_PENDING, Order::STATUS_PAID])
            ->latest()
            ->first();

        return Inertia::render('Transactions/SuccessPage', [
            'order' => $order,
        ]);
    }

    public function repay(string $id): \Illuminate\Http\JsonResponse
    {
        $order = Order::query()
            ->with('items.product')
            ->where('id', $id)
            ->where('user_id', Auth::id())
            ->where('status', Order::STATUS_PENDING)
            ->first();

        if (!$order) {
            return response()->json(['success' => false, 'message' => 'Order tidak ditemukan atau sudah diproses.'], 404);
        }

        // Jika snap_token masih ada, langsung gunakan
        if ($order->snap_token) {
            return response()->json([
                'success'    => true,
                'snap_token' => $order->snap_token,
            ]);
        }

        // Regenerate snap_token jika sudah expired
        $user = Auth::user();

        Config::$serverKey    = config('services.midtrans.server_key');
        Config::$isProduction = config('services.midtrans.is_production', false);
        Config::$isSanitized  = true;
        Config::$is3ds        = true;

        $itemDetails = $order->items->map(fn($item) => [
            'id'       => (string) $item->product_id,
            'price'    => (int) $item->price_at_purchase,
            'quantity' => (int) $item->quantity,
            'name'     => mb_substr($item->product->name ?? 'Produk', 0, 50),
        ])->toArray();

        if ($order->shipping_cost > 0) {
            $itemDetails[] = [
                'id'       => 'SHIPPING',
                'price'    => (int) $order->shipping_cost,
                'quantity' => 1,
                'name'     => 'Ongkos Kirim',
            ];
        }

        $params = [
            'transaction_details' => [
                'order_id'     => $order->order_number,
                'gross_amount' => (int) $order->total_amount,
            ],
            'customer_details' => [
                'first_name' => $user->name,
                'email'      => $user->email,
                'phone'      => $user->phone ?? '',
            ],
            'item_details' => $itemDetails,
        ];

        try {
            $snapToken = Snap::getSnapToken($params);
            $order->update(['snap_token' => $snapToken]);

            return response()->json([
                'success'    => true,
                'snap_token' => $snapToken,
            ]);
        } catch (\Throwable $e) {
            Log::error('MIDTRANS REPAY ERROR', [
                'order_number' => $order->order_number,
                'message'      => $e->getMessage(),
            ]);
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    private function restoreOrderStock(Order $order): void
    {
        $order->loadMissing('items.product');
        foreach ($order->items as $item) {
            if ($item->product) {
                $newStock = $item->product->stock + $item->quantity;
                $item->product->update([
                    'stock'        => $newStock,
                    'is_available' => true,
                ]);
            }
        }
    }

    private function getCartItems()
    {
        return Cart::query()
            ->with('product.shop')
            ->where('user_id', Auth::id())
            ->latest()
            ->get()
            ->filter(fn($item) => $item->product !== null)
            ->map(function ($item) {
                $unitPrice = $item->negotiated_price ?? $item->product->price;
                return [
                    'id'               => $item->id,
                    'product_id'       => $item->product->id,
                    'name'             => $item->product->name,
                    'slug'             => $item->product->slug,
                    'brand'            => $item->product->brand,
                    'price'            => $unitPrice,
                    'original_price'   => $item->product->price,
                    'negotiated_price' => $item->negotiated_price,
                    'quantity'         => $item->quantity,
                    'weight'           => $item->product->weight ?? 500,
                    'stock'            => $item->product->stock,
                    'condition'        => $item->product->condition,
                    'size'             => $item->product->size,
                    'thumbnail'        => $item->product->thumbnail
                        ? asset('storage/' . $item->product->thumbnail)
                        : null,
                    'product'          => [
                        'id'     => $item->product->id,
                        'weight' => $item->product->weight ?? 500,
                        'stock'  => $item->product->stock,
                        'shop'   => $item->product->shop ? [
                            'id'        => $item->product->shop->id,
                            'shop_name' => $item->product->shop->shop_name,
                            'slug'      => $item->product->shop->slug,
                        ] : null,
                    ],
                ];
            })->values();
    }
}
