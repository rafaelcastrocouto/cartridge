import React, { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { DEFAULT_MENU_PARTICLE_EMITTER, getParticleTargetKey } from '../app/particles';
import { ResolvedUiTheme } from '../app/keybindings';
import { getSpriteDataUrl } from '../app/sprites';
import { resolveUiElementOverride } from '../app/uiDomRuntime';
import { findDomElementById, UiScreenNodeDef } from '../app/uiFlow';
import { APP_VERSION } from '../app/version';
import { CustomUiElements } from './CustomUiElements';
import { ParticleCanvasOverlay } from './ParticleCanvasOverlay';

interface StartMenuProps {
  screenNode?: UiScreenNodeDef;
  showTitleBanner?: boolean;
  uiTheme?: ResolvedUiTheme;
  onToggleUiTheme?: () => void;
  onNewGame: () => void;
  onLoadGame: () => void;
  onOpenEditor: () => void;
  onOpenOptions: () => void;
  onQuickPlay: () => void;
}

const DEFAULT_WYSIWYG_TITLE_CLASS =
  'font-rpg-title text-[36px] tracking-[3px] text-[#ffe9b3] m-0 drop-shadow-[0_3px_2px_rgba(12,9,16,0.95)]';

const PixelHandCursor: React.FC = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 16 12"
    className="start-menu-crt-hand"
    shapeRendering="crispEdges"
  >
    <path
      fill="#1b0d09"
      d="M5 1h6v2h4v3h-4v1h1v3h-1v1H4V9H2V4h3V1z"
    />
    <path
      fill="#ffdca8"
      d="M6 2h4v1H6V2zM3 5h11v1H9v1h1v2H9v1H5V9H3V5z"
    />
    <path
      fill="#fff5dd"
      d="M6 3h4v1H6V3zM4 5h9v1H4V5z"
    />
    <path
      fill="#e59d65"
      d="M5 8h4v1H5V8zM4 7h4v1H4V7z"
    />
  </svg>
);

const PixelSparkle: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 7 7"
    className={`start-menu-crt-sparkle ${className}`}
    shapeRendering="crispEdges"
  >
    <rect x="3" y="0" width="1" height="7" fill="#ffe699" />
    <rect x="0" y="3" width="7" height="1" fill="#ffe699" />
    <rect x="3" y="3" width="1" height="1" fill="#fffaf0" />
  </svg>
);

