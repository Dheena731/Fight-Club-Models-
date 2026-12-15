import { useEffect, useRef } from 'react';

export default function GameDialog({ title, icon, onClose, children, notice, className = '', onKeyDown }) {
  const ref = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const dialog = ref.current;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previous?.isConnected) previous.focus();
      if (!previous || previous === document.body || document.activeElement !== previous) document.querySelector('.journey-brand-button')?.focus();
    };
  }, []);
  return <dialog ref={ref} className={`journey-dialog ${className}`} aria-label={title} onKeyDown={onKeyDown} onCancel={(event) => { event.preventDefault(); onClose?.(); }}>
    <div className="journey-dialog-heading"><h2>{icon}{title}</h2>{onClose && <button className="journey-button is-small" onClick={onClose} aria-label={`Close ${title}`}>Back <kbd>Esc</kbd></button>}</div>
    {notice}
    {children}
  </dialog>;
}
