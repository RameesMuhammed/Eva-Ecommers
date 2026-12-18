import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  FileUp,
  RotateCcw,
  Save,
  ShoppingBag,
  Type,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { useCart } from '../../contexts/CartContext';
import { formatAED } from '../../utils/constants';

export const CustomDesignerPage: React.FC = () => {
  const { productId } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();

  const [products, setProducts] = useState<any[]>([]);
  const [product, setProduct] = useState<any>(null);
  const [printingMethods, setPrintingMethods] = useState<any[]>([]);

  const [selectedColor, setSelectedColor] = useState<{ name: string; hex: string }>({
    name: 'Pure White',
    hex: '#FFFFFF',
  });
  const [printingMethod, setPrintingMethod] = useState('uv_print');
  const [printLocation, setPrintLocation] = useState<'front' | 'back' | 'side'>('front');
  const [bgColor, setBgColor] = useState('#F7F7F8');
  const [zoom, setZoom] = useState(1);
  const [quantity, setQuantity] = useState(50);
  const [pricing, setPricing] = useState<any>(null);

  // Artwork & text overlay state
  const [artworkFile, setArtworkFile] = useState<any>(null);
  const [logoImgUrl, setLogoImgUrl] = useState<string | null>(null);
  const [logoPos, setLogoPos] = useState({ x: 50, y: 46 });
  const [logoScale, setLogoScale] = useState(1);
  const [logoRotate, setLogoRotate] = useState(0);

  const [customText, setCustomText] = useState('');
  const [textFont, setTextFont] = useState('Inter');
  const [textColor, setTextColor] = useState('#111827');
  const [textSize, setTextSize] = useState(18);
  const [textPos, setTextPos] = useState({ x: 50, y: 66 });

  const [requiresReview, setRequiresReview] = useState(true);
  const [savedDesign, setSavedDesign] = useState<any>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [dragging, setDragging] = useState<'logo' | 'text' | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<{ items: any[] }>('/api/products?page_size=50'),
      apiRequest<any[]>('/api/printing-methods'),
    ]).then(([prodRes, methods]) => {
      setProducts(prodRes.items);
      setPrintingMethods(methods);
      const target = prodRes.items.find((p) => String(p.id) === String(productId)) || prodRes.items[0];
      if (target) selectProduct(target);
    });
  }, [productId]);

  const selectProduct = (p: any) => {
    setProduct(p);
    if (p.available_colors?.[0]) setSelectedColor(p.available_colors[0]);
    if (p.allowed_printing_methods?.[0]) setPrintingMethod(p.allowed_printing_methods[0]);
    setQuantity(p.min_order_qty || 25);
    setSavedDesign(null);
  };

  useEffect(() => {
    if (!product || quantity < product.min_order_qty) return;
    const params = new URLSearchParams({
      quantity: String(quantity),
      printing_method: printingMethod,
      print_sides: printLocation === 'front' ? '1' : '2',
    });
    apiRequest(`/api/products/${product.id}/pricing?${params.toString()}`)
      .then(setPricing)
      .catch(() => {});
  }, [product, quantity, printingMethod, printLocation]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const uploaded = await apiRequest('/api/artwork/upload', { method: 'POST', body: fd });
      setArtworkFile(uploaded);
      if (uploaded.mime_type.startsWith('image/')) {
        setLogoImgUrl(uploaded.file_url);
      } else {
        setLogoImgUrl(null);
      }
      setStatusMsg(`Uploaded ${uploaded.original_filename} — ${uploaded.print_readiness_notes}`);
    } catch (err: any) {
      setStatusMsg(err.message);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const xPct = Math.max(10, Math.min(90, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(10, Math.min(90, ((e.clientY - rect.top) / rect.height) * 100));
    if (dragging === 'logo') setLogoPos({ x: xPct, y: yPct });
    if (dragging === 'text') setTextPos({ x: xPct, y: yPct });
  };

  const resetDesign = () => {
    setLogoPos({ x: 50, y: 46 });
    setLogoScale(1);
    setLogoRotate(0);
    setCustomText('');
    setTextPos({ x: 50, y: 66 });
    setZoom(1);
    setBgColor('#F7F7F8');
  };

  const renderPreviewPng = async (): Promise<string | null> => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 600, 600);

    // Draw product base visual
    const loadImg = (src: string) =>
      new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });

    if (product?.primary_image) {
      const baseImg = await loadImg(product.primary_image);
      if (baseImg) ctx.drawImage(baseImg, 0, 0, 600, 600);
    }

    // Subtle color tint badge
    ctx.fillStyle = selectedColor.hex;
    ctx.beginPath();
    ctx.arc(540, 60, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#D4D4D8';
    ctx.stroke();

    if (logoImgUrl) {
      const logoImg = await loadImg(logoImgUrl);
      if (logoImg) {
        ctx.save();
        ctx.translate((logoPos.x / 100) * 600, (logoPos.y / 100) * 600);
        ctx.rotate((logoRotate * Math.PI) / 180);
        const w = 150 * logoScale;
        const h = (logoImg.height / Math.max(1, logoImg.width)) * w;
        ctx.drawImage(logoImg, -w / 2, -h / 2, w, h);
        ctx.restore();
      }
    }

    if (customText.trim()) {
      ctx.save();
      ctx.fillStyle = textColor;
      ctx.font = `700 ${textSize}px ${textFont}, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(customText, (textPos.x / 100) * 600, (textPos.y / 100) * 600);
      ctx.restore();
    }

    return canvas.toDataURL('image/png');
  };

  const handleSaveDesign = async (): Promise<any> => {
    if (!product) return null;
    const preview = await renderPreviewPng();
    const res = await apiRequest('/api/designs', {
      method: 'POST',
      body: JSON.stringify({
        product_id: product.id,
        name: `${product.name} (${printLocation})`,
        selected_color: selectedColor.name,
        selected_color_hex: selectedColor.hex,
        printing_method: printingMethod,
        print_location: printLocation,
        artwork_file_id: artworkFile?.id || null,
        preview_data_url: preview,
        requires_production_review: requiresReview,
        canvas_state: {
          logoPos,
          logoScale,
          logoRotate,
          customText,
          textFont,
          textColor,
          textSize,
          textPos,
          bgColor,
        },
      }),
    });
    setSavedDesign(res);
    setStatusMsg('Design saved! Original artwork and visual preview are stored separately.');
    return res;
  };

  const handleAddCustomizedToCart = async () => {
    if (!product) return;
    try {
      const design = savedDesign || (await handleSaveDesign());
      await addToCart({
        product_id: product.id,
        quantity,
        selected_color: selectedColor.name,
        selected_size: product.available_sizes?.[0] || 'Standard',
        printing_method: printingMethod,
        print_sides: printLocation === 'front' ? 1 : 2,
        design_id: design?.id || null,
        artwork_file_id: artworkFile?.id || null,
        customization_notes: `Location: ${printLocation}; Production review: ${requiresReview ? 'Yes' : 'No'}${customText ? `; Text: ${customText}` : ''}`,
      });
      navigate('/shop/cart');
    } catch (err: any) {
      setStatusMsg(err.message);
    }
  };

  if (!product) {
    return <div className="max-w-7xl mx-auto px-4 py-16 text-center text-neutral-500">Loading Custom Product Designer...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">
            EVA Custom Product Designer
          </h1>
          <p className="text-sm text-neutral-500">
            Position your logo, add text, select printing method, and save your design for pre-press review.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetDesign}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-200 text-xs font-medium hover:bg-neutral-100 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
          <button
            type="button"
            onClick={handleSaveDesign}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral-950 text-xs font-semibold hover:bg-neutral-100 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Save Design
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
        {/* Left Controls */}
        <div className="lg:col-span-4 space-y-5">
          {/* Product Selector */}
          <div className="border border-neutral-200 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500">
              1. Select Product
            </label>
            <select
              value={product.id}
              onChange={(e) => {
                const found = products.find((p) => String(p.id) === e.target.value);
                if (found) selectProduct(found);
              }}
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-xl bg-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (MOQ: {p.min_order_qty})
                </option>
              ))}
            </select>

            <div>
              <span className="block text-xs text-neutral-500 mb-1.5">Product Colour: {selectedColor.name}</span>
              <div className="flex flex-wrap gap-2">
                {(product.available_colors || []).map((c: any) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setSelectedColor(c)}
                    className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                      selectedColor.name === c.name ? 'border-neutral-950 scale-110' : 'border-neutral-300'
                    }`}
                    style={{ backgroundColor: c.hex }}
                    title={c.name}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="block text-xs text-neutral-500 mb-1">Printing Method</span>
                <select
                  value={printingMethod}
                  onChange={(e) => setPrintingMethod(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs border border-neutral-200 rounded-lg bg-white"
                >
                  {printingMethods
                    .filter((m) => (product.allowed_printing_methods || []).includes(m.code))
                    .map((m) => (
                      <option key={m.code} value={m.code}>
                        {m.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <span className="block text-xs text-neutral-500 mb-1">Print Location</span>
                <select
                  value={printLocation}
                  onChange={(e) => setPrintLocation(e.target.value as any)}
                  className="w-full px-2.5 py-2 text-xs border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="front">Front View</option>
                  <option value="back">Back View</option>
                  <option value="side">Side / Wrap</option>
                </select>
              </div>
            </div>
          </div>

          {/* Artwork Upload & Transform */}
          <div className="border border-neutral-200 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500">
              2. Upload Logo / Artwork
            </label>
            <label className="flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-neutral-300 rounded-xl text-xs font-semibold text-neutral-700 hover:border-neutral-950 cursor-pointer">
              <FileUp className="w-4 h-4" />
              {artworkFile ? artworkFile.original_filename : 'Upload PNG, JPG, SVG or PDF'}
              <input type="file" accept=".png,.jpg,.jpeg,.svg,.pdf" onChange={handleFileUpload} className="hidden" />
            </label>
            {artworkFile && (
              <div className="text-[11px] p-2.5 rounded-lg bg-neutral-50 border border-neutral-200 text-neutral-600">
                <strong className="text-neutral-900">Status: {artworkFile.print_readiness_status}</strong> — {artworkFile.print_readiness_notes}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="text-xs text-neutral-500 flex justify-between">
                  <span>Resize</span> <span>{Math.round(logoScale * 100)}%</span>
                </label>
                <input
                  type="range"
                  min={0.3}
                  max={2.2}
                  step={0.05}
                  value={logoScale}
                  onChange={(e) => setLogoScale(Number(e.target.value))}
                  className="w-full accent-neutral-950"
                />
              </div>
              <div>
                <label className="text-xs text-neutral-500 flex justify-between">
                  <span>Rotate</span> <span>{logoRotate}°</span>
                </label>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={5}
                  value={logoRotate}
                  onChange={(e) => setLogoRotate(Number(e.target.value))}
                  className="w-full accent-neutral-950"
                />
              </div>
            </div>
          </div>

          {/* Text Tool */}
          <div className="border border-neutral-200 rounded-2xl p-4 space-y-3">
            <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-neutral-500">
              <Type className="w-3.5 h-3.5" /> 3. Add Custom Text
            </label>
            <input
              type="text"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="Company name, slogan, event date..."
              className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-xl"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={textFont}
                onChange={(e) => setTextFont(e.target.value)}
                className="px-2 py-1.5 text-xs border border-neutral-200 rounded-lg bg-white"
              >
                <option value="Inter">Inter Sans</option>
                <option value="Playfair Display">Playfair Serif</option>
                <option value="Cairo">Cairo (AR/EN)</option>
                <option value="monospace">Monospace</option>
              </select>
              <input
                type="number"
                min={10}
                max={48}
                value={textSize}
                onChange={(e) => setTextSize(Number(e.target.value))}
                className="px-2 py-1.5 text-xs border border-neutral-200 rounded-lg"
                title="Font Size"
              />
              <input
                type="color"
                value={textColor}
                onChange={(e) => setTextColor(e.target.value)}
                className="w-full h-8 rounded-lg border border-neutral-200 cursor-pointer"
                title="Text Color"
              />
            </div>
          </div>
        </div>

        {/* Center Interactive Stage */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span>Drag your logo or text directly inside the print area.</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, z - 0.15))}
                className="p-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-100 cursor-pointer"
                aria-label="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="w-10 text-center font-medium">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.6, z + 0.15))}
                className="p-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-100 cursor-pointer"
                aria-label="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div
            ref={stageRef}
            onPointerMove={handlePointerMove}
            onPointerUp={() => setDragging(null)}
            onPointerLeave={() => setDragging(null)}
            className="relative aspect-square rounded-3xl border border-neutral-200 overflow-hidden select-none touch-none"
            style={{ backgroundColor: bgColor }}
          >
            <div
              className="w-full h-full relative transition-transform duration-150"
              style={{ transform: `scale(${zoom})` }}
            >
              <img
                src={product.primary_image}
                alt={product.name}
                draggable={false}
                className="w-full h-full object-contain pointer-events-none"
              />

              {/* Active Color & View Badge */}
              <div className="absolute top-4 start-4 px-3 py-1 rounded-full bg-white/90 border border-neutral-200 text-[11px] font-medium flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full border border-neutral-300" style={{ backgroundColor: selectedColor.hex }} />
                {selectedColor.name} · {printLocation.toUpperCase()}
              </div>

              {/* Draggable Logo */}
              {logoImgUrl && (
                <div
                  onPointerDown={() => setDragging('logo')}
                  className="absolute cursor-move border border-dashed border-neutral-900/50 hover:border-neutral-950 p-1"
                  style={{
                    left: `${logoPos.x}%`,
                    top: `${logoPos.y}%`,
                    transform: `translate(-50%, -50%) rotate(${logoRotate}deg) scale(${logoScale})`,
                  }}
                >
                  <img
                    src={logoImgUrl}
                    alt="Uploaded Artwork"
                    draggable={false}
                    className="w-28 max-h-28 object-contain pointer-events-none"
                  />
                </div>
              )}

              {/* PDF placeholder badge if PDF uploaded */}
              {artworkFile && !logoImgUrl && (
                <div
                  onPointerDown={() => setDragging('logo')}
                  className="absolute cursor-move px-3 py-2 rounded-lg bg-neutral-950/85 text-white text-xs font-medium"
                  style={{ left: `${logoPos.x}%`, top: `${logoPos.y}%`, transform: 'translate(-50%, -50%)' }}
                >
                  PDF: {artworkFile.original_filename}
                </div>
              )}

              {/* Draggable Custom Text */}
              {customText.trim() && (
                <div
                  onPointerDown={() => setDragging('text')}
                  className="absolute cursor-move px-2 py-0.5 border border-dashed border-transparent hover:border-neutral-500 whitespace-nowrap font-bold"
                  style={{
                    left: `${textPos.x}%`,
                    top: `${textPos.y}%`,
                    transform: 'translate(-50%, -50%)',
                    fontFamily: textFont,
                    color: textColor,
                    fontSize: `${textSize}px`,
                  }}
                >
                  {customText}
                </div>
              )}
            </div>
          </div>

          {/* Canvas Background Swatches */}
          <div className="flex items-center justify-between text-xs">
            <span className="text-neutral-500">Preview Backdrop:</span>
            <div className="flex gap-2">
              {['#F7F7F8', '#FFFFFF', '#E5E7EB', '#18181B'].map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => setBgColor(bg)}
                  className={`w-6 h-6 rounded-full border cursor-pointer ${
                    bgColor === bg ? 'border-neutral-950 ring-2 ring-neutral-300' : 'border-neutral-300'
                  }`}
                  style={{ backgroundColor: bg }}
                />
              ))}
            </div>
          </div>

          {/* Important Print-Readiness Disclaimer */}
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex gap-3">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <div>
              <strong>Pre-Press Proofing Notice:</strong> This interactive preview is for layout positioning only and is not a final production print file. Your original uploaded artwork is stored separately and verified by EVA Signage's pre-press specialists before manufacturing.
            </div>
          </div>
        </div>

        {/* Right Summary & Add to Cart */}
        <div className="lg:col-span-3 space-y-4">
          <div className="border border-neutral-200 rounded-2xl p-5 space-y-4 sticky top-24">
            <h2 className="font-semibold text-neutral-950">Order Configuration</h2>
            <div>
              <label className="block text-xs text-neutral-500 mb-1">
                Quantity (Min: {product.min_order_qty})
              </label>
              <input
                type="number"
                min={product.min_order_qty}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 text-sm font-semibold border border-neutral-300 rounded-xl"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-neutral-700 cursor-pointer">
              <input
                type="checkbox"
                checked={requiresReview}
                onChange={(e) => setRequiresReview(e.target.checked)}
                className="mt-0.5 accent-neutral-950"
              />
              <span>Require digital artwork proof approval before production starts (Recommended).</span>
            </label>

            {pricing && (
              <div className="bg-neutral-50 rounded-xl p-3.5 space-y-1.5 text-xs border border-neutral-200">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Base ({quantity} units)</span>
                  <span>{formatAED(pricing.product_subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Printing & Prep</span>
                  <span>{formatAED(pricing.printing_total + pricing.artwork_prep_fee)}</span>
                </div>
                <div className="flex justify-between font-bold text-sm text-neutral-950 pt-2 border-t border-neutral-200">
                  <span>Total (excl. VAT)</span>
                  <span>{formatAED(pricing.line_total)}</span>
                </div>
              </div>
            )}

            {statusMsg && (
              <div className="p-2.5 rounded-xl bg-neutral-100 text-xs text-neutral-800 flex items-start gap-1.5">
                <Check className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-600" />
                <span>{statusMsg}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleAddCustomizedToCart}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-neutral-950 text-white text-sm font-semibold hover:bg-neutral-800 transition cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" /> Add Customized Product to Cart
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
