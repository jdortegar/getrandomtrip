import { Button } from "@/components/ui/Button";
import type { TripperProfileReviewDict } from "@/lib/types/dictionary";

interface ProfileAdminActionsProps {
  canPublish: boolean;
  copy: TripperProfileReviewDict;
  isWaiting: boolean;
  onPublish: () => void;
  onRequestChanges: () => void;
}

/** What an admin can decide; asking for changes only makes sense while the profile waits for review. */
export function ProfileAdminActions({ canPublish, copy, isWaiting, onPublish, onRequestChanges }: ProfileAdminActionsProps) {
  return (
    <>
      {isWaiting ? (
        <Button className="text-sm" onClick={onRequestChanges} size="md" type="button" variant="secondary">
          {copy.requestChanges.cta}
        </Button>
      ) : null}
      <Button className="text-sm" disabled={!canPublish} onClick={onPublish} size="md" type="button">
        {copy.publish.cta}
      </Button>
    </>
  );
}
