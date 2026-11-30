import Image from "next/image";
import Link from "next/link";

export type BandBusiness = { slug: string; name: string; accentColor: string };

/**
 * The coloured band that says which business this screen is working for.
 * Uses each business's existing public branding:
 * - Flames Lounge: flame red with the One Flame mark.
 * - Fola Village Bar: the official Fola emblem and wordmark on Fola green.
 * - Petttrice Hair Care: the cream name strip from its public page (text only;
 *   there is no logo file).
 */
export default function BusinessBand({ business, switchHref }: { business: BandBusiness; switchHref?: string }) {
  const isFola = business.slug === "fola-village-bar";
  const isSalon = business.slug === "petttrice-hair-care";
  const textClass = isSalon ? "text-black" : "text-paper";

  return (
    <div
      className={`flex min-h-[56px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:px-6 ${isSalon ? "border-b-[6px] border-yellow" : ""}`}
      style={{ backgroundColor: business.accentColor }}
      data-business={business.slug}
    >
      <div className="flex min-w-0 items-center gap-3">
        {isFola ? (
          <>
            <Image src="/brand/fola-village/fola-emblem-light.svg" alt="" width={40} height={40} className="h-10 w-10 shrink-0" />
            <Image src="/brand/fola-village/fola-wordmark-light.svg" alt="" width={120} height={32} className="hidden h-8 w-auto sm:block" />
          </>
        ) : !isSalon ? (
          <Image src="/brand/flame-light.svg" alt="" width={22} height={38} className="h-[38px] w-auto shrink-0" />
        ) : null}
        <p className={`font-poster text-[24px] font-black uppercase leading-none [overflow-wrap:anywhere] ${textClass}`}>
          <span className="sr-only">Working for </span>{business.name}
        </p>
      </div>
      {switchHref && (
        <Link
          href={switchHref}
          className={`studio-focus inline-flex min-h-[44px] items-center text-[15px] font-semibold underline underline-offset-4 ${textClass}`}
        >
          Switch business
        </Link>
      )}
    </div>
  );
}
