import React from 'react';
import { Link } from '@inertiajs/react';
import { Star, MessageSquare } from 'lucide-react';

export default function Reviews({ reviews = [] }) {
    return (
        <div className="bg-white rounded-2xl p-8 md:p-10 border border-zinc-100 shadow-sm space-y-8">
            <div className="flex items-center justify-between">
                <h3 className="text-2xl md:text-3xl font-bold text-zinc-900 uppercase">Ulasan Kamu ({reviews.length})</h3>
            </div>

            {reviews.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                    <MessageSquare className="w-10 h-10 text-zinc-300 mx-auto" />
                    <p className="text-sm font-bold uppercase text-zinc-800">Belum Ada Ulasan</p>
                    <p className="text-xs text-zinc-500">
                        Anda dapat memberikan ulasan setelah pesanan diterima dan berstatus selesai.
                    </p>
                    <Link
                        href={route('orders.index')}
                        className="inline-block bg-zinc-950 text-white px-5 py-2.5 rounded-xl text-xs font-bold uppercase"
                    >
                        Lihat Pesanan
                    </Link>
                </div>
            ) : (
                <div className="space-y-8">
                    {reviews.map((rev) => (
                        <div key={rev.id} className="border-b border-zinc-100 pb-8 last:border-0 last:pb-0">
                            <div className="flex justify-between mb-3">
                                <div className="flex gap-1 text-amber-400">
                                    {[...Array(rev.rating || 5)].map((_, s) => (
                                        <Star key={s} className="w-3.5 h-3.5 fill-current" />
                                    ))}
                                </div>
                                <span className="text-[11px] font-bold text-zinc-400 uppercase">
                                    {rev.created_at ? new Date(rev.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : ''}
                                </span>
                            </div>
                            <p className="text-xs md:text-sm font-medium text-zinc-600 leading-relaxed mb-4">
                                "{rev.body || rev.comment}"
                            </p>
                            {rev.product && (
                                <Link
                                    href={route('product.detail', rev.product.id)}
                                    className="inline-flex items-center gap-3 hover:opacity-80 transition-opacity"
                                >
                                    <div className="w-10 h-10 bg-zinc-100 rounded-lg overflow-hidden">
                                        <img
                                            src={rev.product.thumbnail ? `/storage/${rev.product.thumbnail}` : 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?q=80&w=200'}
                                            alt=""
                                            className="w-full h-full object-cover"
                                        />
                                    </div>
                                    <span className="text-xs font-bold uppercase text-zinc-900">{rev.product.name}</span>
                                </Link>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
