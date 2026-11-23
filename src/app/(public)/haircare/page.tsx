import type { Metadata } from "next";
import Image from "next/image";
import styles from "./haircare.module.css";

export const metadata: Metadata = {
  title: "Petttrice Hair Care",
  description:
    "Adult and kids’ braiding, extensions, washing and blow-drying at Petttrice Hair Care, 5 Creek Street, Montego Bay. Call 876-782-2736 to ask about an appointment.",
  alternates: { canonical: "/haircare" },
};

const services = [
  { name: "Adult braiding", description: "Talk through the braided look you have in mind." },
  { name: "Kids’ braiding", description: "Braiding appointments for the little ones, too." },
  { name: "Extensions", description: "Ask about extensions and what to bring for your style." },
  { name: "Wash & blow-dry", description: "Book a wash and blow-dry, or ask about adding it to your visit." },
];

const phone = "tel:+18767822736";
const directions = "https://www.google.com/maps/search/?api=1&query=5+Creek+Street%2C+Montego+Bay%2C+Jamaica";

export default function HaircarePage() {
  return (
    <div className={styles.page}>
      <div className={styles.paper}>
        <section className={styles.hero} aria-labelledby="haircare-title">
          <div className={styles.intro}>
            <h1 id="haircare-title" className={styles.name}>Petttrice <br />Hair Care.</h1>
            <p className={styles.tagline}>Braiding, extensions and everyday care.</p>
            <div className={styles.rule} />
            <h2 className={styles.headline}>Your hair. <br />Your time.</h2>
            <p className={styles.summary}>
              Adult and kids’ braiding, extensions, washing and blow-drying
              in the heart of Montego Bay.
            </p>
            <p className={styles.pricing}><strong>Prices from J$3,000.</strong><br />Call to confirm the price for your style.</p>
            <a className={styles.button} href={phone}>Call for an appointment</a>
            <p className={styles.phone}>876-782-2736</p>
          </div>
          <figure className={styles.portrait}>
            <div className={styles.photo}>
              <Image
                src="/haircare/braids-editorial.webp"
                alt="Illustrative portrait of a woman wearing long braids"
                fill
                priority
                sizes="(max-width: 760px) calc(100vw - 64px), (max-width: 1280px) 46vw, 560px"
              />
            </div>
            <figcaption>Style inspiration. Illustrative image.</figcaption>
          </figure>
        </section>

        <section id="services" className={styles.services} aria-labelledby="services-title">
          <div className={styles.sectionIntro}>
            <h2 id="services-title" className={styles.sectionTitle}>A little care.<br />A fresh start.</h2>
            <p>From a fresh set of braids to a wash and blow-dry. Find the service for your next visit.</p>
          </div>
          <ol className={styles.serviceList}>
            {services.map((service, index) => (
              <li className={styles.service} key={service.name}>
                <span className={styles.number} aria-hidden="true">0{index + 1}</span>
                <div>
                  <h3>{service.name}</h3>
                  <p>{service.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="visit" className={styles.visit} aria-labelledby="visit-title">
          <h2 id="visit-title" className={styles.sectionTitle}>See you on<br />Creek Street.</h2>
          <div className={styles.visitDetails}>
            <address>5 Creek Street<br />Montego Bay, Jamaica</address>
            <p>Call to discuss your style, prices and availability before your visit.</p>
            <a href={directions} className={styles.textLink}>Get directions</a>
          </div>
        </section>
      </div>

      <section className={styles.contact} aria-labelledby="contact-title">
        <div>
          <h2 id="contact-title" className={styles.sectionTitle}>Let’s talk hair.</h2>
          <p>Tell Petttrice what you have in mind.</p>
        </div>
        <a className={styles.button} href={phone}>Call 876-782-2736</a>
      </section>
    </div>
  );
}
