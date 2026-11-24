import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Style inspiration — Petttrice Hair Care",
  description: "Braided hairstyle inspiration for men, women and children from Petttrice Hair Care.",
  alternates: { canonical: "/haircare/styles" },
};

export default function HaircareStylesPage() {
  return (
    <figure className="mx-auto w-full max-w-5xl p-3 sm:p-6">
      <h1 className="sr-only">Petttrice Hair Care style inspiration</h1>
      <Image
        src="/haircare/family-style-collage.webp"
        alt="Twelve hairstyle ideas for men, women and children, mostly braids: box braids, cornrows, beaded plaits, braided buns and ponytails, plus twists and natural curls."
        width={1086}
        height={1448}
        priority
        sizes="(max-width: 640px) calc(100vw - 24px), (max-width: 1024px) calc(100vw - 48px), 976px"
        className="h-auto w-full"
      />
      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm text-paper">
        <span>Style inspiration. Illustrative images.</span>
        <Link href="/haircare" className="inline-flex min-h-11 items-center underline underline-offset-4 focus-on-black">Petttrice Hair Care</Link>
      </figcaption>
    </figure>
  );
}
