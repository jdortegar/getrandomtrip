"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import LoadingSpinner from "@/components/layout/LoadingSpinner";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { TripRequestDetails } from "@/components/app/admin/TripRequestDetails";
import { TripFulfillmentHeader } from "@/components/app/admin/trip-fulfillment/TripFulfillmentHeader";
import { TripManagePanel } from "@/components/app/admin/trip-fulfillment/TripManagePanel";
import { TripCommissionPanel } from "@/components/app/admin/trip-fulfillment/TripCommissionPanel";
import { TripTravelersPanel } from "@/components/app/admin/trip-fulfillment/TripTravelersPanel";
import { TripItineraryReference } from "@/components/app/admin/trip-fulfillment/TripItineraryReference";
import { useTripDocumentSource } from "@/components/app/admin/trip-fulfillment/useTripDocumentSource";
import { DocumentSourceFeedback } from "@/components/app/admin/trip-fulfillment/DocumentSourceFeedback";
import { TripDocumentsTable } from "@/components/app/admin/trip-fulfillment/TripDocumentsTable";
import { useAttachedDocumentActions } from "@/components/app/admin/trip-fulfillment/useAttachedDocumentActions";
import { DocumentActionButton } from "@/components/app/admin/trip-fulfillment/DocumentActionButton";
import { useAttachedDocuments } from "@/components/app/admin/trip-fulfillment/useAttachedDocuments";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import { DocumentDraftPanel } from "@/components/app/admin/trip-fulfillment/DocumentDraftPanel";
import { AddTripDocumentForm } from "@/components/app/admin/trip-fulfillment/AddTripDocumentForm";
import { TripDangerZone } from "@/components/app/admin/trip-fulfillment/TripDangerZone";
import { ContactTravelerModal } from "@/components/app/admin/trip-fulfillment/ContactTravelerModal";
import { buildAssignableExperiencesQuery } from "@/lib/admin/assignableExperiences";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { summarizeBookingTravelDocuments } from "@/lib/travelers/travelDocumentsSummary";
import type {
  AdminCommissionFreeze,
  AdminTripRequest,
  AssignableExperience,
  TripRequestStatus,
} from "@/lib/admin/types";
import type { MarketingDictionary } from "@/lib/types/dictionary";
import type { TripDocumentDTO } from "@/types/tripDocument";
import type { AdminBookingTravelerWithDocuments } from "@/types/traveler";
import styles from "@/components/app/admin/trip-fulfillment/fulfillment.module.css";

interface Draft {
  experienceId: string;
  status: TripRequestStatus;
}

export interface AdminTripFulfillmentPageClientProps {
  dict: MarketingDictionary["adminTripEditModal"];
  fulfillmentDict: MarketingDictionary["adminTripFulfillment"];
  locale: string;
  paymentStatusLabels: Record<string, string>;
  tripId: string;
}

