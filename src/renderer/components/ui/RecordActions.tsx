// Adapted from shadcn/ui Alert Dialog and Popover (New York, MIT).
import { useState } from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import * as Popover from "@radix-ui/react-popover";
import { Info, Trash2 } from "lucide-react";

type Deletion = {
  kind: "transaction" | "account" | "category";
  name: string;
  remove: () => void;
};

export function useDeleteDialog() {
  const [item, ask] = useState<Deletion>();
  const permanent = item?.kind !== "transaction";
  const dialog = item && (
    <AlertDialog.Root
      open
      onOpenChange={(v) => {
        if (!v) ask(undefined);
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="modal-overlay" />
        <AlertDialog.Content
          data-slot="alert-dialog-content"
          className="modal delete-record"
        >
          <div className="delete-symbol">
            <Trash2 size={19} aria-hidden />
          </div>
          <AlertDialog.Title>Delete {item.kind}?</AlertDialog.Title>
          <AlertDialog.Description>
            <strong>{item.name}</strong>
            {permanent
              ? "You can only delete an unused " +
                item.kind +
                ". This cannot be undone."
              : "You can restore this entry later from its menu in Transactions."}
          </AlertDialog.Description>
          <div className="modal-actions">
            <AlertDialog.Cancel className="button secondary">
              Cancel
            </AlertDialog.Cancel>
            <AlertDialog.Action className="button danger" onClick={item.remove}>
              Delete {item.kind}
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
  return { ask, dialog };
}

export function ReconciliationHelp() {
  return (
    <Popover.Root>
      <Popover.Trigger
        className="reconcile-help"
        aria-label="Help about reconciliation status"
      >
        <Info size={17} aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="reconcile-explanation"
          data-slot="popover-content"
          aria-label="How to reconcile"
          sideOffset={6}
          align="end"
          collisionPadding={12}
        >
          <strong>What does reconciled mean?</strong>
          <p>
            An unreconciled entry still needs checking. Compare its amount, date
            and account with your bank or card statement.
          </p>
          <p>
            If they match, open the entry menu and choose <b>Mark reconciled</b>
            . This helps you spot missing or duplicate entries. It does not
            change your balance.
          </p>
          <p>
            Made a mistake? Choose <b>Mark unreconciled</b> to review it again.
          </p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
