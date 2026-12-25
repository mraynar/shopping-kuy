<?php

namespace App\Http\Controllers;

use App\Models\Cart;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Shop;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class MessageController extends Controller
{
    public function index(Request $request): Response
    {
        $user = Auth::user();
        $userShopId = Shop::query()->where('user_id', $user->id)->value('id');

        $conversations = Conversation::query()
            ->with([
                'buyer:id,name,avatar',
                'shop:id,user_id,shop_name,slug,logo',
                'product:id,name,price,thumbnail,is_negotiable,is_available',
                'messages' => fn ($q) => $q->with('sender:id,name,avatar')->orderBy('created_at', 'asc'),
            ])
            ->where(function ($q) use ($user, $userShopId) {
                $q->where('buyer_id', $user->id);
                if ($userShopId) {
                    $q->orWhere('shop_id', $userShopId);
                }
            })
            ->orderByDesc('last_message_at')
            ->orderByDesc('updated_at')
            ->get();

        $activeId = (int) $request->query('conversation_id', $conversations->first()?->id ?? 0);
        $activeConversation = $conversations->firstWhere('id', $activeId) ?? $conversations->first();

        if ($activeConversation) {
            Message::query()
                ->where('conversation_id', $activeConversation->id)
                ->where('sender_id', '!=', $user->id)
                ->where('is_read', false)
                ->update(['is_read' => true]);
        }

        return Inertia::render('Messages/Index', [
            'conversations'      => $conversations,
            'activeConversation' => $activeConversation,
            'userShopId'         => $userShopId,
            'openNegotiate'      => (bool) $request->query('negotiate', false),
        ]);
    }

    public function start(Request $request): RedirectResponse
    {
        $request->validate([
            'shop_id'    => 'required|exists:shops,id',
            'product_id' => 'nullable|exists:products,id',
            'negotiate'  => 'nullable|boolean',
        ]);

        $user = Auth::user();
        $shop = Shop::findOrFail($request->shop_id);

        if ($shop->user_id === $user->id) {
            return redirect()->route('messages')->with('message', 'Anda tidak dapat mengirim pesan ke toko sendiri.');
        }

        $conversation = Conversation::query()->firstOrCreate(
            [
                'buyer_id'   => $user->id,
                'shop_id'    => $shop->id,
                'product_id' => $request->product_id,
            ],
            [
                'last_message_at' => now(),
            ]
        );

        return redirect()->route('messages', [
            'conversation_id' => $conversation->id,
            'negotiate'       => $request->boolean('negotiate') ? 1 : 0,
        ]);
    }

    public function store(Request $request, Conversation $conversation): RedirectResponse
    {
        $user = Auth::user();
        $userShopId = Shop::query()->where('user_id', $user->id)->value('id');
        abort_if($conversation->buyer_id !== $user->id && $conversation->shop_id !== $userShopId, 403);

        $validated = $request->validate([
            'body'        => 'required|string|max:1000',
            'offer_price' => 'nullable|integer|min:1000',
        ]);

        Message::create([
            'conversation_id' => $conversation->id,
            'sender_id'       => $user->id,
            'body'            => $validated['body'],
            'offer_price'     => $validated['offer_price'] ?? null,
            'offer_status'    => !empty($validated['offer_price']) ? 'pending' : null,
            'is_read'         => false,
        ]);

        $conversation->update(['last_message_at' => now()]);

        return redirect()->route('messages', ['conversation_id' => $conversation->id]);
    }

    public function respondOffer(Request $request, Message $message): RedirectResponse
    {
        $request->validate([
            'status' => 'required|in:accepted,rejected',
        ]);

        $conversation = $message->conversation()->with('shop', 'product')->firstOrFail();
        abort_if($conversation->shop->user_id !== Auth::id(), 403);

        if ($message->offer_status !== 'pending' || !$message->offer_price) {
            return back();
        }

        $message->update(['offer_status' => $request->status]);

        if ($request->status === 'accepted' && $conversation->product_id) {
            Cart::query()->updateOrCreate(
                [
                    'user_id'    => $conversation->buyer_id,
                    'product_id' => $conversation->product_id,
                ],
                [
                    'quantity'         => 1,
                    'negotiated_price' => $message->offer_price,
                ]
            );
        }

        $statusText = $request->status === 'accepted'
            ? 'Tawaran harga Rp ' . number_format($message->offer_price, 0, ',', '.') . ' diterima! Produk sudah ditambahkan ke Tas Belanja.'
            : 'Maaf, tawaran harga Rp ' . number_format($message->offer_price, 0, ',', '.') . ' belum dapat diterima.';

        Message::create([
            'conversation_id' => $conversation->id,
            'sender_id'       => Auth::id(),
            'body'            => $statusText,
            'is_read'         => false,
        ]);

        $conversation->update(['last_message_at' => now()]);

        return redirect()->route('messages', ['conversation_id' => $conversation->id]);
    }
}
