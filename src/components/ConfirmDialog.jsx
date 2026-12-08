// A yes/no question in a modal, in place of the browser's own confirm() (which looks out of place and can't be styled
// or tested). Wrap the app in <ConfirmProvider>, then anywhere below it:
//
//   const confirm = useConfirm();
//   if (await confirm({ title: 'Reset all learning progress?', confirmLabel: 'Reset', danger: true })) { ... }
//
// Options: title (the question, in bold), message (a sentence under it), items (a bulleted list), note (small print
// at the end), confirmLabel, cancelLabel, danger (red confirm button),
// dismissible (default true: Esc and a click outside answer "no"; pass false when "no" would throw something away).
// The question always starts with the "no" button focused, so Enter never does the risky thing by accident.

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const DEFAULTS = { confirmLabel: 'OK', cancelLabel: 'Cancel', danger: false, dismissible: true };

const ConfirmContext = createContext(() => Promise.resolve(false));
export const useConfirm = () => useContext(ConfirmContext);

function Question({ ask, onAnswer }) {
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current.showModal(); // focuses the first button: Cancel
  }, []);

  return (
    <dialog
      ref={dialog}
      className="confirm"
      id="confirm"
      aria-labelledby={ask.title ? 'confirmTitle' : undefined}
      aria-label={ask.title ? undefined : ask.message}
      onCancel={e => {
        e.preventDefault(); // we close it ourselves, by answering
        if (ask.dismissible) onAnswer(false);
      }}
      onClick={e => e.target === dialog.current && ask.dismissible && onAnswer(false)} // a click on the backdrop
    >
      {ask.title && <h3 id="confirmTitle" className="confirm-title">{ask.title}</h3>}
      {ask.message && <p className="confirm-text">{ask.message}</p>}
      {ask.items?.length > 0 && (
        <ul className="confirm-items">
          {ask.items.map(item => <li key={item}>{item}</li>)}
        </ul>
      )}
      {ask.note && <p className="confirm-note">{ask.note}</p>}
      <div className="confirm-actions">
        <button type="button" className="ghost" id="confirmNo" onClick={() => onAnswer(false)}>{ask.cancelLabel}</button>
        <button type="button" className={ask.danger ? 'danger' : undefined} id="confirmYes" onClick={() => onAnswer(true)}>
          {ask.confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

export function ConfirmProvider({ children }) {
  const [ask, setAsk] = useState(null); // the question on screen, or null
  const pending = useRef(null); // resolves the promise `confirm` returned for it

  const confirm = useCallback(
    options =>
      new Promise(resolve => {
        pending.current?.(false); // a new question replaces one nobody answered
        pending.current = resolve;
        setAsk({ ...DEFAULTS, ...options });
      }),
    [],
  );

  function answer(yes) {
    pending.current?.(yes);
    pending.current = null;
    setAsk(null);
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {ask && <Question ask={ask} onAnswer={answer} />}
    </ConfirmContext.Provider>
  );
}
