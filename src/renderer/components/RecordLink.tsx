import { useEffect, useState, type ReactNode } from "react";
import type {
  JournalEntry,
  LedgerDocument,
  PostedDocumentLine,
} from "../../shared/types";
import { useLedgerStore } from "../store";
import { Badge, Modal, Money } from "./ui";

function DocumentDetails({ doc }: { doc: LedgerDocument }) {
  const [lines, setLines] = useState<PostedDocumentLine[]>(),
    [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    void window.ledgerApi.documents
      .lines(doc.workspaceId, doc.id)
      .then((result) => {
        if (!current) return;
        if (result.ok) setLines(result.data);
        else setError(result.error.message);
      })
      .catch(() => {
        if (current) setError("Could not load document items.");
      });
    return () => {
      current = false;
    };
  }, [doc.id, doc.workspaceId]);
  return (
    <div className="record-sheet">
      <div>
        <b>{doc.contactName}</b>
        <Badge>{doc.status}</Badge>
      </div>
      <div>
        <span>Issued {doc.issueDate}</span>
        <span>Due {doc.dueDate}</span>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !lines ? (
        <p role="status">Loading items...</p>
      ) : lines.length ? (
        lines.map((line, i) => (
          <div className="record-line" key={i}>
            <span>
              <b>{line.description}</b>
              <small>
                {line.category} &middot; {line.quantity} &times;{" "}
                <Money value={line.unitPrice} currency={doc.currency} />
              </small>
            </span>
            <Money value={line.total} currency={doc.currency} />
          </div>
        ))
      ) : (
        <p>No item details available.</p>
      )}
      <div>
        Subtotal
        <Money value={doc.subtotal} currency={doc.currency} />
      </div>
      <div>
        Tax
        <Money value={doc.taxTotal} currency={doc.currency} />
      </div>
      <div className="record-line">
        <b>Total</b>
        <Money value={doc.total} currency={doc.currency} />
      </div>
      {doc.note && <p>{doc.note}</p>}
    </div>
  );
}
function EntryDetails({ entry }: { entry: JournalEntry }) {
  const accounts = useLedgerStore((s) => s.accounts),
    categories = useLedgerStore((s) => s.categories);
  const category = categories.find((c) => c.id === entry.categoryId);
  return (
    <div className="record-sheet">
      <div>
        <span>{entry.date}</span>
        <Badge>
          {entry.deletedAt
            ? "Deleted"
            : entry.reconciled
              ? "Reconciled"
              : "Unreconciled"}
        </Badge>
      </div>
      <div>
        <b>{entry.type}</b>
        <Money value={entry.amount} currency={entry.currency} />
      </div>
      {category && (
        <div>
          Category<span>{category.name}</span>
        </div>
      )}
      {entry.lines.map((line, i) => {
        const account = accounts.find((a) => a.id === line.accountId);
        return account ? (
          <div key={i}>
            {account.name}
            <Money
              value={Number(line.debit) ? line.debit : line.credit}
              currency={line.currency}
            />
          </div>
        ) : null;
      })}
      {entry.reference && !entry.transferFeeParentId && <p>Reference &middot; {entry.reference}</p>}
      {entry.transferFeeParentId && <p>Transfer fee. Edit the related transfer to change it.</p>}
      {entry.note && <p>{entry.note}</p>}
    </div>
  );
}
export function RecordLink({
  entry,
  document,
  children,
}: {
  entry?: JournalEntry;
  document?: LedgerDocument;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const linked = useLedgerStore((s) =>
    entry?.sourceId && ["bill", "invoice", "payment"].includes(entry.type)
      ? s.documents.find(
          (d) =>
            d.id === entry.sourceId &&
            d.workspaceId === entry.workspaceId &&
            (entry.type === "payment" || d.kind === entry.type),
        )
      : undefined,
  );
  const doc = document ?? linked;
  if (!doc && !entry) return <>{children}</>;
  return (
    <>
      <button
        type="button"
        className="record-link"
        aria-haspopup="dialog"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
      >
        {children}
      </button>
      {open && (
        <Modal
          open
          onOpenChange={setOpen}
          title={
            doc
              ? (doc.kind === "bill" ? "Bill " : "Invoice ") + doc.number
              : "Transaction details"
          }
          description={doc ? doc.currency : entry?.description}
        >
          {doc ? (
            <DocumentDetails doc={doc} />
          ) : (
            entry && <EntryDetails entry={entry} />
          )}
        </Modal>
      )}
    </>
  );
}
