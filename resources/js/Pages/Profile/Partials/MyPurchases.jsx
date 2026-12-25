import React, { useState } from 'react';
import { Link } from '@inertiajs/react';
import { Truck, Package, ArrowRight } from 'lucide-react';

const STATUS_BADGE = {
    pending: { label: 'Menunggu Pembayaran', cls: 'bg-amber-50 text-amber-700' },
    paid: { label: 'Dibayar', cls: 'bg-emerald-50 text-emerald-700' },
    packing: { label: 'Dikemas', cls: 'bg-indigo-50 text-indigo-700' },
    shipping: { label: 'Dalam Pengiriman', cls: 'bg-blue-50 text-blue-700' },
    completed: { label: 'Selesai', cls: 'bg-zinc-900 text-white' },
    cancelled: { label: 'Dibatalkan', cls: 'bg-rose-50 text-rose-700' },
};

export default function MyPurchases({ orders = [] }) {
    const [filter, setFilter] = useState('all');

    const filtered = orders.filter((o) => {
        if (filter === 'all') return true;
        if (filter === 'processed') return o.status === 'paid' || o.status === 'packing';
        return o.status === filter;
    });

    const getStepProgress = (status) => {
        if (status === 'pending') return 1;
        if (status === 'paid' || status === 'packing') return 2;
        if (status === 'shipping') return 3;
        if (status === 'completed') return 4;
        return 0;
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-4 px-2">
                <h3 className="text-2xl md:text-3xl font-bold text-zinc-900 uppercase">Histori Pembelian</h3>
                <Link
                    href={route('orders.index')}
                    className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-zinc-600 hover:text-zinc-950"
                >
                    Kelola Semua Pesanan <ArrowRight className="w-4 h-4" />
                </Link>
            </div>

            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2 px-2">
                {[
                    { key: 'all', label: 'Semua' },
                    { key: 'pending', label: 'Menunggu Bayar' },
                    { key: 'processed', label: 'Diproses' },
                    { key: 'shipping', label: 'Dikirim' },
                    { key: 'completed', label: 'Selesai' },
                ].map((s) => (
                    <button
                        key={s.key}
                        type="button"
                        onClick={() => setFilter(s.key)}
                        className={`shrink-0 px-5 py-2.5 rounded-xl text-[12px] font-bold uppercase transition shadow-sm border ${
                            filter === s.key
                                ? 'bg-zinc-950 text-white border-zinc-950'
                                : 'bg-white text-zinc-700 border-zinc-100 hover:bg-zinc-900 hover:text-white'
                        }`}
                    >
                        {s.label}
                    </button>
                ))}
            </div>

            {filtered.length === 0 ? (
                <div className="bg-white rounded-2xl p-12 border border-zinc-100 shadow-sm text-center space-y-3">
                    <Package className="w-10 h-10 text-zinc-300 mx-auto" />
                    <p className="text-sm font-bold uppercase text-zinc-800">Belum Ada Pesanan</p>
                    <p className="text-xs text-zinc-500">Pesanan yang Anda buat akan muncul secara otomatis di sini.</p>
                    <Link
                        href={route('catalog.index')}
                        className="inline-block bg-zinc-950 text-white px-5 py-2.5 rounded-xl text-xs font-bold uppercase"
                    >
                        Mulai Belanja
                    </Link>
                </div>
            ) : (
                <div className="space-y-4">
                    {filtered.map((order) => {
                        const badge = STATUS_BADGE[order.status] || { label: order.status, cls: 'bg-zinc-100 text-zinc-700' };
                        const firstItem = order.items?.[0];
                        const progress = getStepProgress(order.status);

                        return (
                            <div key={order.id} className="bg-white rounded-2xl p-6 md:p-8 border border-zinc-100 shadow-sm space-y-6">
                                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-zinc-50 pb-5">
                                    <div className="flex items-center gap-4">
                                        <div className="w-16 h-16 bg-zinc-50 rounded-xl flex items-center justify-center overflow-hidden shrink-0">
                                            {firstItem?.product?.thumbnail ? (
                                                <img
                                                    src={`/storage/${firstItem.product.thumbnail}`}
                                                    alt=""
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <Truck className="w-6 h-6 text-zinc-400" />
                                            )}
                                        </div>
                                        <div>
                                            <p className="text-[11px] font-bold uppercase text-zinc-400">
                                                Order ID: {order.order_number}
                                            </p>
                                            <h4 className="text-sm font-bold uppercase text-zinc-900">
                                                {firstItem?.product?.name || 'Pesanan Produk'}
                                                {order.items?.length > 1 && ` (+${order.items.length - 1} lainnya)`}
                                            </h4>
                                            <p className="text-xs font-black text-zinc-950 mt-1">
                                                Rp {Number(order.total_amount).toLocaleString('id-ID')}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-left md:text-right">
                                        <span className={`px-4 py-1.5 rounded-xl text-[11px] font-bold uppercase ${badge.cls}`}>
                                            {badge.label}
                                        </span>
                                        {order.waybill && (
                                            <p className="text-[11px] font-bold text-zinc-500 mt-2">
                                                Resi ({order.courier}): {order.waybill}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {order.status !== 'cancelled' && (
                                    <div className="grid grid-cols-4 relative pt-2">
                                        <div className="absolute top-5 left-0 w-full h-[2px] bg-zinc-100 z-0"></div>
                                        {[
                                            { label: 'Payment', active: progress >= 1 },
                                            { label: 'Processed', active: progress >= 2 },
                                            { label: 'On Courier', active: progress >= 3 },
                                            { label: 'Arrived', active: progress >= 4 },
                                        ].map((step, i) => (
                                            <div key={i} className="relative z-10 flex flex-col items-center gap-2">
                                                <div className={`w-6 h-6 rounded-xl border-4 border-white shadow-md ${step.active ? 'bg-zinc-900' : 'bg-zinc-200'}`}></div>
                                                <span className={`text-[10px] md:text-[11px] font-bold uppercase ${step.active ? 'text-zinc-900' : 'text-zinc-300'}`}>
                                                    {step.label}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
