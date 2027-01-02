/** Fixed texts of the room. Sentences built from a reading live in `audioLabWords.ts`. */
import type { Lang } from '../../utils/i18n';
import type { ListenErrorCode, ListenWork } from './listenClient';

export type AudioFileError = 'unsupported' | 'too-large' | 'metadata';

export interface AudioLabCopy {
  title: string;
  intro: string;
  choose: string;
  demo: string;
  drop: string;
  accepted: string;
  formats: string;
  privacyTitle: string;
  privacyBody: string;
  rightsNote: string;
  boundaryTitle: string;
  boundaryBody: string;
  plannedTitle: string;
  planned: string[];
  notRun: string;
  fileErrors: Record<AudioFileError, string>;

  progress: string;
  cancel: string;
  work: Record<ListenWork, string>;
  failures: Record<Exclude<ListenErrorCode, 'too-long'>, string>;
  tooLong: (length: string, limit: string) => string;
  demoName: string;
  demoTruth: (bpm: string, key: string) => string;

  play: string;
  pause: string;
  another: string;
  clear: string;
  position: string;
  positionOf: (at: string, total: string) => string;
  recordCaption: (secondsPerTurn: string, rpm: string) => string;
  recordHint: string;
  tapeCaption: string;
  finished: string;

  tempo: string;
  key: string;
  loudness: string;
  loudnessCaption: string;
  streamingLevel: string;
  average: string;
  range: string;
  truePeak: string;
  stereo: string;
  scopeCaption: string;
  correlationHelp: string;
  balance: string;
  notesCaption: string;

  tableTitle: string;
  tableStereo: string;
  tableReading: string;
  tableValue: string;
  tableCertainty: string;
  noValue: string;

  compareTitle: string;
  compareBody: string;
  compareChoose: string;
  compareDemo: string;
  compareClear: string;
  compareMeasure: string;
  compareThis: string;
  compareOther: string;
  compareDifference: string;
  compareBalance: string;

  trustTitle: string;
  trust: string[];

  fileTitle: string;
  fileName: string;
  format: string;
  size: string;
  duration: string;
  durationPending: string;
  preview: string;
  channels: string;
  sampleRate: string;
  rpm: string;
  unplayable: string;
  folded: string;
  resampled: string;
}

