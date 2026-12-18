import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, FileUp, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../../services/api';

export const UploadArtworkPage: React.FC = () => {
  const [uploaded, setUploaded] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiRequest('/api/artwork/upload', { method: 'POST', body: fd });
      setUploaded(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-neutral-950">Upload Print Artwork</h1>
        <p className="text-sm text-neutral-600 mt-2">
          Upload your company logo or print-ready artwork for automatic pre-press resolution validation. Accepted formats: PNG, JPG, SVG, PDF (up to 25MB).
        </p>
      </div>

      <label className="block border-2 border-dashed border-neutral-300 rounded-3xl p-12 text-center hover:border-neutral-950 transition cursor-pointer bg-neutral-50">
        <FileUp className="w-10 h-10 mx-auto text-neutral-500 mb-3" />
        <div className="font-semibold text-neutral-900">
          {loading ? 'Uploading & inspecting file...' : 'Click to choose your artwork file'}
        </div>
        <div className="text-xs text-neutral-500 mt-1">Vector SVG or PDF recommended for sharp commercial printing</div>
        <input type="file" accept=".png,.jpg,.jpeg,.svg,.pdf" onChange={handleUpload} className="hidden" />
      </label>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-800">{error}</div>
      )}

      {uploaded && (
        <div className="p-6 rounded-2xl border border-neutral-200 bg-white space-y-3">
          <div className="flex items-center gap-2 font-semibold text-neutral-950">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" /> Artwork Uploaded Successfully (ID #{uploaded.id})
          </div>
          <dl className="grid sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-neutral-100">
            <div><dt className="text-neutral-500">Filename</dt><dd className="font-medium">{uploaded.original_filename}</dd></div>
            <div><dt className="text-neutral-500">MIME Type</dt><dd className="font-medium">{uploaded.mime_type}</dd></div>
            <div><dt className="text-neutral-500">File Size</dt><dd className="font-medium">{(uploaded.file_size_bytes / 1024).toFixed(1)} KB</dd></div>
            <div><dt className="text-neutral-500">Pre-Press Status</dt><dd className="font-semibold uppercase">{uploaded.print_readiness_status}</dd></div>
          </dl>
          <p className="text-xs text-neutral-600 bg-neutral-50 p-3 rounded-xl">{uploaded.print_readiness_notes}</p>
          <div className="flex gap-3 pt-2">
            <Link to="/shop/request-quote" className="px-4 py-2.5 rounded-xl bg-neutral-950 text-white text-xs font-semibold">
              Attach to Bulk Quotation
            </Link>
            <Link to="/shop/customize/1" className="px-4 py-2.5 rounded-xl border border-neutral-300 text-xs font-semibold">
              Open Product Designer
            </Link>
          </div>
        </div>
      )}

      <div className="p-5 rounded-2xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-600 flex gap-3">
        <ShieldCheck className="w-5 h-5 text-neutral-900 shrink-0" />
        <div>
          Original artwork files are stored securely and separately from screen previews. No custom order enters manufacturing without pre-press check and customer artwork approval.
        </div>
      </div>
    </div>
  );
};
