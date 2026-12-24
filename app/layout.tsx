import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { getSettings } from '@/lib/server/catalog';
import { SITE_URL } from '@/lib/site';

const hanken = localFont({
  src: './fonts/HankenGrotesk.woff2',
  variable: '--font-hanken',
  weight: '100 900',
  display: 'swap',
});
const paytone = localFont({
  src: './fonts/PaytoneOne.woff2',
  variable: '--font-paytone',
  weight: '400',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const title = `${s.name} | ${s.tagline}`;
  const description =
    'Thú bông, hoa, túi và nón móc len làm tay. Xoay xem từng mũi móc trong không gian 3D, tự phối 24 màu len rồi đặt shop móc đúng như vậy.';
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: `%s | ${s.name}` },
    description,
    openGraph: { title, description, siteName: s.name, locale: 'vi_VN', type: 'website' },
    twitter: { card: 'summary_large_image' },
  };
}
export const viewport: Viewport = { themeColor: '#231a55', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="vi" className={`${hanken.variable} ${paytone.variable} antialiased`}>
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
