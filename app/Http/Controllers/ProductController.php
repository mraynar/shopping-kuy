<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Shop;
use App\Models\Category;
use App\Models\Cart;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Illuminate\Http\RedirectResponse;

class ProductController extends Controller
{
    public function catalog(Request $request): Response
    {
        $user = Auth::user();
        $favIds = $user ? $user->favorites()->pluck('product_id')->toArray() : [];

        $query = Product::query()
            ->with('shop:id,shop_name,slug,status')
            ->where('is_available', true)
            ->where('stock', '>', 0);

        if ($search = trim((string) $request->query('q', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('brand', 'like', "%{$search}%")
                    ->orWhere('category', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        if ($category = $request->query('category')) {
            $query->where('category', $category);
        }

        if ($gender = $request->query('gender')) {
            $query->where('gender', $gender);
        }

        if ($condition = $request->query('condition')) {
            $query->where('condition', $condition);
        }

        if ($minPrice = $request->query('min_price')) {
            $query->where('price', '>=', (int) $minPrice);
        }

        if ($maxPrice = $request->query('max_price')) {
            $query->where('price', '<=', (int) $maxPrice);
        }

        match ($request->query('sort', 'newest')) {
            'price_asc'  => $query->orderBy('price', 'asc'),
            'price_desc' => $query->orderBy('price', 'desc'),
            default      => $query->latest(),
        };

        $products = $query->paginate(16)->withQueryString()->through(function ($product) use ($favIds) {
            $arr = $product->toArray();
            $arr['is_favourited'] = in_array($product->id, $favIds);
            return $arr;
        });

        return Inertia::render('Catalog/Index', array_merge([
            'products' => $products,
            'filters'  => $request->only(['q', 'category', 'gender', 'condition', 'min_price', 'max_price', 'sort']),
        ], $this->getMasterData()));
    }

    public function favorites(): Response
    {
        /** @var \App\Models\User $user */
        $user = Auth::user();

        $products = Product::query()
            ->with('shop:id,shop_name,slug')
            ->whereIn('id', $user->favorites()->pluck('product_id'))
            ->latest()
            ->get()
            ->map(function ($product) {
                $arr = $product->toArray();
                $arr['is_favourited'] = true;
                return $arr;
            });

        return Inertia::render('Favorites/Index', [
            'products' => $products,
        ]);
    }

    public function index(): Response
    {
        /** @var \App\Models\User $user */
        $user = Auth::user();
        $shop = Shop::query()->where('user_id', $user->id)->first();
        $products = $shop
            ? Product::query()->where('shop_id', $shop->id)->latest()->get()
            : collect([]);

        return Inertia::render('Products/Index', array_merge([
            'products' => $products,
            'shop' => $shop,
        ], $this->getMasterData()));
    }

    public function show(Product $product): Response
    {
        $product->load(['shop', 'reviews.user:id,name,avatar']);

        $user = Auth::user();
        $isInCart = false;
        $isFavourited = false;
        if ($user) {
            $isInCart = Cart::query()
                ->where('user_id', $user->id)
                ->where('product_id', $product->id)
                ->exists();
            $isFavourited = $user->favorites()->where('product_id', $product->id)->exists();
        }

        $reviewsCount = $product->reviews->count();
        $ratingAvg = $reviewsCount > 0 ? round($product->reviews->avg('rating'), 1) : 5.0;

        $relatedProducts = Product::query()
            ->with('shop:id,shop_name,slug')
            ->where('id', '!=', $product->id)
            ->where('is_available', true)
            ->where('category', $product->category)
            ->latest()
            ->take(4)
            ->get();

        return Inertia::render('ProductDetail', [
            'product' => $product,
            'isInCart' => $isInCart,
            'isFavourited' => $isFavourited,
            'ratingAvg' => $ratingAvg,
            'reviewsCount' => $reviewsCount,
            'relatedProducts' => $relatedProducts,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'price' => 'required|numeric',
            'stock' => 'required|integer|min:1',
            'weight' => 'required|integer',
            'gender' => 'required|in:pria,wanita,unisex',
            'condition' => 'required|in:new,like_new,good,fair',
            'category' => 'required',
            'description' => 'required',
            'images' => 'required|array',
            'images.*' => 'image|mimes:jpg,jpeg,png|max:2048',
        ]);

        /** @var \App\Models\User $user */
        $user = Auth::user();
        $shop = Shop::query()->where('user_id', $user->id)->first();
        $imagePaths = $this->uploadImages($request);

        Product::query()->create([
            'shop_id' => $shop->id,
            'name' => $request->name,
            'slug' => Str::slug($request->name) . '-' . Str::lower(Str::random(5)),
            'description' => $request->description,
            'price' => $request->price,
            'stock' => $request->stock,
            'weight' => $request->weight,
            'size' => $request->size,
            'brand' => $request->brand,
            'condition' => $request->condition,
            'gender' => $request->gender,
            'category' => $request->category,
            'images' => $imagePaths,
            'thumbnail' => $imagePaths[0] ?? null,
            'is_negotiable' => $request->is_negotiable ?? true,
            'is_available' => true,
        ]);

        return back()->with('message', 'Produk berhasil diterbitkan!');
    }

    public function update(Request $request, Product $product): RedirectResponse
    {
        $shop = Shop::query()->where('user_id', Auth::id())->firstOrFail();
        abort_if($product->shop_id !== $shop->id, 403);

        $validated = $request->validate([
            'name'          => 'required|string|max:255',
            'price'         => 'required|numeric|min:1000',
            'stock'         => 'required|integer|min:0',
            'weight'        => 'required|integer|min:1',
            'gender'        => 'required|in:pria,wanita,unisex',
            'condition'     => 'required|in:new,like_new,good,fair',
            'category'      => 'required|string',
            'brand'         => 'nullable|string|max:100',
            'size'          => 'nullable|string|max:50',
            'description'   => 'required|string',
            'is_negotiable' => 'boolean',
            'images'        => 'nullable|array',
            'images.*'      => 'image|mimes:jpg,jpeg,png|max:2048',
        ]);

        if ($request->hasFile('images')) {
            $newPaths = $this->uploadImages($request);
            $validated['images'] = $newPaths;
            $validated['thumbnail'] = $newPaths[0] ?? $product->thumbnail;
        }

        $validated['is_available'] = ((int) $validated['stock']) > 0;
        $product->update($validated);

        return back()->with('message', 'Produk berhasil diperbarui!');
    }

    public function destroy(Product $product): RedirectResponse
    {
        $shop = Shop::query()->where('user_id', Auth::id())->firstOrFail();
        abort_if($product->shop_id !== $shop->id, 403);

        if (is_array($product->images)) {
            foreach ($product->images as $img) {
                if ($img && Storage::disk('public')->exists($img)) {
                    Storage::disk('public')->delete($img);
                }
            }
        }

        $product->delete();
        return back()->with('message', 'Produk berhasil dihapus.');
    }

    public function toggleAvailability(Product $product): RedirectResponse
    {
        $shop = Shop::query()->where('user_id', Auth::id())->firstOrFail();
        abort_if($product->shop_id !== $shop->id, 403);

        $product->update(['is_available' => !$product->is_available]);
        return back()->with('message', 'Status ketersediaan produk diperbarui.');
    }

    public function toggleFavourite(Product $product): RedirectResponse
    {
        /** @var \App\Models\User $user */
        $user = Auth::user();

        $favourite = $user->favorites()->where('product_id', $product->id)->first();

        if ($favourite) {
            $favourite->delete();
            $status = 'Produk dihapus dari favorit.';
        } else {
            $user->favorites()->create(['product_id' => $product->id]);
            $status = 'Produk berhasil disukai.';
        }

        return back()->with('message', $status);
    }

    private function getMasterData(): array
    {
        return [
            'categories' => Category::query()->select('id', 'name')->get(),
            'genders' => [
                ['value' => 'pria', 'label' => 'Pria'],
                ['value' => 'wanita', 'label' => 'Wanita'],
                ['value' => 'unisex', 'label' => 'Unisex'],
            ],
            'conditions' => [
                ['value' => 'new', 'label' => 'Baru (BNIB/NWOT)'],
                ['value' => 'like_new', 'label' => 'Seperti Baru (VGC)'],
                ['value' => 'good', 'label' => 'Layak Pakai (Good)'],
                ['value' => 'fair', 'label' => 'Biasa (Fair)'],
            ],
        ];
    }

    private function uploadImages(Request $request): array
    {
        $paths = [];
        if ($request->hasFile('images')) {
            foreach ($request->file('images') as $image) {
                $paths[] = $image->store('products', 'public');
            }
        }
        return $paths;
    }
}
