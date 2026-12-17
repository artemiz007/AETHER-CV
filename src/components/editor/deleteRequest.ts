/** A destructive edit that must be confirmed before it runs. */
export interface DeleteRequest {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
}