export const AUDIO_LAB_COPY: Record<Lang, AudioLabCopy> = {
  en: {
    title: 'Inspect a local audio file',
    intro:
      'Drop a song and read its tempo, key, loudness, stereo image and spectrum, with how sure the reading is of each one. It does not claim to detect genre or emotion.',
    choose: 'Choose audio',
    demo: 'Try a synthetic track',
    drop: 'Or drop the file anywhere on this page.',
    accepted: 'Audio files up to 100 MB',
    formats: 'WAV, MP3, M4A, FLAC, Ogg and Opus, as long as your browser can play them.',
    privacyTitle: 'Local and temporary',
    privacyBody:
      'The file is not uploaded or saved by Nova: it is decoded and measured inside this browser. Its temporary preview URL is released when you clear it or leave this room.',
    rightsNote: 'Use audio you own or have permission to inspect.',
    boundaryTitle: 'No audio has been analyzed',
    boundaryBody:
      'Nothing is measured until you choose a file or try the synthetic track. When a sound cannot support a reading, the room says so instead of guessing.',
    plannedTitle: 'What you will read',
    planned: ['Tempo and beat', 'Key and notes', 'Loudness and dynamics', 'Stereo and spectrum'],
    notRun: 'Not run',
    fileErrors: {
      unsupported: 'Choose a recognized audio file. Documents, archives and video files are not accepted.',
      'too-large': 'This file is larger than the 100 MB safety limit.',
      metadata: 'The browser could not read this file’s audio metadata. No analysis was attempted.',
    },

    progress: 'Progress of the analysis',
    cancel: 'Cancel',
    work: {
      opening: 'Opening the file',
      reading: 'Reading the file',
      decoding: 'Your browser is decoding the file',
      composing: 'Writing the synthetic track',
      peaks: 'Looking for the peaks',
      loudness: 'Measuring the loudness',
      stereo: 'Comparing left and right',
      rhythm: 'Looking for the beat',
      key: 'Listening for the key',
      picture: 'Cutting the record',
    },
    failures: {
      protected: 'This file is protected (DRM). The browser cannot open its audio, and Nova does not try to get around the protection.',
      unsupported:
        'Your browser could not decode this file. It may be damaged, or in a format this browser does not play. WAV, MP3 and FLAC work almost everywhere.',
      'too-short': 'This file lasts less than half a second. There is not enough sound to measure.',
      silent: 'The file opened, but it is silent from start to end.',
      failed: 'The analysis stopped with an error and nothing was saved. Try again, or try another file.',
      'no-worker': 'This browser cannot run the analysis in the background, so nothing was measured. You can still play the file here.',
    },
    tooLong: (length, limit) =>
      `This file lasts ${length}. In this format the room can hold about ${limit} on this device. A shorter part of it will work.`,
    demoName: 'Synthetic track',
    demoTruth: (bpm, key) =>
      `This piece was written in code at ${bpm} beats per minute in ${key}, so you can check the reading against the truth. The analysis does not get that hint.`,

    play: 'Play',
    pause: 'Pause',
    another: 'Choose another',
    clear: 'Clear file',
    position: 'Position in the song',
    positionOf: (at, total) => `${at} of ${total}`,
    recordCaption: (seconds, rpm) =>
      `This record is cut from the song itself. Each turn holds ${seconds} of music, at ${rpm} rpm. Deep blue is bass, the lightest lines are treble and the dark rings are silence.`,
    recordHint: 'Point at a groove to drop the needle there.',
    tapeCaption:
      'The whole song from left to right. Low notes at the bottom, high notes on top, and the brighter the louder. Under it, the waveform: left channel upwards, right channel downwards.',
    finished: 'Analysis finished.',

    tempo: 'Tempo',
    key: 'Key',
    loudness: 'Loudness',
    loudnessCaption: 'Loudness over the song, in LUFS, averaged over 3 seconds.',
    streamingLevel: 'Common streaming level',
    average: 'Average',
    range: 'Range',
    truePeak: 'True peak',
    stereo: 'Stereo',
    scopeCaption: 'The oscilloscope draws both channels at once. Mono is a vertical line; the wider the cloud, the wider the stereo.',
    correlationHelp: '+1 is the same sound on both sides, 0 is as wide as it gets, and below 0 the sides start to cancel each other.',
    balance: 'Where the energy is',
    notesCaption: 'How much each note sounds. The notes of the scale are the lit ones.',

    tableTitle: 'Rhythm, notes and loudness, in numbers',
    tableStereo: 'Stereo and spectrum, in numbers',
    tableReading: 'Reading',
    tableValue: 'Value',
    tableCertainty: 'How sure',
    noValue: 'No value',

    compareTitle: 'Put another track beside it',
    compareBody: 'Choose a reference, a finished song you like, and read the differences between the two.',
    compareChoose: 'Choose a reference',
    compareDemo: 'Use the synthetic track',
    compareClear: 'Remove the reference',
    compareMeasure: 'Measure',
    compareThis: 'This track',
    compareOther: 'Reference',
    compareDifference: 'Difference',
    compareBalance: 'Spectrum against the reference, with both at the same loudness',

    trustTitle: 'How far to trust it',
    trust: [
      'Loudness and true peak follow the broadcast standards (ITU-R BS.1770 and EBU R128) and are measured on every sample.',
      'Tempo is an estimate. On 45 mixes whose project tempo is known, the 37 readings marked firm or likely were right. Of the 8 marked as a guess, 4 were right and 4 came out at double the real tempo.',
      'Key is the weakest reading, and it is wrong often. On 40 songs and takes that already carried a key label, it agreed with the label 12 times, disagreed 12 times and could not decide 16 times. It only knows major and minor, and gives one key for the whole song.',
    ],

    fileTitle: 'Selected local file',
    fileName: 'File',
    format: 'Format',
    size: 'Size',
    duration: 'Duration',
    durationPending: 'Reading metadata…',
    preview: 'Local audio preview',
    channels: 'Channels',
    sampleRate: 'Sample rate',
    rpm: 'rpm',
    unplayable: 'This browser could measure the file but cannot play it.',
    folded: 'The surround channels were folded to stereo before measuring.',
    resampled: 'The browser changed the sample rate to open this file, so the peaks can differ slightly from the original.',
  },
  es: {
    title: 'Inspecciona un audio local',
    intro:
      'Suelta una canción y lee su tempo, su tonalidad, su sonoridad, su imagen estéreo y su espectro, con la seguridad que tiene la lectura en cada dato. No afirma detectar género ni emoción.',
    choose: 'Elegir audio',
    demo: 'Probar una pista sintética',
    drop: 'O suelta el archivo en cualquier parte de esta página.',
    accepted: 'Audios de hasta 100 MB',
    formats: 'WAV, MP3, M4A, FLAC, Ogg y Opus, siempre que tu navegador pueda reproducirlos.',
    privacyTitle: 'Local y temporal',
    privacyBody:
      'Nova no sube ni guarda el archivo: se descodifica y se mide dentro de este navegador. La URL temporal de preescucha se elimina al limpiar el archivo o salir de esta sala.',
    rightsNote: 'Usa audio propio o que tengas permiso para inspeccionar.',
    boundaryTitle: 'No se ha analizado el audio',
    boundaryBody:
      'No se mide nada hasta que elijas un archivo o pruebes la pista sintética. Cuando un sonido no permite una lectura fiable, la sala lo dice en vez de adivinar.',
    plannedTitle: 'Lo que vas a leer',
    planned: ['Tempo y pulso', 'Tonalidad y notas', 'Sonoridad y dinámica', 'Estéreo y espectro'],
    notRun: 'No ejecutado',
    fileErrors: {
      unsupported: 'Elige un archivo de audio reconocido. No se aceptan documentos, archivos comprimidos ni video.',
      'too-large': 'Este archivo supera el límite de seguridad de 100 MB.',
      metadata: 'El navegador no pudo leer los metadatos de audio. No se intentó ningún análisis.',
    },

    progress: 'Progreso del análisis',
    cancel: 'Cancelar',
    work: {
      opening: 'Abriendo el archivo',
      reading: 'Leyendo el archivo',
      decoding: 'Tu navegador está descodificando el archivo',
      composing: 'Escribiendo la pista sintética',
      peaks: 'Buscando los picos',
      loudness: 'Midiendo la sonoridad',
      stereo: 'Comparando izquierda y derecha',
      rhythm: 'Buscando el pulso',
      key: 'Escuchando la tonalidad',
      picture: 'Cortando el disco',
    },
    failures: {
      protected: 'Este archivo está protegido (DRM). El navegador no puede abrir su audio y Nova no intenta saltarse la protección.',
      unsupported:
        'Tu navegador no pudo descodificar este archivo. Puede estar dañado o en un formato que este navegador no reproduce. WAV, MP3 y FLAC funcionan en casi todos.',
      'too-short': 'Este archivo dura menos de medio segundo. No hay sonido suficiente para medir.',
      silent: 'El archivo se abrió, pero es silencio de principio a fin.',
      failed: 'El análisis se detuvo por un error y no se guardó nada. Prueba otra vez o con otro archivo.',
      'no-worker': 'Este navegador no puede analizar en segundo plano, así que no se midió nada. Aun así puedes reproducir el archivo aquí.',
    },
    tooLong: (length, limit) =>
      `Este archivo dura ${length}. En este formato la sala admite unos ${limit} en este dispositivo. Con un fragmento más corto sí funciona.`,
    demoName: 'Pista sintética',
    demoTruth: (bpm, key) =>
      `Esta pieza se escribió en código a ${bpm} pulsos por minuto y en ${key}, para que puedas comparar la lectura con la verdad. El análisis no recibe esa pista.`,

    play: 'Reproducir',
    pause: 'Pausar',
    another: 'Elegir otro',
    clear: 'Limpiar archivo',
    position: 'Posición en la canción',
    positionOf: (at, total) => `${at} de ${total}`,
    recordCaption: (seconds, rpm) =>
      `Este disco está cortado con la propia canción. Cada vuelta guarda ${seconds} de música, a ${rpm} rpm. El azul profundo son los graves, las líneas más claras los agudos y los anillos oscuros el silencio.`,
    recordHint: 'Señala un surco para dejar caer la aguja ahí.',
    tapeCaption:
      'La canción entera de izquierda a derecha. Abajo las notas graves, arriba las agudas, y cuanto más brillante, más fuerte. Debajo, la onda: el canal izquierdo hacia arriba y el derecho hacia abajo.',
    finished: 'Análisis terminado.',

    tempo: 'Tempo',
    key: 'Tonalidad',
    loudness: 'Sonoridad',
    loudnessCaption: 'Sonoridad a lo largo de la canción, en LUFS, promediada cada 3 segundos.',
    streamingLevel: 'Nivel habitual del streaming',
    average: 'Media',
    range: 'Rango',
    truePeak: 'Pico real',
    stereo: 'Estéreo',
    scopeCaption: 'El osciloscopio dibuja los dos canales a la vez. El mono es una línea vertical; cuanto más ancha la nube, más abierto el estéreo.',
    correlationHelp: '+1 es el mismo sonido a los dos lados, 0 es lo más abierto posible y por debajo de 0 los lados empiezan a anularse.',
    balance: 'Dónde está la energía',
    notesCaption: 'Cuánto suena cada nota. Las notas de la escala son las encendidas.',

    tableTitle: 'Ritmo, notas y sonoridad, en números',
    tableStereo: 'Estéreo y espectro, en números',
    tableReading: 'Lectura',
    tableValue: 'Valor',
    tableCertainty: 'Seguridad',
    noValue: 'Sin valor',

    compareTitle: 'Ponle otra canción al lado',
    compareBody: 'Elige una referencia, una canción terminada que te guste, y lee las diferencias entre las dos.',
    compareChoose: 'Elegir una referencia',
    compareDemo: 'Usar la pista sintética',
    compareClear: 'Quitar la referencia',
    compareMeasure: 'Medida',
    compareThis: 'Esta canción',
    compareOther: 'Referencia',
    compareDifference: 'Diferencia',
    compareBalance: 'Espectro frente a la referencia, con las dos a la misma sonoridad',

    trustTitle: 'Hasta dónde fiarse',
    trust: [
      'La sonoridad y el pico real siguen las normas de radiodifusión (ITU-R BS.1770 y EBU R128) y se miden en cada muestra.',
      'El tempo es una estimación. En 45 mezclas cuyo tempo de proyecto se conoce, las 37 lecturas marcadas como firmes o probables acertaron. De las 8 marcadas como suposición, 4 acertaron y 4 dieron el doble del tempo real.',
      'La tonalidad es la lectura más débil y se equivoca a menudo. En 40 canciones y tomas que ya llevaban una etiqueta de tonalidad, coincidió con ella 12 veces, la contradijo 12 y no supo decidir 16. Solo conoce mayor y menor, y da una sola para toda la canción.',
    ],

    fileTitle: 'Archivo local seleccionado',
    fileName: 'Archivo',
    format: 'Formato',
    size: 'Tamaño',
    duration: 'Duración',
    durationPending: 'Leyendo metadatos…',
    preview: 'Preescucha de audio local',
    channels: 'Canales',
    sampleRate: 'Frecuencia de muestreo',
    rpm: 'rpm',
    unplayable: 'Este navegador pudo medir el archivo, pero no puede reproducirlo.',
    folded: 'Los canales envolventes se redujeron a estéreo antes de medir.',
    resampled: 'El navegador cambió la frecuencia de muestreo para abrir este archivo, así que los picos pueden variar un poco respecto al original.',
  },
  he: {
    title: 'בדיקת קובץ אודיו מקומי',
    intro:
      'משחררים כאן שיר וקוראים את הקצב, הסולם, העוצמה, תמונת הסטריאו והספקטרום שלו, יחד עם מידת הביטחון של כל קריאה. החדר אינו מתיימר לזהות ז׳אנר או רגש.',
    choose: 'בחירת אודיו',
    demo: 'לנסות קטע סינתטי',
    drop: 'או לשחרר את הקובץ בכל מקום בדף.',
    accepted: 'קובצי אודיו עד 100MB',
    formats: 'WAV,‏ MP3,‏ M4A,‏ FLAC,‏ Ogg ו־Opus, כל עוד הדפדפן יודע לנגן אותם.',
    privacyTitle: 'מקומי וזמני',
    privacyBody:
      'Nova אינה מעלה או שומרת את הקובץ: הוא מפוענח ונמדד בתוך הדפדפן הזה. כתובת התצוגה המקדימה הזמנית משתחררת בעת ניקוי הקובץ או יציאה מהחדר.',
    rightsNote: 'יש להשתמש באודיו בבעלותך או באודיו שקיבלת רשות לבדוק.',
    boundaryTitle: 'לא בוצע ניתוח אודיו',
    boundaryBody: 'דבר לא נמדד עד שבוחרים קובץ או מנסים את הקטע הסינתטי. כשהצליל אינו מאפשר קריאה אמינה, החדר אומר זאת במקום לנחש.',
    plannedTitle: 'מה אפשר יהיה לקרוא',
    planned: ['קצב ופעימה', 'סולם וצלילים', 'עוצמה ודינמיקה', 'סטריאו וספקטרום'],
    notRun: 'לא הופעל',
    fileErrors: {
      unsupported: 'יש לבחור קובץ אודיו מוכר. מסמכים, קבצים דחוסים וקובצי וידאו אינם נתמכים.',
      'too-large': 'הקובץ גדול ממגבלת הבטיחות של 100MB.',
      metadata: 'הדפדפן לא הצליח לקרוא את נתוני האודיו. לא נעשה ניסיון לנתח את הקובץ.',
    },

    progress: 'התקדמות הניתוח',
    cancel: 'ביטול',
    work: {
      opening: 'פתיחת הקובץ',
      reading: 'קריאת הקובץ',
      decoding: 'הדפדפן מפענח את הקובץ',
      composing: 'כתיבת הקטע הסינתטי',
      peaks: 'חיפוש השיאים',
      loudness: 'מדידת העוצמה',
      stereo: 'השוואת שמאל וימין',
      rhythm: 'חיפוש הפעימה',
      key: 'הקשבה לסולם',
      picture: 'חריטת התקליט',
    },
    failures: {
      protected: 'הקובץ מוגן (DRM). הדפדפן אינו יכול לפתוח את האודיו שבו, ו־Nova אינה מנסה לעקוף את ההגנה.',
      unsupported: 'הדפדפן לא הצליח לפענח את הקובץ. ייתכן שהוא פגום או בפורמט שהדפדפן אינו מנגן. WAV,‏ MP3 ו־FLAC עובדים כמעט בכל דפדפן.',
      'too-short': 'הקובץ קצר מחצי שנייה. אין מספיק צליל למדידה.',
      silent: 'הקובץ נפתח, אבל הוא שקט מתחילתו ועד סופו.',
      failed: 'הניתוח נעצר בגלל שגיאה ודבר לא נשמר. אפשר לנסות שוב או לבחור קובץ אחר.',
      'no-worker': 'הדפדפן הזה אינו יכול לנתח ברקע, ולכן דבר לא נמדד. עדיין אפשר לנגן כאן את הקובץ.',
    },
    tooLong: (length, limit) => `אורך הקובץ ${length}. בפורמט הזה החדר יכול להחזיק כ־${limit} במכשיר הזה. קטע קצר יותר יעבוד.`,
    demoName: 'קטע סינתטי',
    demoTruth: (bpm, key) =>
      `הקטע הזה נכתב בקוד ב־${bpm} פעימות בדקה וב${key}, כדי שאפשר יהיה להשוות את הקריאה לאמת. הניתוח אינו מקבל את הרמז הזה.`,

    play: 'ניגון',
    pause: 'השהיה',
    another: 'בחירת קובץ אחר',
    clear: 'ניקוי הקובץ',
    position: 'מיקום בשיר',
    positionOf: (at, total) => `${at} מתוך ${total}`,
    recordCaption: (seconds, rpm) =>
      `התקליט הזה נחרט מהשיר עצמו. כל סיבוב מחזיק ${seconds} של מוזיקה, ב־${rpm} סל״ד. כחול עמוק הוא הבס, הקווים הבהירים ביותר הם הצלילים הגבוהים, והטבעות הכהות הן שקט.`,
    recordHint: 'אפשר להצביע על חריץ כדי להניח שם את המחט.',
    tapeCaption:
      'השיר כולו משמאל לימין. הצלילים הנמוכים למטה, הגבוהים למעלה, וככל שבהיר יותר, חזק יותר. מתחת, צורת הגל: ערוץ שמאל כלפי מעלה וערוץ ימין כלפי מטה.',
    finished: 'הניתוח הסתיים.',

    tempo: 'קצב',
    key: 'סולם',
    loudness: 'עוצמה',
    loudnessCaption: 'העוצמה לאורך השיר, ב־LUFS, בממוצע של 3 שניות.',
    streamingLevel: 'הרמה המקובלת בסטרימינג',
    average: 'ממוצע',
    range: 'טווח',
    truePeak: 'שיא אמיתי',
    stereo: 'סטריאו',
    scopeCaption: 'האוסצילוסקופ מצייר את שני הערוצים יחד. מונו הוא קו אנכי; ככל שהענן רחב יותר, הסטריאו פתוח יותר.',
    correlationHelp: '‎+1 הוא אותו צליל בשני הצדדים, 0 הוא הרחב ביותר האפשרי, ומתחת ל־0 הצדדים מתחילים לבטל זה את זה.',
    balance: 'היכן נמצאת האנרגיה',
    notesCaption: 'כמה נשמע כל צליל. צלילי הסולם הם המוארים.',

    tableTitle: 'קצב, צלילים ועוצמה, במספרים',
    tableStereo: 'סטריאו וספקטרום, במספרים',
    tableReading: 'קריאה',
    tableValue: 'ערך',
    tableCertainty: 'מידת הביטחון',
    noValue: 'אין ערך',

    compareTitle: 'להניח לידו שיר נוסף',
    compareBody: 'בוחרים רפרנס, שיר גמור שאוהבים, וקוראים את ההבדלים בין השניים.',
    compareChoose: 'בחירת רפרנס',
    compareDemo: 'להשתמש בקטע הסינתטי',
    compareClear: 'הסרת הרפרנס',
    compareMeasure: 'מדד',
    compareThis: 'השיר הזה',
    compareOther: 'רפרנס',
    compareDifference: 'הבדל',
    compareBalance: 'הספקטרום מול הרפרנס, כששניהם באותה עוצמה',

    trustTitle: 'עד כמה אפשר לסמוך',
    trust: [
      'העוצמה והשיא האמיתי נמדדים בכל דגימה לפי תקני השידור (ITU-R BS.1770 ו־EBU R128).',
      'הקצב הוא הערכה. ב־45 מיקסים שקצב הפרויקט שלהם ידוע, 37 הקריאות שסומנו יציבות או סבירות היו נכונות. מתוך 8 שסומנו כהשערה, 4 היו נכונות ו־4 יצאו כפולות מהקצב האמיתי.',
      'הסולם הוא הקריאה החלשה ביותר, והוא טועה לעיתים קרובות. ב־40 שירים והקלטות שכבר הייתה להם תווית סולם, הקריאה הסכימה עם התווית 12 פעמים, סתרה אותה 12 פעמים ולא הצליחה להכריע 16 פעמים. היא מכירה רק מז׳ור ומינור, ונותנת סולם אחד לכל השיר.',
    ],

    fileTitle: 'הקובץ המקומי שנבחר',
    fileName: 'קובץ',
    format: 'פורמט',
    size: 'גודל',
    duration: 'משך',
    durationPending: 'קריאת נתונים…',
    preview: 'תצוגה מקדימה של אודיו מקומי',
    channels: 'ערוצים',
    sampleRate: 'תדר דגימה',
    rpm: 'סל״ד',
    unplayable: 'הדפדפן הזה הצליח למדוד את הקובץ, אבל אינו יכול לנגן אותו.',
    folded: 'ערוצי הסראונד קופלו לסטריאו לפני המדידה.',
    resampled: 'הדפדפן שינה את תדר הדגימה כדי לפתוח את הקובץ, ולכן השיאים עשויים להיות שונים מעט מהמקור.',
  },
};
