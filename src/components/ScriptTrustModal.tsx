import React, { useEffect } from 'react';
import { ShieldAlert, X } from 'lucide-react';

interface ScriptTrustModalProps {
  gameName: string;
  scriptNames: string[];
  onAllow: () => void;
  onDeny: () => void;
}

export const ScriptTrustModal: React.FC<ScriptTrustModalProps> = ({
  gameName,
  scriptNames,
  onAllow,
  onDeny,
}) => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onDeny();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onDeny]);

  return (
    <div
      data-gamepad-scope="modal"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#08060b]/85 p-4"
      onMouseDown={(e) => e.stopPropagation()}
    >
      <section className="rpg-window w-[520px] max-w-[96vw] max-h-[88vh] p-4 flex flex-col gap-3">
        <header className="flex items-center justify-between gap-3 border-b border-[#4d3c2b] pb-2.5 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlert size={18} className="text-[#e4ba67] shrink-0" />
            <h2 className="font-rpg-title text-[12px] text-[#fff5db] m-0 truncate">
              ALLOW CUSTOM SCRIPTS?
            </h2>
          </div>
          <button
            type="button"
            onClick={onDeny}
            data-gamepad-back="true"
            aria-label="Keep scripts disabled"
            className="rpg-btn w-8 h-8 flex items-center justify-center shrink-0"
          >
            <X size={16} />
          </button>
        </header>

        <div className="flex flex-col gap-2 text-[11px] text-[#efe2c6] leading-relaxed">
          <p className="m-0">
            <strong className="text-[#ffe9b3]">{gameName || 'This imported game'}</strong>{' '}
            includes custom JavaScript code. Only run scripts from sources you trust.
          </p>
          <div className="rpg-well p-2.5 max-h-[160px] overflow-y-auto flex flex-col gap-1">
            <span className="text-[9px] uppercase tracking-wider text-[#c7baaa]">
              Scripts ({scriptNames.length})
            </span>
            {scriptNames.map((name) => (
              <code key={name} className="text-[10px] text-[#e4ba67] break-all">
                {name}
              </code>
            ))}
          </div>
          <p className="m-0 text-[10px] text-[#c7baaa]">
            Nothing has executed yet. Keeping scripts disabled loads the game data without running
            custom code.
          </p>
        </div>

        <footer className="flex items-center justify-end gap-2 pt-1 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={onDeny}
            data-gamepad-default="true"
            className="rpg-btn px-3.5 py-2 text-[11px] whitespace-nowrap"
          >
            Keep Scripts Disabled
          </button>
          <button
            type="button"
            onClick={onAllow}
            className="rpg-btn rpg-btn-gold px-3.5 py-2 text-[11px] whitespace-nowrap"
          >
            Run Scripts
          </button>
        </footer>
      </section>
    </div>
  );
};
