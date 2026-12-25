import React from 'react';
import MarketplaceLayout from '@/Layouts/MarketplaceLayout';
import { Head, Link, router } from '@inertiajs/react';
import { ShieldCheck, Star, Package, ShoppingBag, Heart, MessageCircle, MapPin } from 'lucide-react';
import useCartStore from '@/Pages/Transactions/useCartStore';

export default function ShopShow({ auth, shop, products, stats }) {
    const { setCartCount } = useCartStore();

    const handleAddToCart = (productId) => {
        if (!auth?.user) {
            router.get(route('login'));
            return;
        }
        router.post(
            route('cart.store'),
            { product_id: productId, quantity: 1 },
            {
                preserveScroll: true,
                onSuccess: (page) => {
                    if (page.props.auth?.cart_count !== undefined) {
                        setCartCount(page.props.auth.cart_count);
                    }
                },
            }
        );
    };

    const toggleFavourite = (productId) => {
        if (!auth?.user) {
            router.get(route('login'));
            return;
        }
        router.post(route('products.favourite', productId), {}, { preserveScroll: true });
    };

    const handleChatShop = () => {
        if (!auth?.user) {
            router.get(route('login'));
            return;
        }
        router.post(route('messages.start'), { shop_id: shop.id });
    };

    return (
        <MarketplaceLayout auth={auth}>
            <Head title={shop.shop_name} />

            <div className="bg-[#F8F9FA] min-h-screen py-10">
                <div className="max-w-[1440px] mx-auto px-4 md:px-10 space-y-8">
                    {/* Shop Banner & Profile Card */}
                    <div className="bg-white rounded-3xl border border-zinc-200/80 shadow-sm p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="flex items-start sm:items-center gap-5">
                            <div className="w-20 h-20 rounded-2xl bg-zinc-950 text-white flex items-center justify-center text-3xl font-black shrink-0 overflow-hidden">
                                {shop.logo ? (
                                    <img src={shop.logo} alt={shop.shop_name} className="w-full h-full object-cover" />
                                ) : (
                                    shop.shop_name?.charAt(0).toUpperCase()
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <h1 className="text-xl md:text-2xl font-black uppercase tracking-tight text-zinc-950">
                                        {shop.shop_name}
                                    </h1>
                                    {shop.status === 'verified' && (
                                        <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase">
                                            <ShieldCheck className="w-3.5 h-3.5" /> Verified Seller
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-zinc-500 max-w-2xl leading-relaxed">
                                    {shop.description || 'Toko preloved kurasi pilihan di Shopping Kuy.'}
                                </p>
                                {shop.address_note && (
                                    <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-400 pt-1">
                                        <MapPin className="w-3.5 h-3.5" /> {shop.address_note}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-6 md:border-l md:border-zinc-100 md:pl-8">
                            <div className="flex gap-6 text-center">
                                <div>
                                    <p className="text-lg font-black text-zinc-950">{stats?.total_products ?? 0}</p>
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Produk</p>
                                </div>
                                <div>
                                    <p className="text-lg font-black text-zinc-950">{stats?.total_sold ?? 0}</p>
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Terjual</p>
                                </div>
                                <div>
                                    <p className="text-lg font-black text-zinc-950 flex items-center justify-center gap-1">
                                        <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                                        {stats?.rating_avg ?? '5.0'}
                                    </p>
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                                        {stats?.reviews_count ?? 0} Ulasan
                                    </p>
                                </div>
                            </div>

                            {auth?.user?.id !== shop.user_id && (
                                <button
                                    type="button"
                                    onClick={handleChatShop}
                                    className="inline-flex items-center gap-2 bg-zinc-950 hover:bg-zinc-800 text-white px-5 py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all"
                                >
                                    <MessageCircle className="w-4 h-4" /> Chat Penjual
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Products Grid */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-sm font-black uppercase tracking-wider text-zinc-900">
                                Etalase Produk ({products?.length || 0})
                            </h2>
                            <Link href={route('catalog.index')} className="text-xs font-bold text-zinc-500 hover:text-zinc-900 underline">
                                Lihat Semua Katalog
                            </Link>
                        </div>

                        {!products || products.length === 0 ? (
                            <div className="bg-white rounded-3xl border border-zinc-200/80 p-16 text-center space-y-3">
                                <Package className="w-10 h-10 text-zinc-300 mx-auto" />
                                <p className="text-sm font-bold uppercase text-zinc-800">Belum Ada Produk Aktif</p>
                                <p className="text-xs text-zinc-500">Toko ini belum menambahkan produk yang tersedia.</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
                                {products.map((product) => (
                                    <div
                                        key={product.id}
                                        className="group bg-white rounded-2xl border border-zinc-200/70 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col"
                                    >
                                        <div className="relative aspect-[4/5] bg-zinc-100 overflow-hidden">
                                            <Link href={route('product.detail', product.id)} className="block w-full h-full">
                                                <img
                                                    src={
                                                        product.thumbnail
                                                            ? `/storage/${product.thumbnail}`
                                                            : 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?q=80&w=600'
                                                    }
                                                    alt={product.name}
                                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                                />
                                            </Link>
                                            <button
                                                type="button"
                                                onClick={() => toggleFavourite(product.id)}
                                                className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-sm transition-all shadow-sm ${
                                                    product.is_favourited
                                                        ? 'bg-rose-500 text-white'
                                                        : 'bg-white/90 text-zinc-700 hover:bg-zinc-900 hover:text-white'
                                                }`}
                                            >
                                                <Heart className={`w-4 h-4 ${product.is_favourited ? 'fill-current' : ''}`} />
                                            </button>
                                        </div>
                                        <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                                            <div>
                                                <p className="text-[10px] font-bold uppercase text-zinc-400">{product.category}</p>
                                                <Link
                                                    href={route('product.detail', product.id)}
                                                    className="text-xs font-bold text-zinc-900 hover:underline line-clamp-2 mt-1"
                                                >
                                                    {product.name}
                                                </Link>
                                            </div>
                                            <div className="flex items-center justify-between pt-2 border-t border-zinc-100">
                                                <p className="text-sm font-black text-zinc-950">
                                                    Rp {Number(product.price).toLocaleString('id-ID')}
                                                </p>
                                                <button
                                                    type="button"
                                                    onClick={() => handleAddToCart(product.id)}
                                                    className="w-9 h-9 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white flex items-center justify-center transition-all"
                                                >
                                                    <ShoppingBag className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </MarketplaceLayout>
    );
}
