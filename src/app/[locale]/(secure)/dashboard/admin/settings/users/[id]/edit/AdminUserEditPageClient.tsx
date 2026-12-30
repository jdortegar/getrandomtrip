"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";
import { RoleAccessPanel } from "@/components/app/admin/user-edit/RoleAccessPanel";
import { TripperUrlField } from "@/components/app/admin/user-edit/TripperUrlField";
import { PriceOverrideGrid } from "@/components/app/admin/user-edit/PriceOverrideGrid";
import { Button } from "@/components/ui/Button";
import {
  gridStateFromOverrides,
  isGridStateDirty,
  overridesPayloadFromGridState,
  type PriceGridState,
} from "@/components/app/admin/user-edit/userEditHelpers";
import {
  isValidCommissionPercent,
  toCommissionPercent,
  toReferralCommissionPercent,
} from "@/lib/tripper/commission";
import { isValidTripperSlug } from "@/lib/tripper/attribution";
import { trimSlugInput } from "@/lib/tripper/slug";
import type { TripperPriceOverrides } from "@/lib/pricing/tripper-price-overrides";
import type { AdminUserEditPageDict } from "@/lib/types/dictionary";
import type { PriceLevelId, TravelerTypeSlug } from "@/lib/data/traveler-types";
import type { UserRole } from "@prisma/client";
import { useDictionary } from "@/hooks/useDictionary";
import styles from "@/components/app/admin/user-edit/userEdit.module.css";

interface EditableUser {
  commission: number | null;
  referralCommission: number | null;
  id: string;
  name: string;
  roles: UserRole[];
  tripperPriceOverrides: TripperPriceOverrides | null;
  tripperSlug: string | null;
}

interface AdminUserEditPageClientProps {
  copy: AdminUserEditPageDict;
  locale: string;
  user: EditableUser;
}

function sortRoles(roles: UserRole[]): UserRole[] {
  return [...roles].sort((a, b) => a.localeCompare(b));
}

function rolesEqual(a: UserRole[], b: UserRole[]): boolean {
  return sortRoles(a).join(",") === sortRoles(b).join(",");
}

function withMembershipToggled(
  current: UserRole[],
  member: "ADMIN" | "TRIPPER",
  enabled: boolean,
): UserRole[] {
  const other = current.filter((r) => r !== "TRAVELER" && r !== member);
  return enabled
    ? sortRoles(["TRAVELER", member, ...other])
    : sortRoles(["TRAVELER", ...other]);
}

