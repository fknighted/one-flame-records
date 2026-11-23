import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import styles from "./haircare.module.css";

export const metadata: Metadata = {
  title: "Petttrice Hair Care",
  description:
    "Adult and kids’ braiding, extensions, washing and blow-drying at Petttrice Hair Care, 5 Creek Street, Montego Bay. Prices from J$3,000. Call 876-782-2736.",
  alternates: { canonical: "/haircare" },
};

const phone = "tel:+18767822736";
const directions = "https://www.google.com/maps/search/?api=1&query=5+Creek+Street%2C+Montego+Bay%2C+Jamaica";

export default function HaircarePage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.parentBrand}>One Flame Records</Link>
        <nav aria-label="Hair care">
          <Link href="/">Home</Link>
          <Link href="/haircare" aria-current="page">Hair care</Link>
          <a href="#haircare-contact">Contact</a>
        </nav>
      </header>

      <div className={styles.paper}>
        <section className={styles.hero} aria-labelledby="haircare-title">
          <div className={styles.intro}>
            <h1 id="haircare-title" className={styles.name}>Petttrice <br />Hair Care.</h1>
            <p className={styles.tagline}>Care with time for you.</p>
            <div className={styles.rule} />
            <h2 className={styles.headline}><span>Your hair.</span><span>Your time.</span></h2>
            <p className={styles.summary}>Adult and kids’ braiding, extensions, washing and blow-drying.</p>
            <p className={styles.pricing}>Prices from J$3,000.</p>
            <a className={styles.button} href={phone}>Ask about an appointment</a>
          </div>
          <div className={styles.portrait}>
            <Image
              src="/haircare/curls-editorial.webp"
              alt="Illustrative portrait of a woman with natural curls"
              fill
              priority
              sizes="(max-width: 760px) calc(100vw - 80px), (max-width: 1280px) 50vw, 600px"
            />
          </div>
        </section>

        <section id="services" className={styles.services} aria-labelledby="services-title">
          <div className={styles.sectionIntro}>
            <h2 id="services-title" className={styles.sectionTitle}>A little care. <br />A fresh start.</h2>
            <p>Adult and kids’ braiding, extensions, washing and blow-drying. Call to confirm the price for your style.</p>
          </div>
          <div className={styles.details}>
            <div className={styles.detailPhoto}>
              <Image src="/haircare/braids-detail.webp" alt="Illustrative close-up of neatly braided hair" fill sizes="(max-width: 760px) 40vw, 300px" />
            </div>
            <div className={styles.detailPhoto}>
              <Image src="/haircare/washing-detail.webp" alt="Illustrative close-up of curly hair being washed" fill sizes="(max-width: 760px) 40vw, 300px" />
            </div>
          </div>
        </section>
        <p className={styles.imageNote}>Style inspiration. Images are illustrative.</p>
      </div>

      <section id="haircare-contact" className={styles.contact} aria-labelledby="contact-title">
        <div>
          <h2 id="contact-title" className={styles.contactTitle}>Start a conversation.</h2>
          <address>5 Creek Street, Montego Bay <span aria-hidden="true">·</span> <span className={styles.phone}>876-782-2736</span></address>
          <a href={directions} className={styles.directions}>Get directions</a>
        </div>
        <a className={styles.button} href={phone}>Get in touch</a>
      </section>
    </div>
  );
}
