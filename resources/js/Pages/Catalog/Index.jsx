import React, { useState } from 'react';
import MarketplaceLayout from '@/Layouts/MarketplaceLayout';
import { Head, Link, router } from '@inertiajs/react';
import { Search, SlidersHorizontal, Heart, ShoppingBag, X, RotateCcw } from 'lucide-react';
import useCartStore from '@/Pages/Transactions/useCartStore';

const CONDITION_LABELS = {
    new: 'Baru (BNIB)',
    like_new: 'Seperti Baru',
    good: 'Layak Pakai',
    fair: 'Biasa',
};

export default function CatalogIndex({ auth, products, filters, categories, genders, conditions }) {
    const [q, setQ] = useState(filters?.q || '');
    const [category, setCategory] = useState(filters?.category || '');
    const [gender, setGender] = useState(filters?.gender || '');
    const [condition, setCondition] = useState(filters?.condition || '');
    const [sort, setSort] = useState(filters?.sort || 'newest');
    const [minPrice, setMinPrice] = useState(filters?.min_price || '');
    const [maxPrice, setMaxPrice] = useState(filters?.max_price || '');
    const [showMobileFilters, setShowMobileFilters] = useState(false);
    const { setCartCount } = useCartStore();

    const applyFilters = (overrides = {}) => {
        const params = {
            q,
            category,
            gender,
            condition,
            sort,
            min_price: minPrice,
            max_price: maxPrice,
            ...overrides,
        };
        const clean = Object.fromEntries(
            Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
        );
        router.get(route('catalog.index'), clean, { preserveState: true, preserveScroll: true });
    };

    const resetFilters = () => {
        setQ('');
        setCategory('');
        setGender('');
        setCondition('');
        setSort('newest');
        setMinPrice('');
        setMaxPrice('');
        router.get(route('catalog.index'));
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        applyFilters({ q });
    };

    const toggleFavourite = (productId) => {
        if (!auth?.user) {
            router.get(route('login'));
            return;
        }
        router.post(route('products.favourite', productId), {}, { preserveScroll: true });
    };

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

    const items = products?.data || [];
    const activeFilterCount = [category, gender, condition, minPrice, maxPrice].filter(Boolean).length;

    return (
        <MarketplaceLayout auth={auth}>
            <Head title="Katalog Produk" />

            <div className="bg-[#F8F9FA] min-h-screen py-8 md:py-12">
                <div className="max-w-[1440px] mx-auto px-4 md:px-10">
                    {/* Header */}
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-zinc-200/80 mb-8">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-400">
                                Curated Preloved Catalog
                            </p>
                            <h1 className="text-2xl md:text-3xl font-black uppercase tracking-tight text-zinc-950 mt-1">
                                Jelajahi Koleksi
                            </h1>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:w-72">
                                <input
                                    type="text"
                                    value={q}
                                    onChange={(e) => setQ(e.target.value)}
                                    placeholder="Cari produk, brand..."
                                    className="w-full bg-white border border-zinc-200 rounded-xl pl-4 pr-10 py-2.5 text-xs font-medium focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900"
                                />
                                <button
                                    type="submit"
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-900"
                                >
                                    <Search className="w-4 h-4" />
                                </button>
                            </form>

                            <select
                                value={sort}
                                onChange={(e) => {
                                    setSort(e.target.value);
                                    applyFilters({ sort: e.target.value });
                                }}
                                className="bg-white border border-zinc-200 rounded-xl px-3.5 py-2.5 text-xs font-bold uppercase tracking-wide text-zinc-800 focus:ring-2 focus:ring-zinc-900"
                            >
                                <option value="newest">Terbaru</option>
                                <option value="price_asc">Harga Terendah</option>
                                <option value="price_desc">Harga Tertinggi</option>
                            </select>

                            <button
                                type="button"
                                onClick={() => setShowMobileFilters(!showMobileFilters)}
                                className="lg:hidden inline-flex items-center gap-2 bg-zinc-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold uppercase"
                            >
                                <SlidersHorizontal className="w-4 h-4" />
                                Filter {activeFilterCount > 0 && `(${activeFilterCount})`}
                            </button>
                        </div>
                    </div>

                    <div className="flex flex-col lg:flex-row gap-8">
                        {/* Sidebar Filters */}
                        <aside className={`lg:w-64 shrink-0 space-y-6 ${showMobileFilters ? 'block' : 'hidden lg:block'}`}>
                            <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 space-y-6 shadow-sm">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-black uppercase tracking-wider text-zinc-900">
                                        Filter Produk
                                    </span>
                                    {activeFilterCount > 0 && (
                                        <button
                                            type="button"
                                            onClick={resetFilters}
                                            className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:underline"
                                        >
                                            <RotateCcw className="w-3 h-3" /> Reset
                                        </button>
                                    )}
                                </div>

                                {/* Category */}
                                <div className="space-y-2.5">
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Kategori</p>
                                    <div className="flex flex-wrap gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setCategory('');
                                                applyFilters({ category: '' });
                                            }}
                                            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                                                category === ''
                                                    ? 'bg-zinc-950 text-white'
                                                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                                            }`}
                                        >
                                            Semua
                                        </button>
                                        {categories?.map((cat) => (
                                            <button
                                                key={cat.id}
                                                type="button"
                                                onClick={() => {
                                                    setCategory(cat.name);
                                                    applyFilters({ category: cat.name });
                                                }}
                                                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                                                    category === cat.name
                                                        ? 'bg-zinc-950 text-white'
                                                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                                                }`}
                                            >
                                                {cat.name}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Gender */}
                                <div className="space-y-2.5 pt-4 border-t border-zinc-100">
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Gender</p>
                                    <div className="space-y-1.5">
                                        {genders?.map((g) => (
                                            <label key={g.value} className="flex items-center gap-2.5 text-xs font-medium text-zinc-700 cursor-pointer">
                                                <input
                                                    type="radio"
                                                    name="gender"
                                                    checked={gender === g.value}
                                                    onChange={() => {
                                                        setGender(g.value);
                                                        applyFilters({ gender: g.value });
                                                    }}
                                                    className="text-zinc-900 focus:ring-zinc-900"
                                                />
                                                {g.label}
                                            </label>
                                        ))}
                                        {gender && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setGender('');
                                                    applyFilters({ gender: '' });
                                                }}
                                                className="text-[11px] text-zinc-400 hover:text-zinc-900 font-semibold"
                                            >
                                                Hapus filter gender
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Condition */}
                                <div className="space-y-2.5 pt-4 border-t border-zinc-100">
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Kondisi</p>
                                    <select
                                        value={condition}
                                        onChange={(e) => {
                                            setCondition(e.target.value);
                                            applyFilters({ condition: e.target.value });
                                        }}
                                        className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-700"
                                    >
                                        <option value="">Semua Kondisi</option>
                                        {conditions?.map((c) => (
                                            <option key={c.value} value={c.value}>{c.label}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Price Range */}
                                <div className="space-y-2.5 pt-4 border-t border-zinc-100">
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Rentang Harga</p>
                                    <div className="grid grid-cols-2 gap-2">
                                        <input
                                            type="number"
                                            placeholder="Min"
                                            value={minPrice}
                                            onChange={(e) => setMinPrice(e.target.value)}
                                            className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-2.5 py-2 text-xs"
                                        />
                                        <input
                                            type="number"
                                            placeholder="Max"
                                            value={maxPrice}
                                            onChange={(e) => setMaxPrice(e.target.value)}
                                            className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-2.5 py-2 text-xs"
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => applyFilters()}
                                        className="w-full bg-zinc-900 hover:bg-zinc-800 text-white py-2 rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all"
                                    >
                                        Terapkan Harga
                                    </button>
                                </div>
                            </div>
                        </aside>

                        {/* Product Grid */}
                        <div className="flex-1">
                            <div className="flex items-center justify-between mb-4 text-xs text-zinc-500 font-medium">
                                <span>
                                    Menampilkan <strong className="text-zinc-900">{products?.total || items.length}</strong> produk tersedia
                                </span>
                                {q && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setQ('');
                                            applyFilters({ q: '' });
                                        }}
                                        className="inline-flex items-center gap-1 bg-zinc-200/70 px-2.5 py-1 rounded-full text-[11px] font-bold text-zinc-700"
                                    >
                                        Pencarian: "{q}" <X className="w-3 h-3" />
                                    </button>
                                )}
                            </div>

                            {items.length === 0 ? (
                                <div className="bg-white rounded-3xl border border-zinc-200/80 p-16 text-center space-y-4">
                                    <p className="text-base font-black uppercase text-zinc-800">Produk Tidak Ditemukan</p>
                                    <p className="text-xs text-zinc-500 max-w-md mx-auto">
                                        Coba ubah kata kunci pencarian atau reset filter untuk melihat koleksi preloved lainnya.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={resetFilters}
                                        className="inline-flex items-center gap-2 bg-zinc-950 text-white px-6 py-3 rounded-xl text-xs font-bold uppercase tracking-wider"
                                    >
                                        Reset Filter
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-5">
                                        {items.map((product) => (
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

                                                    <span className="absolute top-3 left-3 bg-white/95 backdrop-blur-sm px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide text-zinc-900 shadow-sm">
                                                        {CONDITION_LABELS[product.condition] || product.condition}
                                                    </span>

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
                                                        {product.shop ? (
                                                            <Link
                                                                href={route('shops.show', product.shop.slug)}
                                                                className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 hover:text-zinc-900 block truncate"
                                                            >
                                                                {product.shop.shop_name}
                                                            </Link>
                                                        ) : (
                                                            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                                                                {product.brand || 'Preloved'}
                                                            </span>
                                                        )}

                                                        <Link
                                                            href={route('product.detail', product.id)}
                                                            className="text-xs font-bold text-zinc-900 hover:underline line-clamp-2 mt-1 leading-snug"
                                                        >
                                                            {product.name}
                                                        </Link>
                                                    </div>

                                                    <div className="flex items-center justify-between pt-2 border-t border-zinc-100">
                                                        <div>
                                                            <p className="text-sm font-black text-zinc-950">
                                                                Rp {Number(product.price).toLocaleString('id-ID')}
                                                            </p>
                                                            {product.size && (
                                                                <p className="text-[10px] text-zinc-400 font-semibold uppercase">
                                                                    Size {product.size}
                                                                </p>
                                                            )}
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleAddToCart(product.id)}
                                                            title="Tambah ke Tas"
                                                            className="w-9 h-9 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white flex items-center justify-center transition-all active:scale-95"
                                                        >
                                                            <ShoppingBag className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Pagination */}
                                    {products?.links && products.links.length > 3 && (
                                        <div className="flex justify-center flex-wrap gap-2 mt-10">
                                            {products.links.map((link, idx) => (
                                                <button
                                                    key={idx}
                                                    disabled={!link.url}
                                                    onClick={() => link.url && router.visit(link.url, { preserveScroll: true })}
                                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                                                        link.active
                                                            ? 'bg-zinc-950 text-white'
                                                            : link.url
                                                            ? 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                                                            : 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
                                                    }`}
                                                />
                                            ))}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </MarketplaceLayout>
    );
}
