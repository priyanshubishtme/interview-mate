import React, { useEffect, useRef } from 'react';
export default function Modal({ label, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={onClose}
      className="m-auto max-h-[min(90dvh,850px)] w-[min(92vw,620px)] overflow-y-auto rounded-3xl border border-white/15 bg-[#121118] p-6 sm:p-8 text-white backdrop:bg-black/80"
    >
      <button
        type="button"
        aria-label="Close"
        className="absolute right-4 top-3 p-2 text-xl text-white/70"
        onClick={onClose}
      >
        ×
      </button>
      {children}
    </dialog>
  );
}
