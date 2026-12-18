export const EVA_BUSINESS = {
  name: 'EVA Signage',
  legalName: 'EVA Advertising & Printing',
  website: 'https://evasignage.ae/',
  shopUrl: 'https://evasignage.ae/shop/',
  email: 'info@evasignage.ae',
  whatsappDisplay: '+971 50 845 6400',
  whatsappDigits: '971508456400',
  branches: [
    {
      id: 'rak-flagship',
      name: 'Ras Al Khaimah – Flagship Hub (EVA Advertising)',
      nameAr: 'رأس الخيمة - الفرع الرئيسي (إيفا للدعاية والإعلان)',
      address: 'Opposite Immigration, Al Nakheel, Ras Al Khaimah, UAE',
      addressAr: 'مقابل الجوازات، النخيل، رأس الخيمة، الإمارات',
      landline: '+971 7 223 9044',
    },
    {
      id: 'rak-stamps',
      name: 'Ras Al Khaimah – EVA Stamps & Printing',
      nameAr: 'رأس الخيمة - إيفا للأختام والطباعة',
      address: 'Al Nakheel, Ras Al Khaimah, UAE',
      addressAr: 'النخيل، رأس الخيمة، الإمارات',
      landline: '+971 7 244 6657',
    },
    {
      id: 'dubai-karama',
      name: 'Dubai Branch – EVA Advertising',
      nameAr: 'فرع دبي - إيفا للدعاية والإعلان',
      address: '39th Street, Al Karama, Dubai, UAE',
      addressAr: 'شارع 39، الكرامة، دبي، الإمارات',
      landline: '+971 50 845 6400',
    },
  ],
};

export const UAE_EMIRATES = [
  'Abu Dhabi',
  'Dubai',
  'Sharjah',
  'Ajman',
  'Umm Al Quwain',
  'Ras Al Khaimah',
  'Fujairah',
] as const;

export function formatAED(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return 'AED 0.00';
  return `AED ${Number(amount).toLocaleString('en-AE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildWhatsAppUrl(params: {
  productName?: string;
  quantity?: number;
  printingMethod?: string;
  artworkStatus?: string;
  orderNumber?: string;
  customMessage?: string;
}): string {
  let msg = params.customMessage;
  if (!msg) {
    const lines = ['Hello EVA Signage,', ''];
    if (params.orderNumber) {
      lines.push(`I need support regarding order: ${params.orderNumber}`);
    } else if (params.productName) {
      lines.push('I am interested in the following product:', '');
      lines.push(`Product: ${params.productName}`);
      if (params.quantity) lines.push(`Quantity: ${params.quantity}`);
      if (params.printingMethod) lines.push(`Printing: ${params.printingMethod}`);
      if (params.artworkStatus) lines.push(`Artwork: ${params.artworkStatus}`);
      lines.push('', 'Please provide your quotation.');
    } else {
      lines.push('I would like to enquire about custom printing and corporate merchandise.');
    }
    msg = lines.join('\n');
  }
  return `https://wa.me/${EVA_BUSINESS.whatsappDigits}?text=${encodeURIComponent(msg)}`;
}