export function AdminUserEditPageClient({
  copy,
  locale,
  user,
}: AdminUserEditPageClientProps) {
  const router = useRouter();
  const referrerRequired = useDictionary(
    (d) => d.tripperProposals.admin.errors.referrer_required,
  );
  const initialRoles = useMemo(() => sortRoles(user.roles), [user.roles]);
  const initialCommissionPct = useMemo(
    () => String(toCommissionPercent(user.commission)),
    [user.commission],
  );
  const initialReferralPct = useMemo(
    () => String(toReferralCommissionPercent(user.referralCommission)),
    [user.referralCommission],
  );
  const initialGrid = useMemo(
    () => gridStateFromOverrides(user.tripperPriceOverrides),
    [user.tripperPriceOverrides],
  );

  const [roles, setRoles] = useState<UserRole[]>(initialRoles);
  const [commissionPct, setCommissionPct] = useState(initialCommissionPct);
  const [referralPct, setReferralPct] = useState(initialReferralPct);
  const [gridState, setGridState] = useState<PriceGridState>(initialGrid);
  const [slugInput, setSlugInput] = useState(user.tripperSlug ?? "");
  const [slugTaken, setSlugTaken] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const tripper = roles.includes("TRIPPER");
  const admin = roles.includes("ADMIN");

  const commissionValid =
    !tripper ||
    (commissionPct.trim() !== "" &&
      isValidCommissionPercent(Number(commissionPct)));

  const referralValid =
    !tripper ||
    (referralPct.trim() !== "" &&
      isValidCommissionPercent(Number(referralPct)));

  const initialSlug = user.tripperSlug ?? "";
  const slug = trimSlugInput(slugInput);
  const slugChanged = slug !== initialSlug;
  let slugError: string | null = null;
  if (slugChanged) {
    if (slug === "") slugError = tripper ? copy.tripperUrl.required : null;
    else if (!isValidTripperSlug(slug)) slugError = copy.tripperUrl.invalid;
    else if (slugTaken) slugError = copy.tripperUrl.taken;
  }

  const gridHasInvalidCell = Object.values(gridState).some((levels) =>
    Object.values(levels ?? {}).some((raw) => {
      const trimmed = (raw ?? "").trim();
      if (trimmed === "") return false;
      const n = Number(trimmed);
      return !Number.isFinite(n) || n < 0;
    }),
  );

  const rolesChanged = !rolesEqual(roles, initialRoles);
  const commissionChanged = tripper && commissionPct !== initialCommissionPct;
  const referralChanged = tripper && referralPct !== initialReferralPct;
  const gridChanged = tripper && isGridStateDirty(initialGrid, gridState);
  const dirty =
    rolesChanged ||
    commissionChanged ||
    referralChanged ||
    gridChanged ||
    slugChanged;
  const canSave =
    dirty && !saving && commissionValid && referralValid && !slugError && !gridHasInvalidCell;

  const currentOverridesPayload = overridesPayloadFromGridState(gridState);

  function goBackToUsers() {
    router.push(`/${locale}/dashboard/admin/settings`);
  }

  function handleCellChange(
    type: TravelerTypeSlug,
    level: PriceLevelId,
    value: string,
  ) {
    setGridState((prev) => ({
      ...prev,
      [type]: { ...prev[type], [level]: value },
    }));
  }

  function handleResetCell(type: TravelerTypeSlug, level: PriceLevelId) {
    handleCellChange(type, level, "");
  }

  function handleResetAll() {
    setGridState({});
  }

  async function handleSave() {
    if (!canSave) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        body: JSON.stringify({
          roles,
          ...(tripper ? { commission: Number(commissionPct) } : {}),
          // Only when edited, so an untouched null keeps meaning "the default".
          ...(referralChanged ? { referralCommission: Number(referralPct) } : {}),
          ...(tripper ? { priceOverrides: currentOverridesPayload } : {}),
          ...(slugChanged ? { tripperSlug: slug || null } : {}),
        }),
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      });
      if (res.ok) {
        goBackToUsers();
        return;
      }
      const data = (await res.json()) as { error?: string };
      if (data.error === "tripper_slug_taken") {
        setSlugTaken(true);
        return;
      }
      setError(
        data.error === "referrer_required"
          ? referrerRequired
          : (data.error ?? copy.errorFallback),
      );
    } catch {
      setError(copy.errorFallback);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.root}>
      <div className={styles.stack}>
        <button
          className={styles.backLink}
          onClick={goBackToUsers}
          type="button"
        >
          <ArrowLeft className="h-4 w-4" />
          {copy.backToUsers}
        </button>

        <div className={styles.header}>
          <div className={styles.headerTitleBlock}>
            <p className={styles.eyebrow}>{copy.eyebrow}</p>
            <h1 className={`${styles.pageTitle} ${styles.cond}`}>
              {user.name}
            </h1>
            <p className={styles.pageSubtitle}>{copy.subtitle}</p>
          </div>
          <div className={styles.headerActions}>
            <button
              className={`${styles.btn} ${styles.btnSecondary}`}
              disabled={saving}
              onClick={goBackToUsers}
              type="button"
            >
              {copy.cancel}
            </button>
            <button
              className={`${styles.btn} ${styles.btnPrimary}`}
              disabled={!canSave}
              onClick={() => void handleSave()}
              type="button"
            >
              <Check className="h-4 w-4" />
              {saving ? copy.saving : copy.save}
            </button>
          </div>
        </div>

        {error && (
          <p className="text-sm font-medium text-red-600">{error}</p>
        )}

        <RoleAccessPanel
          admin={admin}
          commissionError={tripper && !commissionValid}
          commissionPct={commissionPct}
          copy={copy.rolesPanel}
          onAdminChange={(checked) =>
            setRoles((prev) => withMembershipToggled(prev, "ADMIN", checked))
          }
          onCommissionChange={setCommissionPct}
          onReferralCommissionChange={setReferralPct}
          referralCommissionError={tripper && !referralValid}
          referralCommissionPct={referralPct}
          onTripperChange={(checked) =>
            setRoles((prev) => withMembershipToggled(prev, "TRIPPER", checked))
          }
          tripper={tripper}
        >
          <TripperUrlField
            copy={copy.tripperUrl}
            error={slugError}
            onChange={(value) => {
              setSlugInput(value);
              setSlugTaken(false);
            }}
            showWarning={tripper && initialSlug !== "" && slugChanged}
            value={slugInput}
          />
          <div className={styles.fieldGroup}>
            <div>
              <span className={styles.label}>{copy.publicProfile.label}</span>
              <Button asChild className="w-fit" variant="secondary">
                <Link href={`/${locale}/dashboard/admin/tripper-profiles/${user.id}`}>
                  {copy.publicProfile.cta}
                </Link>
              </Button>
              <p className="mt-2 text-sm text-neutral-600">{copy.publicProfile.hint}</p>
            </div>
          </div>
        </RoleAccessPanel>

        {tripper ? (
          <PriceOverrideGrid
            copy={copy.pricingPanel}
            gridState={gridState}
            levelsCopy={copy.levels}
            locale={locale}
            onCellChange={handleCellChange}
            onResetAll={handleResetAll}
            onResetCell={handleResetCell}
          />
        ) : (
          <div className={styles.mutedNote}>
            <p className={styles.mutedNoteTitle}>
              {copy.notTripperNotice.title}
            </p>
            <p className={styles.mutedNoteCaption}>
              {copy.notTripperNotice.caption}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
