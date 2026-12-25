import React from 'react';
import MarketplaceLayout from '@/Layouts/MarketplaceLayout';
import { Head, Link, router } from '@inertiajs/react';
import { Heart, ShoppingBag, ArrowRight, Trash2 } from 'lucide-react';
import useCartStore from '@/Pages/Transactions/useCartStore';

export default function FavoritesIndex({ auth, products }) {
    const { setCartCount } = useCartStore();

    const removeFavourite = (productId) => {
        router.post(route('products.favourite', productId), {}, { preserveScroll: true });
    };

    const handleAddToCart = (productId) => {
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

    return (
        <MarketplaceLayout auth={auth}>
            <Head title="Wishlist Saya" />

            <div className="bg-[#F8F9FA] min-h-screen py-10">
                <div className="max-w-[1440px] mx-auto px-4 md:px-10 space-y-8">
                    <div className="flex items-end justify-between border-b border-zinc-200/80 pb-5">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-400">Saved Items</p>
                            <h1 className="text-2xl md:text-3xl font-black uppercase tracking-tight text-zinc-950 mt-1">
                                Wishlist Saya ({products?.length || 0})
                            </h1>
                        </div>
                        <Link
                            href={route('catalog.index')}
                            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-700 hover:text-zinc-950"
                        >
                            Jelajahi Katalog <ArrowRight className="w-4 h-4" />
                        </Link>
                    </div>

                    {!products || products.length === 0 ? (
                        <div className="bg-white rounded-3xl border border-zinc-200/80 p-16 text-center space-y-4">
                            <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center mx-auto">
                                <Heart className="w-8 h-8" />
                            </div>
                            <h2 className="text-lg font-black uppercase text-zinc-900">Wishlist Masih Kosong</h2>
                            <p className="text-xs text-zinc-500 max-w-md mx-auto">
                                Simpan barang preloved favoritmu di sini agar mudah dipantau sebelum kehabisan stok.
                            </p>
                            <Link
                                href={route('catalog.index')}
                                className="inline-flex items-center gap-2 bg-zinc-950 text-white px-6 py-3 rounded-xl text-xs font-bold uppercase tracking-wider"
                            >
                                Mulai Belanja <ArrowRight className="w-4 h-4" />
                            </Link>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
                            {products.map((product) => (
                                <div
                                    key={product.id}
                                    className="bg-white rounded-2xl border border-zinc-200/70 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col"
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
                                                className="w-full h-full object-cover"
                                            />
                                        </Link>
                                        <button
                                            type="button"
                                            onClick={() => removeFavourite(product.id)}
                                            title="Hapus dari Wishlist"
                                            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 hover:bg-rose-500 text-zinc-600 hover:text-white flex items-center justify-center shadow-sm transition-all"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                                        <div>
                                            {product.shop && (
                                                <Link
                                                    href={route('shops.show', product.shop.slug)}
                                                    className="text-[10px] font-bold uppercase text-zinc-400 hover:text-zinc-900 block truncate"
                                                >
                                                    {product.shop.shop_name}
                                                </Link>
                                            )}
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
                                                disabled={!product.is_available || product.stock < 1}
                                                className="w-9 h-9 rounded-xl bg-zinc-950 hover:bg-zinc-800 disabled:opacity-40 text-white flex items-center justify-center transition-all"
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
        </MarketplaceLayout>
    );
}
