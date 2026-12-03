import './globals.css';

export const metadata = {
  title: 'Prosox Studio',
  description: 'Record camera, voice, screen, take screenshots, transcribe audio/video and extract text from images — all in your browser.',
  icons: { icon: '/icon.svg' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
