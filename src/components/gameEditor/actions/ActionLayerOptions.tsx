import React from 'react';

interface ActionLayerOptionsProps {
  onResetDefaults: () => void;
}

export const ActionLayerOptions: React.FC<ActionLayerOptionsProps> = ({ onResetDefaults }) => (
  <div className="rpg-well p-1.5 flex flex-col gap-1.5 text-[8px] text-[#d4c3a2]">
    <p className="m-0 text-[#c7baaa] leading-relaxed">
      Game rules
    </p>
    <button
      type="button"
      onClick={onResetDefaults}
      className="rpg-btn self-start px-2 py-1 text-[8px]"
    >
      Reset rules
    </button>
  </div>
);
