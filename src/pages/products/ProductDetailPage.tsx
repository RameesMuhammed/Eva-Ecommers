import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  Clock,
  FileUp,
  Heart,
  MessageCircle,
  Palette,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { useLanguage } from '../../contexts/LanguageContext';
import { useCart } from '../../contexts/CartContext';
import { useAuth } from '../../contexts/AuthContext';
import { buildWhatsAppUrl, formatAED } from '../../utils/constants';
import { ProductCard, ProductSummary } from '../../components/product/ProductCard';

interface PrintingMethodItem {
  code: string;
  name: string;
  name_ar?: string;
  setup_fee: number;
  per_unit_fee: number;
}

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { localize, t } = useLanguage();
  const { addToCart } = useCart();
  const { user } = useAuth();

  const [product, setProduct] = useState<any>(null);
  const [printingMethods, setPrintingMethods] = useState<PrintingMethodItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState('');

  // Configurator state
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [printingMethod, setPrintingMethod] = useState('');
  const [printSides, setPrintSides] = useState(1);
  const [printColors, setPrintColors] = useState(1);
  const [packaging, setPackaging] = useState('');
  const [finishing, setFinishing] = useState('');
  const [quantity, setQuantity] = useState(50);
  const [pricing, setPricing] = useState<any>(null);
  const [artworkFile, setArtworkFile] = useState<any>(null);
  const [uploading, setUploading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiRequest<any>(`/api/products/${slug}`),
      apiRequest<PrintingMethodItem[]>('/api/printing-methods'),
    ])
      .then(([prod, methods]) => {
        setProduct(prod);
        setPrintingMethods(methods);
        setActiveImage(prod.primary_image);
        setSelectedColor(prod.available_colors?.[0]?.name || '');
        setSelectedSize(prod.available_sizes?.[0] || '');
        setPrintingMethod(prod.allowed_printing_methods?.[0] || '');
        setPackaging(prod.packaging_options?.[0]?.code || '');
        setFinishing(prod.finishing_options?.[0]?.code || '');
        setQuantity(prod.min_order_qty || 25);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    if (!product || quantity < product.min_order_qty) return;
    const params = new URLSearchParams({
      quantity: String(quantity),
      print_sides: String(printSides),
      print_colors: String(printColors),
    });
    if (printingMethod) params.set('printing_method', printingMethod);
    if (packaging) params.set('packaging_option', packaging);
    if (finishing) params.set('finishing_option', finishing);

    apiRequest(`/api/products/${product.id}/pricing?${params.toString()}`)
      .then(setPricing)
      .catch(() => {});
  }, [product, quantity, printingMethod, printSides, printColors, packaging, finishing]);

  const handleArtworkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatusMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiRequest('/api/artwork/upload', { method: 'POST', body: fd });
      setArtworkFile(res);
    } catch (err: any) {
      setStatusMsg(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleAddToCart = async () => {
    if (!product) return;
    setAdding(true);
    setStatusMsg('');
    try {
      await addToCart({
        product_id: product.id,
        quantity,
        selected_color: selectedColor,
        selected_size: selectedSize,
        printing_method: printingMethod,
        print_colors: printColors,
        print_sides: printSides,
        packaging_option: packaging,
        finishing_option: finishing,
        artwork_file_id: artworkFile?.id || null,
      });
      navigate('/shop/cart');
    } catch (err: any) {
      setStatusMsg(err.message);
    } finally {
      setAdding(false);
    }
  };

  const handleWishlist = async () => {
    if (!user) {
      navigate('/shop/login');
      return;
    }
    await apiRequest(`/api/customer/wishlist/${product.id}`, { method: 'POST' });
    setStatusMsg('Saved to your wishlist.');
  };

  if (loading) {
    return <div className="max-w-7xl mx-auto px-4 py-16 text-center text-neutral-500">Loading product...</div>;
  }
  if (!product) {
    return <div className="max-w-7xl mx-auto px-4 py-16 text-center">Product not found.</div>;
  }

  const allowedMethods = printingMethods.filter((m) =>
    (product.allowed_printing_methods || []).includes(m.code)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="text-xs text-neutral-500 mb-6">
        <Link to="/shop" className="hover:underline">Shop</Link> /{' '}
        <Link to={`/shop/category/${product.category_slug}`} className="hover:underline">
          {localize(product.category_name, product.category_name_ar)}
        </Link>{' '}
        / <span className="text-neutral-900 font-medium">{localize(product.name, product.name_ar)}</span>
      </div>

      <div className="grid lg:grid-cols-12 gap-10">
        {/* Left: Image Gallery & Specs */}
        <div className="lg:col-span-6 space-y-6">
          <div className="aspect-square bg-neutral-50 border border-neutral-200 rounded-3xl flex items-center justify-center p-8">
            <img
              src={activeImage || product.primary_image}
              alt={product.name}
              className="max-h-full object-contain"
            />
          </div>

          {product.images?.length > 1 && (
            <div className="flex gap-3">
              {product.images.map((img: any) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImage(img.url)}
                  className={`w-20 h-20 rounded-xl border p-2 bg-neutral-50 cursor-pointer ${
                    activeImage === img.url ? 'border-neutral-950' : 'border-neutral-200'
                  }`}
                >
                  <img src={img.url} alt={img.alt_text} className="w-full h-full object-contain" />
                </button>
              ))}
            </div>
          )}

          {/* Quantity Pricing Table */}
          {product.pricing_tiers?.length > 0 && (
            <div className="border border-neutral-200 rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-neutral-950 mb-3">
                Quantity-Based Pricing (Admin-Configurable · AED)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-neutral-200 text-neutral-500 text-xs">
                      <th className="text-start py-2">Quantity Tier</th>
                      <th className="text-end py-2">Base Unit Price</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {product.pricing_tiers.map((tier: any) => (
                      <tr
                        key={tier.id}
                        onClick={() => setQuantity(tier.min_qty)}
                        className="cursor-pointer hover:bg-neutral-50"
                      >
                        <td className="py-2 font-medium">
                          {tier.min_qty}{tier.max_qty ? ` – ${tier.max_qty}` : '+'} units
                        </td>
                        <td className="py-2 text-end font-semibold text-neutral-950">
                          {formatAED(tier.unit_price)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Product Specifications */}
          <div className="border border-neutral-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-neutral-950">Specifications</h3>
            <p className="text-sm text-neutral-600 leading-relaxed">
              {localize(product.description, product.description_ar)}
            </p>
            <dl className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-neutral-100">
              <div>
                <dt className="text-neutral-500">SKU</dt>
                <dd className="font-medium text-neutral-900">{product.sku}</dd>
              </div>
              <div>
                <dt className="text-neutral-500">Material</dt>
                <dd className="font-medium text-neutral-900">{localize(product.material, product.material_ar)}</dd>
              </div>
              <div>
                <dt className="text-neutral-500">Printing Area</dt>
                <dd className="font-medium text-neutral-900">{product.printing_area}</dd>
              </div>
              <div>
                <dt className="text-neutral-500">Availability</dt>
                <dd className="font-medium text-neutral-900 capitalize">{product.stock_status.replace('_', ' ')}</dd>
              </div>
              {product.attributes?.map((a: any) => (
                <div key={a.id}>
                  <dt className="text-neutral-500">{a.name}</dt>
                  <dd className="font-medium text-neutral-900">{a.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {/* Right: Configurator & Live Pricing */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                  {localize(product.category_name, product.category_name_ar)} · {product.sku}
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-neutral-950 mt-1">
                  {localize(product.name, product.name_ar)}
                </h1>
              </div>
              <button
                type="button"
                onClick={handleWishlist}
                className="p-2.5 rounded-full border border-neutral-200 hover:bg-neutral-100 transition cursor-pointer"
                title="Save to Wishlist"
              >
                <Heart className="w-5 h-5 text-neutral-700" />
              </button>
            </div>
            <p className="text-sm text-neutral-600 mt-2">
              {localize(product.short_description, product.short_description_ar)}
            </p>
          </div>

          {/* Interactive Designer Banner */}
          {product.is_customizable && (
            <div className="bg-neutral-950 text-white rounded-2xl p-4 flex items-center justify-between gap-4">
              <div className="text-sm">
                <div className="font-semibold">Want to preview your logo live on this product?</div>
                <div className="text-xs text-neutral-400">Open our interactive custom designer to position, resize & rotate artwork.</div>
              </div>
              <Link
                to={`/shop/customize/${product.id}`}
                className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-neutral-950 text-xs font-semibold hover:bg-neutral-200 transition"
              >
                <Palette className="w-3.5 h-3.5" /> Open Designer
              </Link>
            </div>
          )}

          {/* Options Form */}
          <div className="space-y-5 border border-neutral-200 rounded-2xl p-6">
            {/* Color */}
            {product.available_colors?.length > 0 && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2">
                  Product Color: <span className="text-neutral-950">{selectedColor}</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {product.available_colors.map((c: any) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setSelectedColor(c.name)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium cursor-pointer transition ${
                        selectedColor === c.name
                          ? 'border-neutral-950 bg-neutral-950 text-white'
                          : 'border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-neutral-300"
                        style={{ backgroundColor: c.hex }}
                      />
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Size */}
            {product.available_sizes?.length > 0 && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2">
                  Size / Capacity
                </label>
                <div className="flex flex-wrap gap-2">
                  {product.available_sizes.map((s: string) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSelectedSize(s)}
                      className={`px-3.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                        selectedSize === s
                          ? 'border-neutral-950 bg-neutral-950 text-white'
                          : 'border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Printing Method & Sides */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1.5">
                  Printing Method
                </label>
                <select
                  value={printingMethod}
                  onChange={(e) => setPrintingMethod(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded-xl bg-white"
                >
                  {allowedMethods.map((m) => (
                    <option key={m.code} value={m.code}>
                      {localize(m.name, m.name_ar)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1.5">
                  Print Coverage / Sides
                </label>
                <select
                  value={printSides}
                  onChange={(e) => setPrintSides(Number(e.target.value))}
                  className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded-xl bg-white"
                >
                  <option value={1}>Single-Side Print</option>
                  <option value={2}>Double-Side Print</option>
                  <option value={3}>Full-Wrap / Multi-Location</option>
                </select>
              </div>
            </div>

            {/* Packaging & Finishing */}
            <div className="grid sm:grid-cols-2 gap-4">
              {product.packaging_options?.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1.5">
                    Packaging
                  </label>
                  <select
                    value={packaging}
                    onChange={(e) => setPackaging(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded-xl bg-white"
                  >
                    {product.packaging_options.map((o: any) => (
                      <option key={o.code} value={o.code}>
                        {o.name} {o.fee > 0 ? `(+AED ${o.fee}/unit)` : '(Included)'}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {product.finishing_options?.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1.5">
                    Finishing
                  </label>
                  <select
                    value={finishing}
                    onChange={(e) => setFinishing(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded-xl bg-white"
                  >
                    {product.finishing_options.map((o: any) => (
                      <option key={o.code} value={o.code}>
                        {o.name} {o.fee > 0 ? `(+AED ${o.fee}/unit)` : '(Standard)'}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Quantity & Artwork Upload */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1.5">
                  Quantity (Min: {product.min_order_qty})
                </label>
                <input
                  type="number"
                  min={product.min_order_qty}
                  max={product.max_order_qty}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3.5 py-2.5 text-sm font-semibold border border-neutral-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1.5">
                  Upload Logo / Artwork (PNG, JPG, SVG, PDF)
                </label>
                <label className="flex items-center justify-center gap-2 px-3.5 py-2.5 border border-dashed border-neutral-300 rounded-xl text-xs font-medium text-neutral-700 hover:border-neutral-950 cursor-pointer">
                  <FileUp className="w-4 h-4" />
                  {uploading ? 'Uploading...' : artworkFile ? artworkFile.original_filename : 'Choose File'}
                  <input type="file" accept=".png,.jpg,.jpeg,.svg,.pdf" onChange={handleArtworkUpload} className="hidden" />
                </label>
              </div>
            </div>

            {artworkFile && (
              <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs space-y-1">
                <div className="font-semibold text-neutral-900 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-600" /> Artwork Uploaded: {artworkFile.original_filename}
                </div>
                <div className="text-neutral-600">{artworkFile.print_readiness_notes}</div>
              </div>
            )}

            {/* Live Pricing Summary */}
            {pricing && (
              <div className="bg-neutral-50 rounded-2xl p-4 space-y-2 text-sm border border-neutral-200">
                <div className="flex justify-between text-neutral-600">
                  <span>Base ({quantity} × {formatAED(pricing.base_unit_price)})</span>
                  <span>{formatAED(pricing.product_subtotal)}</span>
                </div>
                <div className="flex justify-between text-neutral-600">
                  <span>Printing & Setup ({pricing.printing_method_name || 'Standard'})</span>
                  <span>{formatAED(pricing.printing_total + pricing.artwork_prep_fee)}</span>
                </div>
                {(pricing.packaging_total + pricing.finishing_total) > 0 && (
                  <div className="flex justify-between text-neutral-600">
                    <span>Packaging & Finishing</span>
                    <span>{formatAED(pricing.packaging_total + pricing.finishing_total)}</span>
                  </div>
                )}
                <div className="flex justify-between items-baseline pt-2 border-t border-neutral-200 font-bold text-neutral-950">
                  <span>Estimated Line Total (excl. VAT)</span>
                  <span className="text-xl">{formatAED(pricing.line_total)}</span>
                </div>
                <div className="text-xs text-neutral-500 flex justify-between">
                  <span>Effective unit price: {formatAED(pricing.effective_unit_price)}</span>
                  <span>+5% UAE VAT at checkout</span>
                </div>
              </div>
            )}

            {statusMsg && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                {statusMsg}
              </div>
            )}

            {/* CTAs */}
            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={adding || quantity < product.min_order_qty}
                onClick={handleAddToCart}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-neutral-950 text-white font-semibold text-sm hover:bg-neutral-800 disabled:opacity-50 transition cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                {adding ? 'Adding...' : t('addToCart')}
              </button>
              <a
                href={buildWhatsAppUrl({
                  productName: product.name,
                  quantity,
                  printingMethod: printingMethod || 'Standard',
                  artworkStatus: artworkFile ? 'Uploaded' : 'Will share on WhatsApp',
                })}
                target="_blank"
                rel="noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl border border-emerald-600 text-emerald-700 font-semibold text-sm hover:bg-emerald-50 transition"
              >
                <MessageCircle className="w-4 h-4" />
                {t('whatsappEnquiry')}
              </a>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 text-[11px] text-neutral-500">
              <div className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> {product.production_lead_time_days} days prod.</div>
              <div className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5" /> Proof approval</div>
              <div className="flex items-center gap-1.5"><Truck className="w-3.5 h-3.5" /> UAE delivery</div>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {product.related_products?.length > 0 && (
        <section className="mt-16 pt-12 border-t border-neutral-200">
          <h2 className="text-2xl font-bold text-neutral-950 mb-6">Related Products</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {product.related_products.map((rp: ProductSummary) => (
              <ProductCard key={rp.id} product={rp} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
