import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../services/api';
import { useLanguage } from '../../contexts/LanguageContext';

export const CategoriesPage: React.FC = () => {
  const { localize } = useLanguage();
  const [categories, setCategories] = useState<any[]>([]);

  useEffect(() => {
    apiRequest<any[]>('/api/categories').then(setCategories).catch(() => {});
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-10">
        <h1 className="text-3xl font-bold tracking-tight text-neutral-950">Product Categories</h1>
        <p className="text-sm text-neutral-600 mt-1">
          Explore EVA Signage's configurable UAE catalog of custom printed corporate gifts, stationery, packaging, and apparel.
        </p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {categories.map((c) => (
          <Link
            key={c.id}
            to={`/shop/category/${c.slug}`}
            className="group border border-neutral-200 rounded-2xl overflow-hidden bg-white hover:border-neutral-400 hover:shadow-md transition flex flex-col"
          >
            <div className="aspect-[4/3] bg-neutral-50 flex items-center justify-center p-6">
              <img
                src={c.image_url || '/images/products/mug.svg'}
                alt={localize(c.name, c.name_ar)}
                className="max-h-36 object-contain group-hover:scale-105 transition"
              />
            </div>
            <div className="p-5 flex-1 flex flex-col">
              <h2 className="font-semibold text-neutral-950 text-base">
                {localize(c.name, c.name_ar)}
              </h2>
              <p className="text-xs text-neutral-500 mt-1.5 flex-1">
                {localize(c.description, c.description_ar)}
              </p>
              <div className="text-xs font-semibold text-neutral-900 mt-4">
                {c.product_count} products →
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};
