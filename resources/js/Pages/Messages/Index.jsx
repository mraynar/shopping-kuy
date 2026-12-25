import React, { useState, useEffect, useRef } from 'react';
import MarketplaceLayout from '@/Layouts/MarketplaceLayout';
import { Head, Link, router } from '@inertiajs/react';
import { Send, BadgePercent, MessageSquare, Check, X, ShoppingBag, Store } from 'lucide-react';

export default function MessagesIndex({ auth, conversations = [], activeConversation = null, userShopId = null, openNegotiate = false }) {
    const [body, setBody] = useState('');
    const [showOfferInput, setShowOfferInput] = useState(openNegotiate);
    const [offerPrice, setOfferPrice] = useState('');
    const [sending, setSending] = useState(false);
    const messagesEndRef = useRef(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [activeConversation?.id, activeConversation?.messages?.length]);

    useEffect(() => {
        setShowOfferInput(openNegotiate);
    }, [openNegotiate, activeConversation?.id]);

    const isSellerInActive = activeConversation && userShopId && activeConversation.shop_id === userShopId;

    const handleSend = (e) => {
        e.preventDefault();
        if (!activeConversation) return;
        const messageText = body.trim() || (showOfferInput && offerPrice ? `Saya ingin menawar harga Rp ${Number(offerPrice).toLocaleString('id-ID')}` : '');
        if (!messageText) return;

        setSending(true);
        router.post(
            route('messages.store', activeConversation.id),
            {
                body: messageText,
                offer_price: showOfferInput && offerPrice ? Number(offerPrice) : null,
            },
            {
                preserveScroll: true,
                onFinish: () => setSending(false),
                onSuccess: () => {
                    setBody('');
                    setOfferPrice('');
                    setShowOfferInput(false);
                },
            }
        );
    };

    const handleRespondOffer = (messageId, status) => {
        router.post(route('messages.offer.respond', messageId), { status }, { preserveScroll: true });
    };

    return (
        <MarketplaceLayout auth={auth}>
            <Head title="Pesan & Negosiasi" />

            <div className="bg-[#F8F9FA] py-6 md:py-10 min-h-[calc(100vh-140px)]">
                <div className="max-w-[1300px] mx-auto px-4 md:px-8">
                    <div className="mb-6 flex items-center justify-between">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-400">Direct Inbox</p>
                            <h1 className="text-2xl font-black uppercase tracking-tight text-zinc-950">Pesan & Negosiasi</h1>
                        </div>
                    </div>

                    <div className="bg-white rounded-3xl border border-zinc-200/80 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[600px]">
                        {/* Conversations Sidebar */}
                        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-zinc-100 flex flex-col max-h-[650px]">
                            <div className="p-4 border-b border-zinc-100 bg-zinc-50/50">
                                <p className="text-xs font-black uppercase tracking-wider text-zinc-700">
                                    Semua Percakapan ({conversations.length})
                                </p>
                            </div>

                            {conversations.length === 0 ? (
                                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
                                    <MessageSquare className="w-10 h-10 text-zinc-300" />
                                    <p className="text-xs font-bold uppercase text-zinc-700">Belum Ada Pesan</p>
                                    <p className="text-[11px] text-zinc-400">
                                        Mulai chat atau negosiasi harga dari halaman detail produk.
                                    </p>
                                    <Link
                                        href={route('catalog.index')}
                                        className="bg-zinc-950 text-white px-4 py-2 rounded-xl text-[11px] font-bold uppercase"
                                    >
                                        Jelajahi Produk
                                    </Link>
                                </div>
                            ) : (
                                <div className="divide-y divide-zinc-100 overflow-y-auto flex-1">
                                    {conversations.map((conv) => {
                                        const isSeller = userShopId && conv.shop_id === userShopId;
                                        const partnerName = isSeller ? conv.buyer?.name : conv.shop?.shop_name;
                                        const lastMsg = conv.messages?.[conv.messages.length - 1];
                                        const isActive = activeConversation?.id === conv.id;

                                        return (
                                            <Link
                                                key={conv.id}
                                                href={route('messages', { conversation_id: conv.id })}
                                                className={`flex items-center gap-3.5 p-4 transition-colors ${
                                                    isActive ? 'bg-zinc-950 text-white' : 'hover:bg-zinc-50 text-zinc-900'
                                                }`}
                                            >
                                                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-black text-sm shrink-0 overflow-hidden ${
                                                    isActive ? 'bg-white text-zinc-950' : 'bg-zinc-100 text-zinc-800'
                                                }`}>
                                                    {conv.product?.thumbnail ? (
                                                        <img
                                                            src={`/storage/${conv.product.thumbnail}`}
                                                            alt=""
                                                            className="w-full h-full object-cover"
                                                        />
                                                    ) : (
                                                        partnerName?.charAt(0).toUpperCase() || 'U'
                                                    )}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <p className="text-xs font-bold uppercase truncate">{partnerName || 'Pengguna'}</p>
                                                        {isSeller && (
                                                            <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                                                                isActive ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-500'
                                                            }`}>
                                                                Pembeli
                                                            </span>
                                                        )}
                                                    </div>
                                                    {conv.product && (
                                                        <p className={`text-[10px] font-semibold truncate ${isActive ? 'text-zinc-300' : 'text-zinc-400'}`}>
                                                            {conv.product.name}
                                                        </p>
                                                    )}
                                                    <p className={`text-[11px] truncate mt-0.5 ${isActive ? 'text-zinc-200' : 'text-zinc-500'}`}>
                                                        {lastMsg?.body || 'Mulai percakapan...'}
                                                    </p>
                                                </div>
                                            </Link>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Active Chat Area */}
                        <div className="lg:col-span-8 flex flex-col max-h-[650px]">
                            {!activeConversation ? (
                                <div className="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-3">
                                    <MessageSquare className="w-12 h-12 text-zinc-200" />
                                    <p className="text-sm font-black uppercase text-zinc-800">Pilih Percakapan</p>
                                    <p className="text-xs text-zinc-400 max-w-sm">
                                        Pilih percakapan di sebelah kiri untuk membalas pesan atau menyetujui tawaran harga.
                                    </p>
                                </div>
                            ) : (
                                <>
                                    {/* Chat Header */}
                                    <div className="p-4 md:p-5 border-b border-zinc-100 flex flex-wrap items-center justify-between gap-4 bg-white">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-xl bg-zinc-950 text-white flex items-center justify-center font-black text-sm">
                                                {(isSellerInActive ? activeConversation.buyer?.name : activeConversation.shop?.shop_name)?.charAt(0).toUpperCase()}
                                            </div>
                                            <div>
                                                <p className="text-xs font-black uppercase text-zinc-950">
                                                    {isSellerInActive ? activeConversation.buyer?.name : activeConversation.shop?.shop_name}
                                                </p>
                                                {activeConversation.shop?.slug && !isSellerInActive && (
                                                    <Link
                                                        href={route('shops.show', activeConversation.shop.slug)}
                                                        className="inline-flex items-center gap-1 text-[10px] font-bold text-zinc-400 hover:text-zinc-900"
                                                    >
                                                        <Store className="w-3 h-3" /> Kunjungi Toko
                                                    </Link>
                                                )}
                                            </div>
                                        </div>

                                        {activeConversation.product && (
                                            <Link
                                                href={route('product.detail', activeConversation.product.id)}
                                                className="flex items-center gap-3 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200/80 rounded-xl px-3 py-2 transition-colors"
                                            >
                                                <img
                                                    src={
                                                        activeConversation.product.thumbnail
                                                            ? `/storage/${activeConversation.product.thumbnail}`
                                                            : 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?q=80&w=200'
                                                    }
                                                    alt=""
                                                    className="w-9 h-9 rounded-lg object-cover"
                                                />
                                                <div className="text-left">
                                                    <p className="text-[11px] font-bold text-zinc-900 line-clamp-1 max-w-[180px]">
                                                        {activeConversation.product.name}
                                                    </p>
                                                    <p className="text-[11px] font-black text-emerald-700">
                                                        Rp {Number(activeConversation.product.price).toLocaleString('id-ID')}
                                                    </p>
                                                </div>
                                            </Link>
                                        )}
                                    </div>

                                    {/* Messages List */}
                                    <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8F9FA]">
                                        {(activeConversation.messages || []).map((msg) => {
                                            const isMine = msg.sender_id === auth.user.id;
                                            return (
                                                <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                                                    <div
                                                        className={`max-w-[80%] sm:max-w-[70%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-sm ${
                                                            isMine
                                                                ? 'bg-zinc-950 text-white rounded-br-sm'
                                                                : 'bg-white text-zinc-800 border border-zinc-200/80 rounded-bl-sm'
                                                        }`}
                                                    >
                                                        {msg.offer_price && (
                                                            <div className={`mb-2 p-3 rounded-xl border ${
                                                                isMine ? 'bg-white/10 border-white/20' : 'bg-amber-50 border-amber-200'
                                                            }`}>
                                                                <p className={`text-[10px] font-black uppercase tracking-wider ${
                                                                    isMine ? 'text-amber-300' : 'text-amber-700'
                                                                }`}>
                                                                    Penawaran Harga
                                                                </p>
                                                                <p className="text-base font-black mt-0.5">
                                                                    Rp {Number(msg.offer_price).toLocaleString('id-ID')}
                                                                </p>
                                                                <span className={`inline-block mt-1.5 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                                                    msg.offer_status === 'accepted'
                                                                        ? 'bg-emerald-500 text-white'
                                                                        : msg.offer_status === 'rejected'
                                                                        ? 'bg-rose-500 text-white'
                                                                        : 'bg-amber-200 text-amber-900'
                                                                }`}>
                                                                    {msg.offer_status === 'accepted'
                                                                        ? 'Disetujui'
                                                                        : msg.offer_status === 'rejected'
                                                                        ? 'Ditolak'
                                                                        : 'Menunggu Respon'}
                                                                </span>

                                                                {isSellerInActive && msg.offer_status === 'pending' && (
                                                                    <div className="flex gap-2 mt-3">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleRespondOffer(msg.id, 'accepted')}
                                                                            className="flex-1 inline-flex items-center justify-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white py-1.5 px-3 rounded-lg text-[10px] font-bold uppercase"
                                                                        >
                                                                            <Check className="w-3 h-3" /> Terima
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleRespondOffer(msg.id, 'rejected')}
                                                                            className="flex-1 inline-flex items-center justify-center gap-1 bg-rose-600 hover:bg-rose-700 text-white py-1.5 px-3 rounded-lg text-[10px] font-bold uppercase"
                                                                        >
                                                                            <X className="w-3 h-3" /> Tolak
                                                                        </button>
                                                                    </div>
                                                                )}

                                                                {!isSellerInActive && msg.offer_status === 'accepted' && (
                                                                    <Link
                                                                        href={route('cart.index')}
                                                                        className="mt-3 inline-flex items-center gap-1.5 bg-white text-zinc-950 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase"
                                                                    >
                                                                        <ShoppingBag className="w-3 h-3" /> Checkout Harga Deal
                                                                    </Link>
                                                                )}
                                                            </div>
                                                        )}

                                                        <p>{msg.body}</p>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        <div ref={messagesEndRef} />
                                    </div>

                                    {/* Composer */}
                                    <form onSubmit={handleSend} className="p-4 bg-white border-t border-zinc-100 space-y-3">
                                        {showOfferInput && activeConversation.product && !isSellerInActive && (
                                            <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
                                                <BadgePercent className="w-4 h-4 text-amber-600 shrink-0" />
                                                <span className="text-[11px] font-bold text-amber-900 uppercase shrink-0">Tawar (Rp):</span>
                                                <input
                                                    type="number"
                                                    value={offerPrice}
                                                    onChange={(e) => setOfferPrice(e.target.value)}
                                                    placeholder="Contoh: 250000"
                                                    className="flex-1 bg-white border border-amber-200 rounded-lg px-3 py-1.5 text-xs font-bold"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setShowOfferInput(false);
                                                        setOfferPrice('');
                                                    }}
                                                    className="text-amber-700 hover:text-amber-900"
                                                >
                                                    <X className="w-4 h-4" />
                                                </button>
                                            </div>
                                        )}

                                        <div className="flex items-center gap-2.5">
                                            {activeConversation.product && !isSellerInActive && (
                                                <button
                                                    type="button"
                                                    onClick={() => setShowOfferInput(!showOfferInput)}
                                                    title="Ajukan Penawaran Harga"
                                                    className={`p-3 rounded-xl border transition-all ${
                                                        showOfferInput
                                                            ? 'bg-amber-500 text-white border-amber-500'
                                                            : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                                                    }`}
                                                >
                                                    <BadgePercent className="w-4 h-4" />
                                                </button>
                                            )}

                                            <input
                                                type="text"
                                                value={body}
                                                onChange={(e) => setBody(e.target.value)}
                                                placeholder="Tulis pesan..."
                                                className="flex-1 bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3 text-xs font-medium focus:bg-white focus:ring-2 focus:ring-zinc-900"
                                            />

                                            <button
                                                type="submit"
                                                disabled={sending}
                                                className="bg-zinc-950 hover:bg-zinc-800 disabled:opacity-50 text-white px-5 py-3 rounded-xl text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 transition-all"
                                            >
                                                <Send className="w-4 h-4" /> Kirim
                                            </button>
                                        </div>
                                    </form>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </MarketplaceLayout>
    );
}
