import * as React from "react";
import { getApplicationOrigin } from "@/lib/deployment";
import EmailButton from "./components/EmailButton";
import EmailHeading from "./components/EmailHeading";
import EmailLayout from "./components/EmailLayout";
import EmailText from "./components/EmailText";

interface TripperProfileSubmittedProps {
  tripperName: string;
  userId: string;
}

export const subject = "Nuevo perfil de Tripper enviado para revisión";

export default function TripperProfileSubmitted({
  tripperName,
  userId,
}: TripperProfileSubmittedProps) {
  const reviewUrl = `${getApplicationOrigin()}/dashboard/admin/tripper-profiles/${encodeURIComponent(userId)}`;

  return (
    <EmailLayout locale="es" preview={`${tripperName} envió su perfil para revisión`}>
      <EmailHeading eyebrow="Panel admin">Nuevo perfil para revisar</EmailHeading>
      <EmailText>
        {`${tripperName} envió su perfil de Tripper para revisión y publicación en Randomtrip.`}
      </EmailText>
      <EmailText variant="note">
        Puedes corregirlo antes de publicarlo. Mientras lo revisas, el Tripper no puede editarlo.
      </EmailText>
      <EmailButton href={reviewUrl}>Revisar perfil</EmailButton>
    </EmailLayout>
  );
}
