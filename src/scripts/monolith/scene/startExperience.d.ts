import type { MonolithAudio } from "../monolith-audio";
import type { MonolithThemePalette } from "../theme-palette";

export interface SceneTelemetryLabels {
  signalIdle: string;
  signalActive: string;
  gravNominal: string;
  gravSuspended: string;
}

export interface SceneControls {
  seek: (value: number) => void;
  selectFrequency: (value: number) => void;
}

export interface StartExperienceOptions {
  element: HTMLElement;
  context: WebGL2RenderingContext;
  audio: MonolithAudio;
  signal: AbortSignal;
  reducedMotion: boolean;
  palette: MonolithThemePalette;
  labels: SceneTelemetryLabels;
  whenCrossed: Promise<void>;
  whenVisible: Promise<void>;
  onProgress: (value: number) => void;
  onReady: (controls: SceneControls) => void;
  onNavigation: (state: {
    approached: boolean;
    rift: boolean;
    outro: boolean;
  }) => void;
  onFailure: (error: unknown) => void;
}

export function startExperience(options: StartExperienceOptions): Promise<void>;
