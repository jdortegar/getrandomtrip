import { Badge } from "@/components/ui/Badge";
import { CircleUserRound, Loader2, Pencil, Trash2, UserPlus } from "lucide-react";
import { TableIconButton, TableIconLink } from "@/components/ui/TableIconButton";
import type { MarketingDictionary } from "@/lib/types/dictionary";
import { toCommissionPercent } from "@/lib/tripper/commission";
import { StatusBadge } from "./StatusBadge";

export type UserRole = "TRAVELER" | "TRIPPER" | "ADMIN";

export interface AdminUser {
  avatarUrl: string | null;
  commission: number | null;
  createdAt: string;
  email: string;
  id: string;
  inviteStatus?: "invited" | "expired" | null;
  /** An admin prepared this account and its owner has not opened it yet. */
  isAwaitingActivation?: boolean;
  name: string;
  roles: UserRole[];
  tripperSlug: string | null;
}

interface UsersTableRowProps {
  copy: MarketingDictionary["adminUsers"];
  invitingId: string | null;
  isCheckedForBulk: boolean;
  locale: string;
  onDelete: (id: string) => void;
  onInvite: (id: string) => void;
  onToggleBulkSelect: (id: string) => void;
  rowLockedForBulk: boolean;
  user: AdminUser;
}

export function UsersTableRow({
  copy,
  invitingId,
  isCheckedForBulk,
  locale,
  onDelete,
  onInvite,
  onToggleBulkSelect,
  rowLockedForBulk,
  user,
}: UsersTableRowProps) {
  const displayRoles = [...user.roles].sort((a, b) => a.localeCompare(b));
  const dateLocale = locale.startsWith("en") ? "en-US" : "es-ES";
  const isTripper = user.roles.includes("TRIPPER");
  const isPrepared = user.isAwaitingActivation ?? false;
  const canInvite = !user.roles.includes("ADMIN") && (!isTripper || isPrepared);
  const inviteStatus = user.inviteStatus ?? (isPrepared ? "notSent" : null);
  const isInviting = invitingId === user.id;
  return (
    <tr className="transition-colors hover:bg-gray-50" data-component="UsersTableRow">
      <td className="px-5 py-4">
        <input
          aria-label={copy.selectRow}
          checked={isCheckedForBulk}
          className="h-4 w-4 rounded border-gray-300 disabled:cursor-not-allowed disabled:opacity-40"
          disabled={rowLockedForBulk}
          onChange={() => onToggleBulkSelect(user.id)}
          title={rowLockedForBulk ? copy.lockedForSelectionSelf : undefined}
          type="checkbox"
        />
      </td>
      <td className="px-5 py-4">
        <p className="text-sm font-semibold text-ink">{user.name}</p>
        <p className="mt-0.5 text-xs text-ink">{user.email}</p>
      </td>
      <td className="px-5 py-4">
        <div className="flex flex-wrap gap-1">
          {displayRoles.map((r) => (
            <StatusBadge
              key={r}
              label={copy.roles[r]}
              status={r}
              variant="role"
            />
          ))}
        </div>
      </td>
      <td className="px-5 py-4 text-sm text-ink">
        {isTripper
          ? `${toCommissionPercent(user.commission)}%`
          : "—"}
      </td>
      <td className="px-5 py-4 text-sm text-ink">
        {user.tripperSlug ?? "—"}
      </td>
      <td className="px-5 py-4 text-sm text-ink">
        {new Date(user.createdAt).toLocaleDateString(dateLocale, {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}
      </td>
      <td className="px-5 py-4">
        {inviteStatus && (
          <Badge
            kind="invitation"
            label={copy.inviteStatus[inviteStatus]}
            value={inviteStatus}
          />
        )}
      </td>
      <td className="px-5 py-4">
        <div className="flex items-center gap-2">
          {canInvite && (
            <TableIconButton
              disabled={isInviting}
              onClick={() => onInvite(user.id)}
              title={
                isInviting
                  ? copy.invite.inviting
                  : user.inviteStatus
                    ? copy.invite.resend
                    : isPrepared
                      ? copy.invite.activate
                      : copy.invite.inviteTripper
              }
            >
              {isInviting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
            </TableIconButton>
          )}
          <TableIconLink
            href={`/${locale}/dashboard/admin/settings/users/${user.id}/edit`}
            title={copy.edit}
          >
            <Pencil className="h-4 w-4" />
          </TableIconLink>
          {(isTripper || isPrepared) && (
            <TableIconLink
              href={`/${locale}/dashboard/admin/tripper-profiles/${user.id}`}
              title={copy.editPage.publicProfile.cta}
            >
              <CircleUserRound className="h-4 w-4" />
            </TableIconLink>
          )}
          <TableIconButton
            danger
            onClick={() => onDelete(user.id)}
            title={copy.modal.delete}
          >
            <Trash2 className="h-4 w-4" />
          </TableIconButton>
        </div>
      </td>
    </tr>
  );
}
