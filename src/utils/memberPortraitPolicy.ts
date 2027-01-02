// Commons metadata audit 2027-01-01: 16 identity conflicts, 4 missing files.
// Quarantine the attribution, not the name. A new source remains eligible.
const rejected = new Map<string, string>(Object.entries({
  "daniel tracy": "Deafheaven @ A Colossal Weekend 2017 15.jpg",
  "george clarke": "Deafheaven @ A Colossal Weekend 2017 26.jpg",
  "johnny franck": "Johnny Franck 2012.png",
  "winterhalter": "Alcest Hellfest 2024 07.jpg",
  "adam hicks": "Adam Hicks.jpg",
  "aloha": "Flowers arranged to ALOHA, Hilo, Hawaii.JPG",
  "anders wikström": "AndersWikstrom.jpg",
  "billy hamilton": "Billy Hamilton (28938150307).jpg",
  "chris roberts": "Chris Roberts 2 cropped.jpg",
  "crash": "2008 UCI World Track Cycling Championships a crash (cropped).jpg",
  "james woolley": "Turret Clock by James Woolley 1726.jpg",
  "jamie’s elsewhere": "Jamies elsewhere logo.jpg",
  "jason mays": "Biologist Jason Mays searches for noonday globe snails (47760625342).jpg",
  "jimmy jay": "James Jay 1905.jpg",
  "joakim larsson": "Joakim Larsson 01.jpg",
  "jordan fish": "Jordan Fisher 2016.jpg",
  "kevin mcmahon": "Kevin McMahon Conductor.jpg",
  "sean price": "Sean Price at the Come Up Show 2013.jpg",
  "simon lorenz": "SimonLorenz.jpg",
  "tension": "Tension —bottom.jpg"
}));

export function rejectMemberPortrait(name: string, url?: string | null): boolean {
  const file = rejected.get(name.normalize('NFC').trim().toLowerCase());
  if (!file || !url) return false;
  try {
    const parts = decodeURIComponent(new URL(url).pathname).normalize('NFC').replace(/_/g, ' ').split('/');
    return parts.includes(file);
  } catch {
    return true;
  }
}
