import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
} from 'expo-audio';

let player: AudioPlayer | null = null;

/**
 * The soft chime for "Time's up". It mixes with whatever else is playing
 * (music, a podcast) instead of stopping it, and quietly does nothing if
 * audio can't start: the haptic and the on-screen message still tell you.
 */
export async function playChime() {
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'mixWithOthers',
    });
    player ??= createAudioPlayer(require('../assets/sounds/chime.wav'));
    await player.seekTo(0);
    player.play();
  } catch {
    // Sound is a garnish.
  }
}