export const StartMenu: React.FC<StartMenuProps> = ({
  screenNode,
  showTitleBanner = true,
  uiTheme = 'dark',
  onToggleUiTheme,
  onNewGame,
  onLoadGame,
  onOpenEditor,
  onOpenOptions,
  onQuickPlay,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);

  const windowEl = resolveUiElementOverride(screenNode, 'el_start_window', {
    className:
      'start-menu-tv-screen flex flex-col items-center justify-center text-center overflow-hidden',
  });
  const githubEl = resolveUiElementOverride(screenNode, 'el_start_github', {
    className: 'start-menu-utility-btn p-1.5 inline-flex items-center justify-center',
    spriteKey: 'ui_icon_github',
  });
  const discordEl = resolveUiElementOverride(screenNode, 'el_start_discord', {
    className: 'start-menu-utility-btn p-1.5 inline-flex items-center justify-center',
    spriteKey: 'ui_icon_discord',
  });
  const rawTitleDef = screenNode?.elements
    ? findDomElementById(screenNode.elements, 'el_start_title')
    : null;
  const titleEl = resolveUiElementOverride(screenNode, 'el_start_title', {
    className: DEFAULT_WYSIWYG_TITLE_CLASS,
    text: 'CARTRIDGE',
  });
  const useCustomTitleRender =
    Boolean(rawTitleDef) &&
    (titleEl.text !== 'CARTRIDGE' || titleEl.className !== DEFAULT_WYSIWYG_TITLE_CLASS);

  const newGameBtn = resolveUiElementOverride(screenNode, 'el_start_btn_new_game', {
    className: 'start-menu-crt-btn',
    text: 'New Game',
    signal: 'new_game_pressed',
    defaultAction: onNewGame,
  });
  const quickPlayBtn = resolveUiElementOverride(screenNode, 'el_start_btn_quick_play', {
    className: 'start-menu-crt-btn',
    text: 'Random Game',
    signal: 'quick_play_pressed',
    defaultAction: onQuickPlay,
  });
  const loadGameBtn = resolveUiElementOverride(screenNode, 'el_start_btn_load_game', {
    className: 'start-menu-crt-btn',
    text: 'Load Game',
    signal: 'load_game_pressed',
    defaultAction: onLoadGame,
  });
  const EditorBtn = resolveUiElementOverride(screenNode, 'el_start_btn_editor', {
    className: 'start-menu-crt-btn',
    text: 'Editor',
    signal: 'editor_pressed',
    defaultAction: onOpenEditor,
  });
  const optionsBtn = resolveUiElementOverride(screenNode, 'el_start_btn_options', {
    className: 'start-menu-crt-btn',
    text: 'Options',
    signal: 'options_pressed',
    defaultAction: onOpenOptions,
  });

  const menuActions = [
    { key: 'new_game', btn: newGameBtn, isDefault: true },
    { key: 'quick_play', btn: quickPlayBtn, isDefault: false },
    { key: 'load_game', btn: loadGameBtn, isDefault: false },
    { key: 'editor', btn: EditorBtn, isDefault: false },
    { key: 'options', btn: optionsBtn, isDefault: false },
  ];

  const githubIconUrl = getSpriteDataUrl(githubEl.spriteKey ?? 'ui_icon_github');
  const discordIconUrl = getSpriteDataUrl(discordEl.spriteKey ?? 'ui_icon_discord');

  const screenEmitter = screenNode?.particleEmitter ?? DEFAULT_MENU_PARTICLE_EMITTER;
  const screenEmitterKey = getParticleTargetKey('uiScreen', screenNode?.id ?? 'start_menu');

  return (
    <div className="fixed inset-0 z-20 overflow-hidden pointer-events-none">
      <ParticleCanvasOverlay
        config={screenEmitter}
        targetKey={screenEmitterKey}
        prewarm
        className="z-0 opacity-50"
      />

      {/* Quiet utility controls placed outside the CRT TV bezel */}
      <div className="fixed top-3 right-3 z-30 flex items-center gap-2 pointer-events-auto">
        {onToggleUiTheme && (
          <button
            type="button"
            onClick={onToggleUiTheme}
            data-gamepad-focusable="true"
            aria-label={uiTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={uiTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="start-menu-utility-btn p-1.5 inline-flex items-center justify-center"
          >
            {uiTheme === 'dark' ? (
              <Sun className="w-4 h-4 sm:w-4 sm:h-4" />
            ) : (
              <Moon className="w-4 h-4 sm:w-4 sm:h-4" />
            )}
          </button>
        )}
        {githubEl.visible && (
          <a
            href="https://github.com/rafaelcastrocouto/cartridge"
            target="_blank"
            rel="noopener noreferrer"
            data-gamepad-focusable="true"
            aria-label="GitHub repository"
            title="GitHub"
            className={githubEl.className}
          >
            {githubIconUrl ? (
              <img
                src={githubIconUrl}
                alt="GitHub"
                className="pixel-img w-4 h-4"
              />
            ) : (
              <span className="w-4 h-4" aria-hidden="true" />
            )}
          </a>
        )}
        {discordEl.visible && (
          <a
            href="https://discord.gg/a4TwjAR"
            target="_blank"
            rel="noopener noreferrer"
            data-gamepad-focusable="true"
            aria-label="Discord community"
            title="Discord"
            className={discordEl.className}
          >
            {discordIconUrl ? (
              <img
                src={discordIconUrl}
                alt="Discord"
                className="pixel-img w-4 h-4"
              />
            ) : (
              <span className="w-4 h-4" aria-hidden="true" />
            )}
          </a>
        )}
      </div>

      {/* Aspect-locked stage matching the 16:9 object-cover background artwork */}
      <div className="start-menu-cover-stage z-10">
        <section
          data-gamepad-scope="screen"
          className={windowEl.className}
        >
          <div className="start-menu-crt-scanlines" aria-hidden="true" />

          {showTitleBanner && titleEl.visible && (
            <div className="start-menu-crt-logo-wrap">
              <PixelSparkle className="start-menu-crt-sparkle-tl" />
              <PixelSparkle className="start-menu-crt-sparkle-tr" />
              <PixelSparkle className="start-menu-crt-sparkle-bl" />
              <PixelSparkle className="start-menu-crt-sparkle-br" />
              {useCustomTitleRender ? (
                <h1 className={titleEl.className}>{titleEl.text}</h1>
              ) : (
                <h1 className="start-menu-crt-title" aria-label="CARTRIDGE">
                  <span className="start-menu-crt-title-shadow" aria-hidden="true">
                    CARTRIDGE
                  </span>
                  <span className="start-menu-crt-title-border" aria-hidden="true">
                    CARTRIDGE
                  </span>
                  <span className="start-menu-crt-title-fill" aria-hidden="true">
                    CARTRIDGE
                  </span>
                </h1>
              )}
            </div>
          )}

          {/* Vertical CRT TV menu */}
          <div className="start-menu-crt-actions">
            {menuActions.map(({ key, btn, isDefault }, idx) => {
              if (!btn.visible) return null;
              const isActive = activeIndex === idx;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={btn.onClick}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onFocus={() => setActiveIndex(idx)}
                  data-gamepad-default={isDefault ? 'true' : undefined}
                  data-gamepad-start={isDefault ? 'true' : undefined}
                  data-active={isActive ? 'true' : 'false'}
                  className="start-menu-crt-btn"
                >
                  <span className="start-menu-crt-cursor-slot" aria-hidden="true">
                    {isActive && (
                      <>
                        <PixelHandCursor />
                        <span className="start-menu-crt-arrow">▸</span>
                      </>
                    )}
                  </span>
                  <span className="start-menu-crt-label">{btn.text}</span>
                  <span className="start-menu-crt-cursor-spacer" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <CustomUiElements screen={screenNode} />
        </section>
      </div>

      <span
        aria-label={`Version ${APP_VERSION}`}
        className="pointer-events-none select-none fixed bottom-2 right-3 z-20 text-[10px] tracking-wider text-[#efe2c6]/60 drop-shadow-[0_1px_2px_rgba(12,9,16,0.9)]"
      >
        v{APP_VERSION}
      </span>
    </div>
  );
};
