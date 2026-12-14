import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
export function Modal({ open, onClose, title, description, children, className = '' }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; className?: string }) {
  // These dialogs are opened by several independent buttons rather than a
  // Radix Trigger. Retain that real opener for keyboard navigation on close.
  const opener = useRef<HTMLElement | null>(null);
  return <Dialog.Root open={open} onOpenChange={v => !v && onClose()}><Dialog.Portal><Dialog.Overlay className="modal-overlay" /><Dialog.Content className={`modal-content ${className}`} onOpenAutoFocus={() => { opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; }} onCloseAutoFocus={event => { if (opener.current?.isConnected) { event.preventDefault(); opener.current.focus({ preventScroll: true }); } }}><Dialog.Title className="modal-title">{title}</Dialog.Title><Dialog.Description className={description ? 'modal-description' : 'sr-only'}>{description || title}</Dialog.Description><Dialog.Close className="icon-button modal-close" aria-label="Fechar"><X size={21} /></Dialog.Close>{children}</Dialog.Content></Dialog.Portal></Dialog.Root>;
}
