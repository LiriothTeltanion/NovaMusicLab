import { describe, expect, it } from 'vitest';
import compiled from '../../data/music_dna_compiled.json';
import { buildEmotionalMapEngineProfile, type EmotionalMoodKey } from '../../engines/emotionalEngine';
import { classifyMoodKey, type EmotionalAxis } from '../../engines/moodCore';
import { getOfflineArtistSourceText } from '../../utils/offlineArtistKnowledge';
import { MOOD_WORDS, readMoodEvidence } from './moodRule';

const axis = (extra: Partial<EmotionalAxis>): EmotionalAxis => ({
  energy: 50, valence: 50, nostalgia: 50, catharsis: 50, focus: 50, darkness: 50, ...extra,
});

describe('why an artist hangs in its constellation', () => {
  it('uses the same words as the mood rules', () => {
    for (const [moodKey, words] of Object.entries(MOOD_WORDS)) {
      const reading = axis({ nostalgia: 60, darkness: moodKey === 'rebeldia' ? 80 : 40 });
      for (const word of words) expect(classifyMoodKey(reading, word), word).toBe(moodKey);
    }
  });

  it('only says "no word decided it" when the rules really fell back on the balance', () => {
    const artists = compiled.top_artists as Parameters<typeof buildEmotionalMapEngineProfile>[0];
    const found = { word: 0, balance: 0 };
    for (const profile of buildEmotionalMapEngineProfile(artists, 100).artists) {
      const notes = getOfflineArtistSourceText(profile.artist.name);
      const evidence = readMoodEvidence(profile.moodKey, profile.artist.genre, profile.artist.name, notes);
      if (evidence.where === 'balance') {
        found.balance += 1;
        expect(classifyMoodKey(profile.axis, ''), profile.artist.name).toBe(profile.moodKey);
      } else {
        found.word += 1;
        expect(evidence.word, profile.artist.name).toBeTruthy();
      }
    }
    expect(found.word).toBeGreaterThan(40);
  });

  it('prefers the genre label, then the name, then the notes, and quotes whole words', () => {
    const mood: EmotionalMoodKey = 'futurismo';
    expect(readMoodEvidence(mood, 'Darksynth / Metal', 'Carpenter Brut', 'a wave')).toEqual({ word: 'Darksynth', where: 'genre' });
    expect(readMoodEvidence(mood, 'Rock', 'Future Islands', 'synth')).toEqual({ word: 'Future', where: 'name' });
    expect(readMoodEvidence(mood, 'Rock', 'Someone', 'They play Synth-Pop.')).toEqual({ word: 'Synth-Pop', where: 'notes' });
    expect(readMoodEvidence(mood, 'Rock', 'Someone', 'Nothing here')).toEqual({ word: null, where: 'balance' });
    expect(readMoodEvidence('calma', 'Ambient', 'Someone', '')).toEqual({ word: null, where: 'balance' });
  });
});
