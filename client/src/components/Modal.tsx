import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { useDashboardPanel } from "../context/DashboardPanelContext";

interface ModalProps {
  panelId: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}

function Modal({ panelId, title, subtitle, onClose, children, wide = false }: ModalProps) {
  const { registerModal, clearModal, activePanelId } = useDashboardPanel();

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    registerModal(
      panelId, () => onCloseRef.current());
      return () => clearModal(panelId);
  }, [panelId, registerModal, clearModal]);

  const modalRoot = document.getElementById("dashboard-modal-root");

  if (!modalRoot || activePanelId !== panelId) {
    return null;
  }

  return createPortal(
    <section
      className={`modal side-panel ${wide ? "wide-modal" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="modal-header">
        <div>
          <h2 id="modal-title">{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>

        <button
          type="button"
          className="close-button"
          onClick={onClose}
          aria-label="Close"
        >
          <X size={20} />
        </button>
      </div>

      {children}
    </section>,
    modalRoot,
  );
}

export default Modal;