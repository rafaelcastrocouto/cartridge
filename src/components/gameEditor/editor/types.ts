import { SpriteCollectionManifest } from '../../../app/atlas';
import { GameData } from '../../../app/constants';
import { ResolvedUiTheme } from '../../../app/keybindings';
import { SelectedMapEntity } from '../types';
import { EditorSnapshot } from '../types';

export interface GameEditorMenuProps {
  uiTheme?: ResolvedUiTheme;
  onToggleUiTheme?: () => void;
  onBack: () => void;
  onTestMap: (mapData: GameData) => void;
  onSavedMap?: (savedMap: GameData) => void;
  onMapNameChange?: (gameName: string) => void;
  initialMap?: GameData | null;
}

export interface ImageUndoEntry {
  spriteKey: string;
  selectedSpriteKeys?: string[];
  customSprites: Record<string, string>;
}

export interface AtlasUndoEntry {
  manifest: SpriteCollectionManifest;
  customSprites: Record<string, string>;
  selectedSpriteKey: string;
  selectedSpriteKeys?: string[];
}

export interface ObjectDragState {
  startX: number;
  startY: number;
  entities: SelectedMapEntity[];
  initialSnapshot: EditorSnapshot;
  initialBaseMap: GameData;
  moved: boolean;
}
