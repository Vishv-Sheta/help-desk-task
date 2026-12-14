
function Modal({ title, subtitle, onClose, children, wide = false }) {
  return (
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section className={`modal ${wide ? "wide-modal" : ""}`}>
        <div className="modal-header">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>

          <button
            type="button"
            className="close-button"
            onClick={onClose}
          >
            &#10006;
          </button>
        </div>

        {children}
      </section>
    </div>
  );
}

export default Modal;
