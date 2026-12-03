import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicEvent } from "@/lib/public-event";
import { formatEventDate, formatEventTime, isEventImageUrl, isEventTicketUrl } from "@/lib/events";
import { buttonClasses } from "@/lib/sound-system";

// Public status is checked on each request, including link-preview metadata.
// Do not prerender event IDs or persist previously public detail pages.
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const event = await getPublicEvent(id);
  if (!event) notFound();
  const description = event.description?.slice(0, 160)
    || `${formatEventDate(event.event_date, true)} at ${formatEventTime(event.event_date)}, ${event.location}.`;
  const images = event.image_url && isEventImageUrl(event.image_url)
    ? [{ url: event.image_url, alt: event.image_alt || `${event.title} flyer` }] : [];
  return {
    title: event.title,
    description,
    alternates: { canonical: `/events/${event.id}` },
    openGraph: { title: event.title, description, images },
    twitter: { card: images.length ? "summary_large_image" : "summary", title: event.title, description, images },
  };
}

export default async function EventPage({ params }: Props) {
  const { id } = await params;
  const event = await getPublicEvent(id);
  if (!event) notFound();
  const imageUrl = event.image_url && isEventImageUrl(event.image_url) ? event.image_url : null;
  return (
    <article className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-16">
      <Link href="/flames-lounge#events" className={buttonClasses("outline", "black", "mb-8")}>
        Back to Flames Lounge
      </Link>
      <header className="border-y-4 border-yellow py-6 mb-8 sm:mb-12">
        <p className="type-label text-yellow mb-3">Flames Lounge · Event</p>
        <h1 className="type-headline text-paper [overflow-wrap:anywhere]">{event.title}</h1>
      </header>
      <div className={`grid gap-8 lg:gap-12 ${imageUrl ? "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : ""}`}>
        {imageUrl && (
          <div className="min-w-0">
            <div className="relative aspect-[4/5] bg-black border border-line">
              <Image src={imageUrl} alt={event.image_alt || `${event.title} flyer`} fill sizes="(min-width: 1024px) 650px, (min-width: 640px) 90vw, 100vw" className="object-contain" />
            </div>
            <a href={imageUrl} target="_blank" rel="noopener noreferrer" className={buttonClasses("outline", "black", "mt-4")}>
              Open full flyer
            </a>
          </div>
        )}
        <div className="min-w-0 space-y-8">
          <dl className="border-b border-line pb-8 space-y-5">
            <div>
              <dt className="type-label text-yellow mb-2">When</dt>
              <dd className="type-title-sm text-paper">{formatEventDate(event.event_date, true)}</dd>
              <dd className="type-body text-paper mt-2">{formatEventTime(event.event_date)} <span className="type-label text-muted">YAAD TIME</span></dd>
              {event.end_date && <dd className="type-body-sm text-muted mt-2">Until {formatEventDate(event.end_date, true)} · {formatEventTime(event.end_date)} YAAD TIME</dd>}
            </div>
            <div>
              <dt className="type-label text-yellow mb-2">Where</dt>
              <dd className="type-body text-paper [overflow-wrap:anywhere]">{event.location}</dd>
            </div>
          </dl>
          {event.description && <div className="type-body text-paper whitespace-pre-line [overflow-wrap:anywhere] max-w-[60ch]">{event.description}</div>}
          {event.tickets_url && isEventTicketUrl(event.tickets_url) && (
            <a href={event.tickets_url} target="_blank" rel="noopener noreferrer" className={buttonClasses("primary", "black")}>
              Get tickets
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
