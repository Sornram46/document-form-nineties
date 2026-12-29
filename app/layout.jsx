import '@fontsource-variable/noto-sans-thai';
import './globals.css';

export const metadata = {
  icons: { icon: { url: '/favicon.jpg', type: 'image/jpeg' } },
  title: 'แบบฟอร์มพนักงานใหม่ | Nineties',
  description: 'แบบฟอร์มบันทึกข้อมูลพนักงานใหม่ของ Nineties',
};

export const viewport = { themeColor: '#faf7f6' };

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
