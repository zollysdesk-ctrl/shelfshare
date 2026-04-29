import type { Metadata } from 'next';
import './globals.css';
import { Header } from '@/components/header';

export const metadata: Metadata = {
  title: 'ShelfShare — Pass on the books, keep the space',
  description:
    'Free and cheap books from neighbors. List a book, pick up nearby, no shipping.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-ink-200 py-6 text-center text-sm text-ink-500">
          ShelfShare · pass it on
        </footer>
      </body>
    </html>
  );
}