export function AdminTripFulfillmentPageClient({
  dict,
  fulfillmentDict,
  locale,
  paymentStatusLabels,
  tripId,
}: AdminTripFulfillmentPageClientProps) {
  const router = useRouter();
  const [trip, setTrip] = useState<AdminTripRequest | null>(null);
  const [bookingTravelers, setBookingTravelers] = useState<
    AdminBookingTravelerWithDocuments[]
  >([]);
  const [commissionFreeze, setCommissionFreeze] =
    useState<AdminCommissionFreeze | null>(null);
  const attached = useAttachedDocuments(tripId);
  const { documents, replace: setDocuments } = attached;
  const dictionary = locale === "en" ? en : es;
  const workflow = dictionary.documentWorkflow;
  const [attachmentVersion, setAttachmentVersion] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [assignableExperiences, setAssignableExperiences] = useState<
    AssignableExperience[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [loadFailure, setLoadFailure] = useState<"not_found" | "error" | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [confirmDocumentsOpen, setConfirmDocumentsOpen] = useState(false);
  const savePending = useRef(false);
  const attachmentActions = useAttachedDocumentActions({
    tripId,
    errors: fulfillmentDict.errors,
    replace: setDocuments,
    onRemoved: () => setAttachmentVersion((value) => value + 1),
  });
  const [contactOpen, setContactOpen] = useState(false);
  const source = useTripDocumentSource(
    tripId,
    draft?.experienceId === (trip?.experienceId ?? "")
      ? undefined
      : draft?.experienceId || null,
    !!trip && !!draft,
  );

  const [previousTripId, setPreviousTripId] = useState(tripId);
  if (previousTripId !== tripId) {
    setPreviousTripId(tripId);
    setLoading(true);
    setLoadFailure(null);
  }
  const loadTrip = useCallback(
    (initial = true) => fetch(`/api/admin/trip-requests/${tripId}`)
      .then(async (res) => {
        if (!res.ok) {
          if (!initial) throw new Error("trip_refresh_failed");
          setLoadFailure(res.status === 404 ? "not_found" : "error");
          return;
        }
        const data = (await res.json()) as {
          tripRequest: AdminTripRequest;
          documents: TripDocumentDTO[];
          bookingTravelers: AdminBookingTravelerWithDocuments[];
          commissionFreeze?: AdminCommissionFreeze | null;
        };
        setTrip(data.tripRequest);
        setCommissionFreeze(data.commissionFreeze ?? null);
        setBookingTravelers(data.bookingTravelers);
        setDocuments(data.documents);
        setDraft({ experienceId: data.tripRequest.experienceId ?? "", status: data.tripRequest.status });
      })
      .catch((error: unknown) => {
        if (!initial) throw error;
        setLoadFailure("error");
      })
      .finally(() => setLoading(false)),
    [tripId, setDocuments],
  );

  useEffect(() => {
    void loadTrip();
  }, [loadTrip]);

  useEffect(() => {
    if (!trip) return;
    const params = buildAssignableExperiencesQuery(trip);
    fetch(`/api/admin/experiences?${params.toString()}`)
      .then((res) => res.json())
      .then((data: { experiences?: AssignableExperience[] }) => {
        setAssignableExperiences(data.experiences ?? []);
      })
      .catch(() => setAssignableExperiences([]));
  }, [trip]);

  function retryLoad() {
    setLoading(true);
    setLoadFailure(null);
    void loadTrip();
  }

  async function refreshBookingTravelers() {
    const response = await fetch(`/api/admin/trip-requests/${tripId}`);
    if (!response.ok) throw new Error("travelers_refresh_failed");
    const data = (await response.json()) as {
      bookingTravelers: AdminBookingTravelerWithDocuments[];
    };
    setBookingTravelers(data.bookingTravelers);
  }

  function statusLabel(status: TripRequestStatus): string {
    return dict.tripStatus[status];
  }

  const hasChanges =
    !!trip &&
    !!draft &&
    (draft.experienceId !== (trip.experienceId ?? "") ||
      draft.status !== trip.status);

  const travelDocuments = trip
    ? summarizeBookingTravelDocuments(bookingTravelers, trip.pax, trip.paxDetails)
    : null;

  /** Soft gate: assigning an experience while documents are missing needs
   * confirmation. The server does not block it. */
  function requestSave() {
    if (!draft || savePending.current) return;
    const assigning =
      !!draft.experienceId && draft.experienceId !== (trip?.experienceId ?? "");
    if (assigning && (travelDocuments?.missingCount ?? 0) > 0) {
      setConfirmDocumentsOpen(true);
      return;
    }
    void handleSave();
  }

  async function handleSave() {
    if (!draft || savePending.current) return;
    savePending.current = true;
    setSaving(true);
    setSaveError(false);
    const body: { status?: TripRequestStatus; experienceId?: string } = {
      status: draft.status,
    };
    if (draft.experienceId !== (trip?.experienceId ?? ""))
      body.experienceId = draft.experienceId;
    try {
      const res = await fetch(`/api/admin/trip-requests/${tripId}`, {
        body: JSON.stringify(body),
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      });
      if (!res.ok) throw new Error("trip_save_failed");
      await loadTrip(false);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
      savePending.current = false;
    }
  }

  function handleDiscard() {
    if (!trip) return;
    setDraft({ experienceId: trip.experienceId ?? "", status: trip.status });
  }

  async function handleDelete() {
    const res = await fetch(`/api/admin/trip-requests/${tripId}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("delete_failed");
    router.push(`/${locale}/dashboard/admin/trip-requests`);
  }

  if (loading) return <LoadingSpinner />;
  if (loadFailure === "not_found") {
    return (
      <div className="p-8 text-center text-sm text-ink">
        {fulfillmentDict.errors.trip_not_found}
      </div>
    );
  }
  if (loadFailure || !trip || !draft) {
    return (
      <div className="flex flex-col items-center gap-4 p-8 text-center text-sm text-ink">
        <p role="alert">{fulfillmentDict.errors.trip_load_failed}</p>
        <button className={styles.btn} onClick={retryLoad} type="button">
          {fulfillmentDict.retryLoad}
        </button>
      </div>
    );
  }

  return (
    <div className={styles.root}>
      <div className={styles.stack}>
        <TripFulfillmentHeader
          copy={fulfillmentDict}
          locale={locale}
          onContactTraveler={() => setContactOpen(true)}
          paymentStatusLabels={paymentStatusLabels}
          statusLabel={statusLabel}
          trip={trip}
        />

        <TripCommissionPanel
          copy={fulfillmentDict.commission}
          freeze={commissionFreeze}
          locale={locale}
          onChanged={() => void loadTrip(false).catch(() => {})}
          paid={["CONFIRMED", "REVEALED", "COMPLETED"].includes(trip.status)}
          tripId={trip.id}
        />

        <TripTravelersPanel
          copy={fulfillmentDict.travelers}
          locale={locale}
          onRefresh={refreshBookingTravelers}
          pax={trip.pax}
          paxDetails={trip.paxDetails}
          travelers={bookingTravelers}
          tripId={trip.id}
        />

        {/* Section 1 — Trip & Booking: assignment/status controls (left)
            plus the core booking facts (right), danger zone below — one
            merged panel, matching the approved prototype exactly. */}
        <div className={styles.panel}>
          <div className={styles.panelBody}>
            <div className={styles.sectionHeadingRow}>
              <div>
                <span className={styles.sectionNumber}>
                  {dict.sectionSummary}
                </span>
                <p className={styles.panelTitle} style={{ marginTop: 4 }}>
                  {dict.sectionManageTrip}
                </p>
              </div>
            </div>
            <div className={styles.grid2} style={{ marginTop: 18 }}>
              <TripManagePanel
                assignableExperiences={assignableExperiences}
                copy={dict}
                disabled={saving}
                draft={draft}
                locale={locale}
                onChange={setDraft}
                statusLabel={statusLabel}
                trip={trip}
              />
              <TripRequestDetails
                labels={dict.details}
                localizedAddons={dictionary.journey.addons}
                localizedExcuses={dictionary.journey.excuses}
                localizedFilters={dictionary.journey.preferencesStep.filterOptions}
                localizedRefineOptions={dictionary.journey.refineDetailOptions}
                locale={locale}
                ownCarLabel={dictionary.tripTransport.ownCar}
                transportLabels={dictionary.journey.detailsStep.transportSelector}
                trip={trip}
              />
            </div>
            <div style={{ marginTop: 22 }}>
              <TripDangerZone copy={dict} onDelete={handleDelete} />
            </div>
          </div>
        </div>

        {/* Section 2 — Itinerary reference: owns its own panel wrapper,
            visually distinct since it's read-only/shared by the drop. */}
        <div>
          <p className="mb-3 text-sm text-neutral-500">{workflow.sourceNote}</p>
          <DocumentSourceFeedback copy={workflow} source={source} />
          {source.status === "ready" && (
            <TripItineraryReference
              copy={fulfillmentDict}
              experienceItinerary={source.context?.experienceItinerary ?? null}
            />
          )}
        </div>

        {/* Section 3 — Fulfillment documents: individual to this trip. */}
        <div className={styles.panel}>
          <div className={styles.panelBody}>
            <p className={styles.panelTitle}>
              {fulfillmentDict.documentsTitle}
            </p>
            <p className={styles.panelDesc}>{fulfillmentDict.documentsNote}</p>
            <h3 className="mt-6 text-xl font-semibold text-ink">
              {workflow.attachedDocuments}
            </h3>
            {(attached.status === "error" || attached.status === "loading") && (
              <div role="alert">
                {attached.status === "error" && <p>{workflow.refreshError}</p>}
                <DocumentActionButton
                  className={styles.btn}
                  onClick={() => void attached.refresh()}
                  pending={attached.status === "loading"}
                  pendingLabel={dictionary.documentActions.refreshing}
                  type="button"
                >
                  {workflow.retry}
                </DocumentActionButton>
              </div>
            )}
            {attachmentActions.error?.kind === "remove" && (
              <p role="alert">{attachmentActions.error.message}</p>
            )}
            <div style={{ marginTop: 18 }}>
              {(documents.length > 0 || attached.status === "ready") && (
                <TripDocumentsTable
                  busy={attachmentActions.busy}
                  copy={fulfillmentDict}
                  locale={locale}
                  documents={documents}
                  onRemove={(id) => void attachmentActions.remove(id)}
                  removingId={
                    attachmentActions.operation?.kind === "remove"
                      ? (attachmentActions.operation.id ?? null)
                      : null
                  }
                />
              )}
            </div>
            <DocumentDraftPanel
              attachmentVersion={attachmentVersion}
              autoLoad
              key={trip.id}
              locale={locale}
              onAttached={attached.refresh}
              onEnsureAttached={attached.ensure}
              source={source}
              tripId={trip.id}
            />
            <details className="border-t border-gray-200 pt-4">
              <summary className="cursor-pointer text-sm font-medium text-primary">
                {workflow.uploadExisting}
              </summary>
              <AddTripDocumentForm
                copy={fulfillmentDict}
                disabled={attachmentActions.busy}
                errorMessage={
                  attachmentActions.error?.kind === "upload"
                    ? attachmentActions.error.message
                    : null
                }
                onSubmit={attachmentActions.upload}
                submitting={attachmentActions.operation?.kind === "upload"}
              />
            </details>
          </div>
        </div>

        <div
          className={styles.headerActions}
          style={{ justifyContent: "flex-end" }}
        >
          {saveError && <p role="alert">{fulfillmentDict.errors.generic}</p>}
          <button
            className={`${styles.btn} ${styles.btnSecondary}`}
            disabled={saving || !hasChanges}
            onClick={handleDiscard}
            type="button"
          >
            {fulfillmentDict.discard}
          </button>
          <button
            aria-busy={saving}
            className={`${styles.btn} ${styles.btnPrimary}`}
            disabled={saving || !hasChanges}
            onClick={requestSave}
            type="button"
          >
            {saving && (
              <Loader2 aria-hidden="true" className="animate-spin h-4 w-4" />
            )}
            {saving ? fulfillmentDict.saving : fulfillmentDict.save}
          </button>
        </div>
      </div>

      {travelDocuments && (
        <ConfirmModal
          cancelLabel={fulfillmentDict.travelers.documents.confirm.cancel}
          confirmLabel={fulfillmentDict.travelers.documents.confirm.confirm}
          description={interpolateTemplate(
            fulfillmentDict.travelers.documents.confirm.description,
            {
              missing: String(travelDocuments.missingCount),
              total: String(travelDocuments.totalCount),
            },
          )}
          icon={AlertTriangle}
          onConfirm={() => {
            setConfirmDocumentsOpen(false);
            void handleSave();
          }}
          onOpenChange={setConfirmDocumentsOpen}
          open={confirmDocumentsOpen}
          title={fulfillmentDict.travelers.documents.confirm.title}
        />
      )}

      <ContactTravelerModal
        copy={fulfillmentDict}
        onClose={() => setContactOpen(false)}
        open={contactOpen}
        traveler={trip.user}
        tripId={tripId}
      />
    </div>
  );
}
