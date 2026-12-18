import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Filter, Search } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { useLanguage } from '../../contexts/LanguageContext';
import { ProductCard, ProductSummary } from '../../components/product/ProductCard';

interface CategoryItem {
  id: number;
  name: string;
  name_ar?: string;
  slug: string;
  description?: string;
  product_count: number;
}

export const ProductsPage: React.FC = () => {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { localize, t } = useLanguage();

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const search = searchParams.get('search') || '';
  const sort = searchParams.get('sort') || 'featured';
  const activeCategory = slug || searchParams.get('category') || '';

  useEffect(() => {
    apiRequest<CategoryItem[]>('/api/categories').then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (activeCategory) params.set('category', activeCategory);
    if (sort) params.set('sort', sort);
    apiRequest<{ items: ProductSummary[]; total: number }>(`/api/products?${params.toString()}`)
      .then((res) => {
        setProducts(res.items);
        setTotal(res.total);
      })
      .finally(() => setLoading(false));
  }, [search, activeCategory, sort]);

  const currentCat = categories.find((c) => c.slug === activeCategory);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Breadcrumb & Header */}
      <div className="mb-8">
        <div className="text-xs text-neutral-500 mb-2">
          <Link to="/shop" className="hover:underline">Shop</Link> /{' '}
          <span className="text-neutral-900 font-medium">
            {currentCat ? localize(currentCat.name, currentCat.name_ar) : t('allProducts')}
          </span>
        </div>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-neutral-950">
              {currentCat ? localize(currentCat.name, currentCat.name_ar) : t('allProducts')}
            </h1>
            {currentCat?.description && (
              <p className="text-sm text-neutral-600 mt-1 max-w-2xl">{currentCat.description}</p>
            )}
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute start-3 top-2.5" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  const next = new URLSearchParams(searchParams);
                  if (e.target.value) next.set('search', e.target.value);
                  else next.delete('search');
                  setSearchParams(next);
                }}
                placeholder="Filter by name or SKU..."
                className="ps-9 pe-3 py-2 text-sm border border-neutral-200 rounded-xl outline-none focus:border-neutral-500"
              />
            </div>
            <select
              value={sort}
              onChange={(e) => {
                const next = new URLSearchParams(searchParams);
                next.set('sort', e.target.value);
                setSearchParams(next);
              }}
              className="px-3 py-2 text-sm border border-neutral-200 rounded-xl bg-white outline-none"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name">Name A–Z</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
        {/* Category Sidebar */}
        <aside className="lg:col-span-3 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-3">
            <Filter className="w-3.5 h-3.5" /> Categories
          </div>
          <Link
            to="/shop/products"
            className={`block px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
              !activeCategory ? 'bg-neutral-950 text-white' : 'text-neutral-700 hover:bg-neutral-100'
            }`}
          >
            All Products
          </Link>
          {categories.map((c) => (
            <Link
              key={c.id}
              to={`/shop/category/${c.slug}`}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                activeCategory === c.slug
                  ? 'bg-neutral-950 text-white'
                  : 'text-neutral-700 hover:bg-neutral-100'
              }`}
            >
              <span>{localize(c.name, c.name_ar)}</span>
              <span className="text-xs opacity-70">{c.product_count}</span>
            </Link>
          ))}
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          <div className="text-xs text-neutral-500 mb-4">Showing {total} configurable products</div>
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-96 rounded-2xl bg-neutral-100 animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="border border-neutral-200 rounded-2xl p-12 text-center">
              <p className="text-neutral-600 mb-4">No products matched your current filter.</p>
              <Link to="/shop/products" className="text-sm font-semibold underline">
                Reset Filters
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
