import { Badge } from "@/components/ui/Badge";
import { countryLabel } from "@/lib/geo/countryOptions";
import {
  Eye,
  Download,
  Trash2,
  FileText,
  Image as ImageIcon,
} from "lucide-react";
import type { MarketingDictionary } from "@/lib/types/dictionary";
import type { TripDocumentDTO } from "@/types/tripDocument";
import styles from "./fulfillment.module.css";
import { DocumentActionButton } from "./DocumentActionButton";

interface TripDocumentsTableProps {
  copy: MarketingDictionary["adminTripFulfillment"];
  locale: string;
  documents: TripDocumentDTO[];
  onRemove: (documentId: string) => void;
  removingId: string | null;
  busy?: boolean;
}

function formatUploaded(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function FileIcon({ mimeType }: { mimeType: string }) {
  return mimeType === "application/pdf" ? <FileText /> : <ImageIcon />;
}

/** Document / Country / Uploaded / Actions — view/download via `doc.href`/`doc.downloadHref`. */
export function TripDocumentsTable({
  copy,
  documents,
  locale,
  onRemove,
  removingId,
  busy = false,
}: TripDocumentsTableProps) {
  if (documents.length === 0) {
    return (
      <p className={styles.panelDesc} data-component="TripDocumentsTable">
        {copy.documentsEmpty}
      </p>
    );
  }

  return (
    <div className={styles.tableWrap} data-component="TripDocumentsTable">
      <table className={styles.docsTable}>
        <thead>
          <tr>
            <th>{copy.documentsColumns.document}</th>
            <th>{copy.documentsColumns.country}</th>
            <th>{copy.documentsColumns.uploaded}</th>
            <th>{copy.documentsColumns.actions}</th>
          </tr>
        </thead>
        <tbody>
          {documents.map((doc) => (
            <tr key={doc.id}>
              <td>
                <div className={styles.docCell}>
                  <span className={styles.filePuck}>
                    <FileIcon mimeType={doc.mimeType} />
                  </span>
                  <div>
                    <div className={styles.docTitle}>{doc.label}</div>
                    <div className={styles.docMeta}>{doc.originalFilename}</div>
                  </div>
                </div>
              </td>
              <td>
                <Badge
                  kind="country"
                  label={countryLabel(doc.country, locale)}
                />
              </td>
              <td>{formatUploaded(doc.createdAt)}</td>
              <td>
                <div className={styles.rowActions}>
                  <a
                    className={styles.iconBtn}
                    href={doc.href}
                    rel="noopener noreferrer"
                    target="_blank"
                    title={copy.view}
                  >
                    <Eye />
                  </a>
                  <a
                    className={styles.iconBtn}
                    href={doc.downloadHref}
                    title={copy.download}
                  >
                    <Download />
                  </a>
                  <DocumentActionButton
                    aria-label={
                      removingId === doc.id ? copy.removing : copy.remove
                    }
                    className={
                      removingId === doc.id
                        ? styles.btn
                        : `${styles.iconBtn} ${styles.iconBtnDanger}`
                    }
                    disabled={busy || removingId !== null}
                    onClick={() => onRemove(doc.id)}
                    pending={removingId === doc.id}
                    pendingLabel={copy.removing}
                    title={copy.remove}
                    type="button"
                  >
                    <Trash2 />
                  </DocumentActionButton>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
