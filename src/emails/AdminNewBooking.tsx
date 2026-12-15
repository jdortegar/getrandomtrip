import { getApplicationOrigin } from "@/lib/deployment";
import { Link } from "@react-email/components";
import * as React from "react";
import EmailButton from "./components/EmailButton";
import EmailDetailList from "./components/EmailDetailList";
import EmailHeading from "./components/EmailHeading";
import EmailLayout from "./components/EmailLayout";
import EmailText from "./components/EmailText";
import { emailColors } from "./components/tokens";

interface AdminNewBookingProps {
  clientName: string;
  clientEmail: string;
  tripRequestId: string;
  tripType: string;
  nights: number;
  originCity: string;
  originCountry: string;
  level: string;
  departureDate?: string;
  amount: number;
  currency: string;
  /** Booking covered in full by a promo code; nothing was charged. */
  complimentary?: boolean;
  promoCode?: string;
}

export const subject = "Nueva reserva confirmada";

export default function AdminNewBooking({
  clientName,
  clientEmail,
  tripRequestId,
  tripType,
  nights,
  originCity,
  originCountry,
  level,
  departureDate,
  amount,
  currency,
  complimentary = false,
  promoCode,
}: AdminNewBookingProps) {
  const ctaHref = `${getApplicationOrigin()}/es/dashboard/admin/trip-requests/${encodeURIComponent(tripRequestId)}`;

  return (
    <EmailLayout
      locale="es"
      preview={`Nueva reserva de ${clientName} — ${tripType.toUpperCase()}`}
    >
      <EmailHeading eyebrow="Panel admin">Nueva reserva</EmailHeading>
      <EmailText>
        Se acaba de confirmar una nueva reserva. Revisa los detalles a
        continuación.
      </EmailText>
      <EmailDetailList
        items={[
          { label: "Cliente", value: clientName },
          {
            label: "Email",
            value: (
              <Link href={`mailto:${clientEmail}`} style={emailLink}>
                <EmailAddress address={clientEmail} />
              </Link>
            ),
          },
          { label: "Tipo de viaje", value: tripType.toUpperCase() },
          { label: "Nivel", value: level },
          { label: "Noches", value: nights },
          { label: "Origen", value: `${originCity}, ${originCountry}` },
          ...(departureDate
            ? [{ label: "Fecha de salida", value: departureDate }]
            : []),
          ...(complimentary
            ? [
                { label: "Reserva", value: "Complimentary (sin cobro)" },
                ...(promoCode
                  ? [{ label: "Código promo", value: promoCode }]
                  : []),
              ]
            : [
                {
                  label: "Total pagado",
                  value: `${currency.toUpperCase()} ${amount}`,
                },
              ]),
          { label: "ID reserva", value: tripRequestId },
        ]}
      />
      <EmailButton href={ctaHref}>Ver en admin</EmailButton>
    </EmailLayout>
  );
}

/**
 * Keeps each half of an address whole (a hyphen is a line-break point) and
 * lets a narrow screen break only before the "@". The copied text is unchanged.
 */
function EmailAddress({ address }: { address: string }) {
  const at = address.lastIndexOf("@");
  if (at <= 0) return <>{address}</>;
  return (
    <>
      <span style={noWrap}>{address.slice(0, at)}</span>
      <wbr />
      <span style={noWrap}>{address.slice(at)}</span>
    </>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const emailLink: React.CSSProperties = {
  color: emailColors.primary,
  textDecoration: "underline",
};

const noWrap: React.CSSProperties = {
  whiteSpace: "nowrap",
};
