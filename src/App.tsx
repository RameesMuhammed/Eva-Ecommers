import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LanguageProvider } from './contexts/LanguageContext';
import { AuthProvider } from './contexts/AuthContext';
import { CartProvider } from './contexts/CartContext';
import { Layout } from './components/layout/Layout';
import { HomePage } from './pages/shop/HomePage';
import { ProductsPage } from './pages/products/ProductsPage';
import { CategoriesPage } from './pages/categories/CategoriesPage';
import { ProductDetailPage } from './pages/products/ProductDetailPage';
import { CustomDesignerPage } from './pages/shop/CustomDesignerPage';
import { UploadArtworkPage } from './pages/shop/UploadArtworkPage';
import { RequestQuotePage } from './pages/shop/RequestQuotePage';
import { CartPage } from './pages/checkout/CartPage';
import { CheckoutPage } from './pages/checkout/CheckoutPage';
import { PaymentSandboxPage } from './pages/checkout/PaymentSandboxPage';
import { OrderConfirmationPage, PaymentResultPage } from './pages/checkout/OrderConfirmationPage';
import { TrackOrderPage } from './pages/checkout/TrackOrderPage';
import { LoginPage } from './pages/account/AuthPages';
import { AccountPage } from './pages/account/AccountPage';
import { AboutPage, ContactPage, PolicyPage } from './pages/shop/InfoPages';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';

export function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <CartProvider>
          <BrowserRouter>
            <Layout>
              <Routes>
                <Route path="/" element={<Navigate to="/shop" replace />} />
                <Route path="/shop" element={<HomePage />} />
                <Route path="/shop/products" element={<ProductsPage />} />
                <Route path="/shop/categories" element={<CategoriesPage />} />
                <Route path="/shop/category/:slug" element={<ProductsPage />} />
                <Route path="/shop/product/:slug" element={<ProductDetailPage />} />
                <Route path="/shop/customize/:productId" element={<CustomDesignerPage />} />
                <Route path="/shop/upload-artwork" element={<UploadArtworkPage />} />
                <Route path="/shop/request-quote" element={<RequestQuotePage />} />
                <Route path="/shop/cart" element={<CartPage />} />
                <Route path="/shop/checkout" element={<CheckoutPage />} />
                <Route path="/shop/payment-sandbox" element={<PaymentSandboxPage />} />
                <Route path="/shop/payment-result" element={<PaymentResultPage />} />
                <Route path="/shop/order-confirmation/:orderNumber" element={<OrderConfirmationPage />} />
                <Route path="/shop/track-order" element={<TrackOrderPage />} />
                <Route path="/shop/login" element={<LoginPage />} />
                <Route path="/shop/account" element={<AccountPage initialTab="orders" />} />
                <Route path="/shop/account/orders" element={<AccountPage initialTab="orders" />} />
                <Route path="/shop/account/addresses" element={<AccountPage initialTab="addresses" />} />
                <Route path="/shop/account/wishlist" element={<AccountPage initialTab="wishlist" />} />

                <Route path="/shop/about" element={<AboutPage />} />
                <Route path="/shop/contact" element={<ContactPage />} />
                <Route
                  path="/shop/shipping-policy"
                  element={
                    <PolicyPage
                      title="Shipping & Delivery Policy (UAE)"
                      sections={[
                        { heading: 'Coverage', body: 'EVA Signage delivers across all 7 UAE Emirates: Abu Dhabi, Dubai, Sharjah, Ajman, Umm Al Quwain, Ras Al Khaimah, and Fujairah.' },
                        { heading: 'Production + Transit Time', body: 'Delivery timelines begin after payment confirmation and customer artwork approval. Standard courier delivery takes 2–4 business days after production completion.' },
                        { heading: 'Branch Pickup', body: 'Free branch pickup is available at EVA Advertising Ras Al Khaimah (Al Nakheel) and EVA Advertising Dubai (Al Karama).' },
                      ]}
                    />
                  }
                />
                <Route
                  path="/shop/return-policy"
                  element={
                    <PolicyPage
                      title="Return & Refund Policy"
                      sections={[
                        { heading: 'Custom Branded Products', body: 'Because customized printed items are manufactured specifically with your logo and artwork, orders cannot be returned once production begins unless there is a manufacturing or print defect.' },
                        { heading: 'Quality Guarantee', body: 'If your delivered items contain a printing error or transit damage, contact info@evasignage.ae or +971 50 845 6400 within 48 hours of delivery for a reprint or refund review.' },
                      ]}
                    />
                  }
                />
                <Route
                  path="/shop/privacy-policy"
                  element={
                    <PolicyPage
                      title="Privacy Policy"
                      sections={[
                        { heading: 'Data Protection', body: 'EVA Signage collects only the contact, shipping, and artwork data needed to process your printing orders and UAE tax invoices.' },
                        { heading: 'Payment Security', body: 'Online card payments are processed through certified UAE payment gateways (Stripe, Telr, PayTabs). EVA Signage never stores credit or debit card details.' },
                      ]}
                    />
                  }
                />
                <Route
                  path="/shop/terms"
                  element={
                    <PolicyPage
                      title="Terms & Conditions"
                      sections={[
                        { heading: 'Artwork Approval', body: 'Screen previews are visual layout guides only. Production commences only after EVA pre-press review and customer approval.' },
                        { heading: 'UAE VAT & Currency', body: 'All prices are quoted in UAE Dirhams (AED). Standard 5% UAE VAT applies where required by law.' },
                      ]}
                    />
                  }
                />
                <Route
                  path="/shop/faq"
                  element={
                    <PolicyPage
                      title="Frequently Asked Questions"
                      sections={[
                        { heading: 'What artwork file formats do you accept?', body: 'We accept PNG, JPG, SVG, and PDF files up to 25MB. Vector SVG or print-ready PDF is recommended for sharp branding.' },
                        { heading: 'Can I request a bulk corporate quotation?', body: 'Yes — use our Request Quote page or convert your configured cart into a formal quotation at checkout.' },
                        { heading: 'How do I track my printing order?', body: 'Use the Track My Order page with your EVA order number to see live artwork approval, printing, QC, and dispatch updates.' },
                      ]}
                    />
                  }
                />

                {/* Admin Routes */}
                <Route path="/admin" element={<AdminDashboardPage defaultTab="dashboard" />} />
                <Route path="/admin/dashboard" element={<AdminDashboardPage defaultTab="dashboard" />} />
                <Route path="/admin/products" element={<AdminDashboardPage defaultTab="products" />} />
                <Route path="/admin/orders" element={<AdminDashboardPage defaultTab="orders" />} />
                <Route path="/admin/quotations" element={<AdminDashboardPage defaultTab="quotations" />} />
                <Route path="/admin/production" element={<AdminDashboardPage defaultTab="production" />} />
                <Route path="/admin/artwork" element={<AdminDashboardPage defaultTab="artwork" />} />
                <Route path="/admin/customers" element={<AdminDashboardPage defaultTab="customers" />} />
                <Route path="/admin/coupons" element={<AdminDashboardPage defaultTab="coupons" />} />
                <Route path="/admin/audit-logs" element={<AdminDashboardPage defaultTab="emails" />} />
              </Routes>
            </Layout>
          </BrowserRouter>
        </CartProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
