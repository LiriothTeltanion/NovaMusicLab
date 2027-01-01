import { pickLanguage, type Lang } from '../../utils/i18n';

export interface SourceSteps {
  /** Key of `BrandIcon`. */
  brand: string;
  name: string;
  /** How long the service takes, as it says itself. */
  wait: string;
  waitNote: string;
  steps: string[];
  link?: { label: string; href: string };
}

interface SourceStepsCopy {
  title: string;
  body: string;
  ready: string;
  newTab: string;
  sources: SourceSteps[];
}

const SPOTIFY = 'https://www.spotify.com/account/privacy/';
const LASTFM = 'https://benjaminbenben.com/lastfm-to-csv/';
const TAKEOUT = 'https://takeout.google.com/';
const APPLE = 'https://privacy.apple.com/';
const LISTENBRAINZ = 'https://listenbrainz.org/settings/export/';

const COPY: Record<Lang, SourceStepsCopy> = {
  en: {
    title: 'Where does your music live?',
    body: 'Each service keeps your history and hands it over when you ask. Ask today and come back when the file arrives.',
    ready: 'I already have my file',
    newTab: 'opens in a new tab',
    sources: [
      {
        brand: 'spotify',
        name: 'Spotify',
        wait: 'Up to 30 days',
        waitNote: 'the limit Spotify gives for the extended history',
        steps: [
          'Open the privacy page of your account and go down to “Download your data”.',
          'Tick “Extended streaming history” and leave the rest off. “Account data” only covers the last year.',
          'Confirm the request from the email Spotify sends you.',
          'When the second email arrives, download the ZIP and drop it here as it is.',
        ],
        link: { label: 'Spotify privacy page', href: SPOTIFY },
      },
      {
        brand: 'lastfm',
        name: 'Last.fm',
        wait: 'No queue',
        waitNote: 'the file is made while you watch',
        steps: [
          'Last.fm has no download button of its own, so open this free community tool.',
          'Type your Last.fm user name and press “Fetch tracks”. Recent listening must be visible in your Last.fm privacy settings.',
          'Press “Save” and drop the CSV here.',
        ],
        link: { label: 'Last.fm to CSV', href: LASTFM },
      },
      {
        brand: 'youtubemusic',
        name: 'YouTube Music',
        wait: 'Often the same day',
        waitNote: 'Google says from minutes to a few days; the link lasts about a week',
        steps: [
          'Open Google Takeout and press “Deselect all”.',
          'Choose “YouTube and YouTube Music” and, inside it, keep only “history”.',
          'Under “Multiple formats”, change the history to JSON. HTML works too.',
          'Drop the ZIP here as it is.',
        ],
        link: { label: 'Google Takeout', href: TAKEOUT },
      },
      {
        brand: 'applemusic',
        name: 'Apple Music',
        wait: 'Up to 7 days',
        waitNote: 'Apple checks it is you; the download stays up for 14 days',
        steps: [
          'Sign in and choose “Request a copy of your data”.',
          'Tick “Apple Media Services information”.',
          'In the download, find “Apple Music Play Activity.csv” and drop it here.',
        ],
        link: { label: 'Apple data and privacy', href: APPLE },
      },
      {
        brand: 'listenbrainz',
        name: 'ListenBrainz',
        wait: 'Made in the background',
        waitNote: 'the page tells you when it is ready and keeps it for 30 days',
        steps: [
          'Open “Export data” in your ListenBrainz settings and ask for the export.',
          'When the page says it is ready, download the ZIP.',
          'Drop it here as it is. A single .jsonl month works too.',
        ],
        link: { label: 'ListenBrainz export', href: LISTENBRAINZ },
      },
      {
        brand: 'musicbee',
        name: 'MusicBee',
        wait: 'Ready now',
        waitNote: 'the file is already on your computer',
        steps: [
          'In MusicBee, turn on the iTunes-compatible XML export of your library.',
          'Close MusicBee so it refreshes the file, then drop the XML here.',
          'It adds your library beside the timeline. Its play counts are never mixed in.',
        ],
      },
    ],
  },
  es: {
    title: '¿Dónde vive tu música?',
    body: 'Cada servicio guarda tu historial y te lo entrega si lo pides. Pídelo hoy y vuelve cuando llegue el archivo.',
    ready: 'Ya tengo mi archivo',
    newTab: 'se abre en otra pestaña',
    sources: [
      {
        brand: 'spotify',
        name: 'Spotify',
        wait: 'Hasta 30 días',
        waitNote: 'el límite que da Spotify para el historial ampliado',
        steps: [
          'Abre la página de privacidad de tu cuenta y baja hasta la descarga de tus datos («Download your data»).',
          'Marca solo el historial ampliado («Extended streaming history»). Los datos de la cuenta («Account data») solo cubren el último año.',
          'Confirma la petición desde el correo que te manda Spotify.',
          'Cuando llegue el segundo correo, descarga el ZIP y suéltalo aquí tal como viene.',
        ],
        link: { label: 'Página de privacidad de Spotify', href: SPOTIFY },
      },
      {
        brand: 'lastfm',
        name: 'Last.fm',
        wait: 'Sin cola',
        waitNote: 'el archivo se crea mientras miras',
        steps: [
          'Last.fm no tiene botón de descarga propio, así que abre esta herramienta gratuita de la comunidad.',
          'Escribe tu usuario de Last.fm y pulsa «Fetch tracks». Tus escuchas recientes tienen que estar visibles en la privacidad de Last.fm.',
          'Pulsa «Save» y suelta el CSV aquí.',
        ],
        link: { label: 'Last.fm a CSV', href: LASTFM },
      },
      {
        brand: 'youtubemusic',
        name: 'YouTube Music',
        wait: 'A menudo el mismo día',
        waitNote: 'Google dice que de minutos a unos días; el enlace dura cerca de una semana',
        steps: [
          'Abre Google Takeout y quita todas las marcas («Deselect all»).',
          'Marca YouTube y YouTube Music y, dentro, deja solo el historial («history»).',
          'En los formatos («Multiple formats»), cambia el historial a JSON. HTML también sirve.',
          'Suelta el ZIP aquí tal como viene.',
        ],
        link: { label: 'Google Takeout', href: TAKEOUT },
      },
      {
        brand: 'applemusic',
        name: 'Apple Music',
        wait: 'Hasta 7 días',
        waitNote: 'Apple comprueba que eres tú; la descarga queda disponible 14 días',
        steps: [
          'Inicia sesión y pide una copia de tus datos («Request a copy of your data»).',
          'Marca la información de servicios multimedia («Apple Media Services information»).',
          'En la descarga, busca «Apple Music Play Activity.csv» y suéltalo aquí.',
        ],
        link: { label: 'Datos y privacidad de Apple', href: APPLE },
      },
      {
        brand: 'listenbrainz',
        name: 'ListenBrainz',
        wait: 'Se prepara en segundo plano',
        waitNote: 'la página avisa cuando está lista y la guarda 30 días',
        steps: [
          'Abre «Export data» en los ajustes de ListenBrainz y pide la exportación.',
          'Cuando la página diga que está lista, descarga el ZIP.',
          'Suéltalo aquí tal como viene. También sirve un mes suelto en .jsonl.',
        ],
        link: { label: 'Exportación de ListenBrainz', href: LISTENBRAINZ },
      },
      {
        brand: 'musicbee',
        name: 'MusicBee',
        wait: 'Al momento',
        waitNote: 'el archivo ya está en tu computador',
        steps: [
          'En MusicBee, activa la exportación XML de tu biblioteca compatible con iTunes.',
          'Cierra MusicBee para que actualice el archivo y suelta el XML aquí.',
          'Añade tu biblioteca junto a la línea de tiempo. Sus contadores nunca se mezclan.',
        ],
      },
    ],
  },
  he: {
    title: 'איפה המוזיקה שלך שמורה?',
    body: 'כל שירות שומר את ההיסטוריה שלך ומוסר אותה כשמבקשים. אפשר לבקש היום ולחזור כשהקובץ מגיע.',
    ready: 'הקובץ כבר אצלי',
    newTab: 'נפתח בכרטיסייה חדשה',
    sources: [
      {
        brand: 'spotify',
        name: 'Spotify',
        wait: 'עד 30 יום',
        waitNote: 'המועד ש-Spotify נותנת להיסטוריה המורחבת',
        steps: [
          'פותחים את עמוד הפרטיות של החשבון ויורדים אל "Download your data".',
          'מסמנים "Extended streaming history" ומשאירים את השאר לא מסומן. "Account data" מכסה רק את השנה האחרונה.',
          'מאשרים את הבקשה מתוך המייל ש-Spotify שולחת.',
          'כשמגיע המייל השני, מורידים את ה-ZIP ומשחררים אותו כאן כמו שהוא.',
        ],
        link: { label: 'עמוד הפרטיות של Spotify', href: SPOTIFY },
      },
      {
        brand: 'lastfm',
        name: 'Last.fm',
        wait: 'בלי תור',
        waitNote: 'הקובץ נוצר מול העיניים',
        steps: [
          'ל-Last.fm אין כפתור הורדה משלה, ולכן פותחים את הכלי הקהילתי החינמי הזה.',
          'מקלידים את שם המשתמש ב-Last.fm ולוחצים "Fetch tracks". ההאזנות האחרונות צריכות להיות גלויות בהגדרות הפרטיות של Last.fm.',
          'לוחצים "Save" ומשחררים כאן את ה-CSV.',
        ],
        link: { label: 'Last.fm ל-CSV', href: LASTFM },
      },
      {
        brand: 'youtubemusic',
        name: 'YouTube Music',
        wait: 'לרוב באותו היום',
        waitNote: 'לפי Google, מכמה דקות עד כמה ימים; הקישור תקף כשבוע',
        steps: [
          'פותחים את Google Takeout ומבטלים את כל הסימונים ("Deselect all").',
          'מסמנים את YouTube ו-YouTube Music ובתוכו משאירים רק את ההיסטוריה ("history").',
          'בבחירת הפורמטים ("Multiple formats") משנים את ההיסטוריה ל-JSON. גם HTML מתאים.',
          'משחררים כאן את ה-ZIP כמו שהוא.',
        ],
        link: { label: 'Google Takeout', href: TAKEOUT },
      },
      {
        brand: 'applemusic',
        name: 'Apple Music',
        wait: 'עד 7 ימים',
        waitNote: 'Apple מוודאת שזה חשבונך; ההורדה זמינה 14 יום',
        steps: [
          'מתחברים ומבקשים עותק של הנתונים ("Request a copy of your data").',
          'מסמנים "Apple Media Services information".',
          'בתוך ההורדה מוצאים את "Apple Music Play Activity.csv" ומשחררים אותו כאן.',
        ],
        link: { label: 'נתונים ופרטיות ב-Apple', href: APPLE },
      },
      {
        brand: 'listenbrainz',
        name: 'ListenBrainz',
        wait: 'מוכן ברקע',
        waitNote: 'העמוד מודיע כשהייצוא מוכן ושומר אותו 30 יום',
        steps: [
          'פותחים "Export data" בהגדרות ListenBrainz ומבקשים את הייצוא.',
          'כשהעמוד מודיע שהוא מוכן, מורידים את ה-ZIP.',
          'משחררים אותו כאן כמו שהוא. גם חודש בודד בקובץ ‎.jsonl מתאים.',
        ],
        link: { label: 'הייצוא של ListenBrainz', href: LISTENBRAINZ },
      },
      {
        brand: 'musicbee',
        name: 'MusicBee',
        wait: 'מיד',
        waitNote: 'הקובץ כבר נמצא במחשב שלך',
        steps: [
          'ב-MusicBee מפעילים את ייצוא הספרייה ל-XML תואם iTunes.',
          'סוגרים את MusicBee כדי שהקובץ יתעדכן, ואז משחררים כאן את ה-XML.',
          'הספרייה מתווספת לצד ציר הזמן. מוני ההשמעה שלה אף פעם לא מתערבבים.',
        ],
      },
    ],
  },
};

export function sourceStepsCopy(lang: Lang): SourceStepsCopy {
  return pickLanguage(lang, COPY);
}
