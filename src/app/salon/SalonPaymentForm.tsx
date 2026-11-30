"use client";

import { useActionState, useCallback, useState } from "react";
import { recordSalonPayment, type PaymentState } from "./actions";
import {
  formatJmdWhole, parseWholeJmd, paymentConfirmLabel, priceNoteMissing, SALON_METHODS, SALON_METHOD_LABELS, type SalonMethod,
} from "@/lib/salon";

type Service = { id: string; name: string; kind: string; price: number };
type Stylist = { id: string; name: string };

const CHOICE = "studio-btn w-full !min-h-[56px] justify-between text-left";

/** service → stylist → full payment received → method → save. */
export default function SalonPaymentForm({ services, stylists }: { services: Service[]; stylists: Stylist[] }) {
  // One request number per payment on this screen, made when the service is
  // chosen. A repeated or queued tap sends the same number, so the payment is
  // saved once; a new number is made only after a payment is saved.
  const [requestId, setRequestId] = useState("");
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [stylistId, setStylistId] = useState<string | null>(null);
  const [amountText, setAmountText] = useState("");
  const [note, setNote] = useState("");
  const [fullPayment, setFullPayment] = useState(false);
  const [method, setMethod] = useState<SalonMethod | null>(null);

  const service = services.find((s) => s.id === serviceId) ?? null;
  const stylist = stylists.find((s) => s.id === stylistId) ?? null;
  const amount = parseWholeJmd(amountText);
  const needsNote = !!service && amount !== null && amount !== service.price;
  const ready = !!service && !!stylist && amount !== null && fullPayment && !!method
    && !(service && priceNoteMissing(amount, service.price, note));

  // A saved payment sends the screen back to the start.
  const submit = useCallback(async (prev: PaymentState, data: FormData): Promise<PaymentState> => {
    const result = await recordSalonPayment(prev, data);
    if (result && "ok" in result) {
      setServiceId(null); setStylistId(null); setAmountText(""); setNote(""); setFullPayment(false); setMethod(null);
      setRequestId("");
    }
    return result;
  }, []);
  const [state, formAction, pending] = useActionState<PaymentState, FormData>(submit, null);

  function chooseService(s: Service) {
    if (!requestId) setRequestId(crypto.randomUUID());
    setServiceId(s.id);
    setAmountText(String(s.price));
    setNote("");
  }

  if (!services.length || !stylists.length) {
    return (
      <div className="studio-empty">
        <p className="studio-empty-title">{!services.length ? "No services yet" : "No stylists yet"}</p>
        <p className="text-[15px] text-muted">Ask the owner to add {!services.length ? "services to the price list" : "stylists to the salon"}.</p>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-6">
      {state && "error" in state && <p role="alert" className="studio-error">{state.error}</p>}
      {state && "ok" in state && <p role="status" className="studio-success">{state.ok}</p>}

      <fieldset className="space-y-2">
        <legend className="studio-label mb-2">1. Service</legend>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {services.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => chooseService(s)} aria-pressed={serviceId === s.id}
                className={`${CHOICE} ${serviceId === s.id ? "studio-btn-primary" : ""}`}>
                <span>{s.name}</span><span className="font-poster">{formatJmdWhole(s.price)}</span>
              </button>
            </li>
          ))}
        </ul>
      </fieldset>

      {service && (
        <fieldset className="space-y-2">
          <legend className="studio-label mb-2">2. Stylist</legend>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {stylists.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => setStylistId(s.id)} aria-pressed={stylistId === s.id}
                  className={`${CHOICE} ${stylistId === s.id ? "studio-btn-primary" : ""}`}>
                  {s.name}
                </button>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      {service && stylist && (
        <fieldset className="space-y-3">
          <legend className="studio-label mb-2">3. Full payment received</legend>
          <div>
            <label htmlFor="salon-amount" className="studio-field-label">Amount paid (J$, whole dollars)</label>
            <input id="salon-amount" inputMode="numeric" value={amountText} onChange={(e) => setAmountText(e.target.value)}
              className="studio-field" aria-describedby="salon-amount-help" />
            <p id="salon-amount-help" className="text-[13px] text-muted mt-1">Price list: {formatJmdWhole(service.price)}. Change it only if the customer paid a different full price.</p>
          </div>
          {needsNote && (
            <div>
              <label htmlFor="salon-note" className="studio-field-label">Why is the price different? *</label>
              <input id="salon-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500}
                placeholder="e.g. extra-long hair" className="studio-field" />
            </div>
          )}
          <label className="flex min-h-[44px] items-center gap-3 text-[15px]">
            <input type="checkbox" checked={fullPayment} onChange={(e) => setFullPayment(e.target.checked)} className="h-5 w-5" />
            The customer has paid the full amount for this finished service.
          </label>
        </fieldset>
      )}

      {service && stylist && fullPayment && amount !== null && (
        <fieldset className="space-y-2">
          <legend className="studio-label mb-2">4. Paid by</legend>
          <div className="grid grid-cols-2 gap-2">
            {SALON_METHODS.map((m) => (
              <button key={m} type="button" onClick={() => setMethod(m)} aria-pressed={method === m}
                className={`${CHOICE} ${method === m ? "studio-btn-primary" : ""}`}>
                {SALON_METHOD_LABELS[m]}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <input type="hidden" name="request_id" value={requestId} />
      <input type="hidden" name="service_id" value={serviceId ?? ""} />
      <input type="hidden" name="stylist_id" value={stylistId ?? ""} />
      <input type="hidden" name="amount" value={amountText} />
      <input type="hidden" name="price_note" value={needsNote ? note : ""} />
      <input type="hidden" name="full_payment" value={fullPayment ? "yes" : ""} />
      <input type="hidden" name="payment_method" value={method ?? ""} />

      {ready && service && stylist && amount !== null && method && (
        <button type="submit" disabled={pending} className="studio-btn studio-btn-primary w-full !min-h-[64px]">
          {pending ? "Saving…" : paymentConfirmLabel(amount, method, service.name, stylist.name)}
        </button>
      )}
    </form>
  );
}
