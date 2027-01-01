import type { SavedCharacterAppearance } from './characterCreator';
import type { StoryFlagValue, StoryTriggerKind } from './storyScenes';

export interface OpenCreatorRequest {
  rigId?: string;
  initial?: SavedCharacterAppearance | null;
  allowCancel?: boolean;
  confirmLabel?: string;
  title?: string;
  subtitle?: string;
  onComplete?: (appearance: SavedCharacterAppearance) => void;
  onCancel?: () => void;
}

export interface StoryTriggerPayload {
  kind: StoryTriggerKind;
  target?: string;
  value?: StoryFlagValue;
  message?: string;
}

export interface PlayStoryRequest {
  sceneId: string;
  flags?: Record<string, StoryFlagValue>;
  onTrigger?: (trigger: StoryTriggerPayload) => void;
  onComplete?: (finalFlags: Record<string, StoryFlagValue>, skipped: boolean) => void;
}

interface OverlayListener {
  onOpenCreator?: (req: OpenCreatorRequest) => void;
  onCloseCreator?: () => void;
  onPlayStory?: (req: PlayStoryRequest) => void;
  onStopStory?: () => void;
}

let activeListener: OverlayListener | null = null;
let storyPlayingFlag = false;

export const runtimeOverlays = {
  setListener(listener: OverlayListener | null): void {
    activeListener = listener;
  },
  setStoryPlaying(playing: boolean): void {
    storyPlayingFlag = playing;
  },
  isStoryPlaying(): boolean {
    return storyPlayingFlag;
  },
  openCreator(req: OpenCreatorRequest): boolean {
    if (!activeListener?.onOpenCreator) return false;
    activeListener.onOpenCreator(req);
    return true;
  },
  closeCreator(): void {
    activeListener?.onCloseCreator?.();
  },
  playStory(req: PlayStoryRequest): boolean {
    if (!activeListener?.onPlayStory) return false;
    storyPlayingFlag = true;
    activeListener.onPlayStory(req);
    return true;
  },
  stopStory(): void {
    storyPlayingFlag = false;
    activeListener?.onStopStory?.();
  },
};
