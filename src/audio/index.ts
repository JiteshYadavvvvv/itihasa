export * from './SpatialAudioDirector';

export interface AudioConfig {
  enabled: boolean;
  masterVolume: number;
}

export const DEFAULT_AUDIO_CONFIG: AudioConfig = {
  enabled: false,
  masterVolume: 0.55,
};
