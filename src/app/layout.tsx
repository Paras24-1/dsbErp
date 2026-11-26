import type { Metadata } from 'next';
import './globals.css';
import { CartProvider } from '@/context/CartContext';
import { AuthProvider } from '@/context/AuthContext';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import FloatingWhatsApp from '@/components/FloatingWhatsApp';
import AuthModal from '@/components/AuthModal';

export const metadata: Metadata = {
  title: 'DS Bajaj & Sons | Ludhiana Winterwear Manufacturer & Digital Wholesale Showroom',
  description: 'Official Digital Wholesale Showroom of DS Bajaj & Sons (Est. 2004). Direct Ludhiana manufacturers of Gents, Ladies & Kids Winterwear with backward integrated fabric manufacturing. View authentic 2026/27 catalogs, real photos, confirmed GSM, wholesale rates, and order directly on WhatsApp.',
  keywords: 'DS Bajaj and Sons, Ludhiana garment manufacturer, wholesale winterwear Ludhiana, Foma Heavy 270 GSM, Foma Halka 230 GSM, wholesale fleece, TPU windcheater, ladies cardigans, baby bhalu suit, Ludhiana hosiery wholesale',
  openGraph: {
    title: 'DS Bajaj & Sons — Digital Wholesale Showroom (Ludhiana)',
    description: 'Explore verified 2026/27 winterwear collections, confirmed GSM specs, and genuine wholesale rates with direct WhatsApp booking.',
    images: [
      {
        url: '/brand/dsb_circular_logo.webp',
        width: 800,
        height: 800,
        alt: 'DS Bajaj & Sons Logo',
      },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-amber-400 selection:text-slate-950">
        <AuthProvider>
          <CartProvider>
            <Header />
            <main className="flex-1">{children}</main>
            <Footer />
            <FloatingWhatsApp />
            <AuthModal />
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
