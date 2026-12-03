import Image from "next/image";
import Link from "next/link";
import { formatEventDate, formatEventTime, isEventImageUrl, isEventTicketUrl } from "@/lib/events";
import { buttonClasses } from "@/lib/sound-system";

const TYPE_LABELS: Record<string, string> = {
  open_mic: "Open mic", showcase: "Artist showcase", dj_night: "DJ night",
  listening_session: "Listening session", watch_party: "Watch party", private_hire: "Private hire", other: "Event",
};

type Event = {
  id: string;
  title: string;
  type: string;
  event_date: string;
  location: string;
  description: string | null;
  tickets_url: string | null;
  image_url?: string | null;
  image_alt?: string | null;
};

export default function EventCard({ event }: { event: Event }) {
  const hasImage = event.image_url && isEventImageUrl(event.image_url);
  return (
    <article className="bg-panel border border-line">
      <Link href={`/events/${event.id}`} aria-label={`View ${event.title} details`} className={`focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow focus-visible:outline-offset-4 ${hasImage ? "grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : "block"}`}>
        {hasImage && (
          <div className="relative aspect-[4/5] bg-black border-b border-line md:border-b-0 md:border-r">
            <Image src={event.image_url!} alt={event.image_alt || `${event.title} event artwork`} fill sizes="(min-width: 768px) 420px, (min-width: 640px) 560px, 100vw" className="object-contain" />
          </div>
        )}
        <div className="min-w-0 p-5 sm:p-7 flex flex-col items-start gap-4">
          <span className="bg-red text-paper type-label px-2 py-1">{TYPE_LABELS[event.type] ?? "Event"}</span>
          <h3 className="type-title text-paper [overflow-wrap:anywhere]">{event.title}</h3>
          <div className="type-body-sm text-paper">
            <p>{formatEventDate(event.event_date)} · {formatEventTime(event.event_date)}</p>
            <p className="text-muted">YAAD TIME</p>
            <p className="mt-2 [overflow-wrap:anywhere]">{event.location}</p>
          </div>
          {event.description && <p className="type-body-sm text-paper whitespace-pre-line [overflow-wrap:anywhere] max-w-[60ch]">{event.description}</p>}
          <span className="type-label text-yellow underline underline-offset-4">View event details</span>
        </div>
      </Link>
      {event.tickets_url && isEventTicketUrl(event.tickets_url) && (
        <div className="border-t border-line p-5 sm:px-7">
          <a href={event.tickets_url} target="_blank" rel="noopener noreferrer" className={buttonClasses("outline", "black")}>
            Get tickets
          </a>
        </div>
      )}
    </article>
  );
}
