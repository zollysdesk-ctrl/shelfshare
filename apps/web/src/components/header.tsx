import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { BookOpen } from 'lucide-react';
import { SignOutButton } from './sign-out-button';

export async function Header() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <header className="border-b border-ink-200 bg-ink-50/80 backdrop-blur sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-display text-xl">
          <BookOpen className="w-5 h-5 text-accent" />
          ShelfShare
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/books" className="hover:text-accent">Browse</Link>
          {user ? (
            <>
              <Link
                href="/books/new"
                className="px-3 py-1.5 bg-accent text-white rounded-md hover:bg-accent-dark"
              >
                List a book
              </Link>
              <Link href="/messages" className="hover:text-accent">Messages</Link>
              <Link href="/profile" className="hover:text-accent">Profile</Link>
              <SignOutButton />
            </>
          ) : (
            <>
              <Link href="/auth/sign-in" className="hover:text-accent">Sign in</Link>
              <Link
                href="/auth/sign-up"
                className="px-3 py-1.5 bg-accent text-white rounded-md hover:bg-accent-dark"
              >
                Get started
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
