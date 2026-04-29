import Link from 'next/link';
import { Search, MapPin, Sparkles } from 'lucide-react';

export default function Home() {
  return (
    <div>
      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 py-16 md:py-24 grid md:grid-cols-2 gap-10 items-center">
        <div>
          <h1 className="font-display text-4xl md:text-5xl leading-tight text-ink-900">
            Pass on the books.
            <br />
            <span className="text-accent">Keep the space.</span>
          </h1>
          <p className="mt-4 text-lg text-ink-700 max-w-md">
            ShelfShare connects you with neighbors who are giving away — or selling
            for a few bucks — books they don&apos;t need anymore. No shipping. No
            algorithms. Just stories finding new homes.
          </p>
          <div className="mt-6 flex gap-3">
            <Link
              href="/books"
              className="px-5 py-3 bg-accent text-white rounded-md hover:bg-accent-dark"
            >
              Browse nearby
            </Link>
            <Link
              href="/auth/sign-up"
              className="px-5 py-3 border border-ink-300 rounded-md hover:bg-ink-100"
            >
              List your books
            </Link>
          </div>
        </div>
        <div className="hidden md:block">
          <div className="aspect-[4/3] rounded-lg border border-ink-200 bg-ink-100 grid grid-cols-3 gap-2 p-3 shadow-sm">
            {[
              ['#7d3f1c', 'The Overstory'],
              ['#3a4f2a', 'Pachinko'],
              ['#c89c4a', 'Klara'],
              ['#46324a', 'Beloved'],
              ['#1a3a4a', 'Calvino'],
              ['#7a2828', 'The Idiot'],
            ].map(([bg, t], i) => (
              <div
                key={i}
                className="rounded-sm flex items-end p-2 text-white text-xs font-display shadow"
                style={{ background: bg }}
              >
                {t}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-6xl mx-auto px-4 py-12 grid md:grid-cols-3 gap-6">
        <Step
          icon={<Sparkles className="w-5 h-5 text-accent" />}
          title="List in under a minute"
          body="Snap a photo of the cover, set free or a few dollars, choose porch pickup or meetup."
        />
        <Step
          icon={<MapPin className="w-5 h-5 text-accent" />}
          title="Find books near you"
          body="See listings on a map at a coarse pickup point — the exact address is shared once you connect."
        />
        <Step
          icon={<Search className="w-5 h-5 text-accent" />}
          title="Coordinate and grab it"
          body="Message in-app, agree on a time, and the book finds its next reader."
        />
      </section>
    </div>
  );
}

function Step({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="border border-ink-200 rounded-lg p-5 bg-white">
      <div className="flex items-center gap-2 mb-2">
        {icon}
        <h3 className="font-display text-lg">{title}</h3>
      </div>
      <p className="text-sm text-ink-700">{body}</p>
    </div>
  );
}
