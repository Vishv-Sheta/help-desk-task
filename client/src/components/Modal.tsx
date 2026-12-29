import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";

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
  const { registerModal, clearModal } = useDashboardPanel();

  useEffect(() => {
    registerModal(
      panelId,
      <section
        className={`modal side-panel ${wide ? "wide-modal" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <div className="modal-header">
          <div>
            <h2>{title}</h2>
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
      onClose,
    );

    return () => clearModal(panelId);
  }, [panelId, title, subtitle, children, wide, onClose, registerModal, clearModal]);

  return null;
}

export default Modal;