// Only the reviewed Commons files in public/portrait-credits.html. These imports
// become content-hashed URLs, not image data embedded in the entry bundle.
import portrait0 from '../assets/portraits/bring-me-the-horizon-960.jpg';
import portrait1 from '../assets/portraits/bring-me-the-horizon-330.jpg';
import portrait2 from '../assets/portraits/deafheaven-330.jpg';
import portrait3 from '../assets/portraits/bilmuri-295.jpg';
import portrait4 from '../assets/portraits/jonny-craig-330.jpg';
import portrait5 from '../assets/portraits/nevertel-330.jpg';
import portrait6 from '../assets/portraits/santa-cruz-330.jpg';
import portrait7 from '../assets/portraits/hayehudim-330.jpg';
import portrait8 from '../assets/portraits/slaves-330.jpg';
import portrait9 from '../assets/portraits/dance-with-the-dead-330.jpg';
import portrait10 from '../assets/portraits/emarosa-330.jpg';
import portrait11 from '../assets/portraits/the-midnight-330.jpg';
import portrait12 from '../assets/portraits/hammock-330.jpg';
import portrait13 from '../assets/portraits/holding-absence-330.jpg';
import portrait14 from '../assets/portraits/mgk-330.png';
import portrait15 from '../assets/portraits/the-word-alive-330.jpg';
import portrait16 from '../assets/portraits/tokio-hotel-330.jpg';
import portrait17 from '../assets/portraits/omnium-gatherum-330.jpg';
import portrait18 from '../assets/portraits/alcest-330.jpg';

import portraitMember0 from '../assets/portraits/george-clarke-member-330.jpg';
import portraitMember1 from '../assets/portraits/winterhalter-member-330.jpg';
import portraitMember2 from '../assets/portraits/bilmuri-295.jpg';

// Match the exact size and source, not a display name: no namesake or custom
// override can receive a different artist, and a changed source fails closed.
const local = new Map<string, string>([
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/a/ac/Bring_Me_The_Horizon_Tons_of_Rock_2026.jpg/960px-Bring_Me_The_Horizon_Tons_of_Rock_2026.jpg", portrait0],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/a/ac/Bring_Me_The_Horizon_Tons_of_Rock_2026.jpg/330px-Bring_Me_The_Horizon_Tons_of_Rock_2026.jpg", portrait1],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Deafheaven_%40_A_Colossal_Weekend_2017_42.jpg/330px-Deafheaven_%40_A_Colossal_Weekend_2017_42.jpg", portrait2],
  ["https://upload.wikimedia.org/wikipedia/commons/d/d0/Johnny_Franck_Live.jpg", portrait3],
  // The original is only 295px wide. The CDN optimizer also asks for this URL.
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/d/d0/Johnny_Franck_Live.jpg/330px-Johnny_Franck_Live.jpg", portrait3],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/d/d5/Jonny_craig_townballroom.jpg/330px-Jonny_craig_townballroom.jpg", portrait4],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/7/76/Nevertel_-_9-21-25_-_The_Regency_Live.jpg/330px-Nevertel_-_9-21-25_-_The_Regency_Live.jpg", portrait5],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/c/cc/Santa_Cruz_%28band%29_at_tavastia_20121109_2121.jpg/330px-Santa_Cruz_%28band%29_at_tavastia_20121109_2121.jpg", portrait6],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/f/fe/Hayehudim_in_Caesarea_2010_3.jpg/330px-Hayehudim_in_Caesarea_2010_3.jpg", portrait7],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/e/eb/Slaves_American_band.jpg/330px-Slaves_American_band.jpg", portrait8],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Dance_with_the_Dead_performing_at_the_Axis_Club%2C_Toronto%2C_Ontario%2C_2023-09-17_02.jpg/330px-Dance_with_the_Dead_performing_at_the_Axis_Club%2C_Toronto%2C_Ontario%2C_2023-09-17_02.jpg", portrait9],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/5/55/Emarosa_Lineup_2016.jpg/330px-Emarosa_Lineup_2016.jpg", portrait10],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/9/93/MidnightBrixton070522_%2828_of_30%29_%2852061108333%29.jpg/330px-MidnightBrixton070522_%2828_of_30%29_%2852061108333%29.jpg", portrait11],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/4/47/Hammock.ThomasPetillo.jpg/330px-Hammock.ThomasPetillo.jpg", portrait12],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/7/7c/Holding_Absence_-_2022175151342_2022-06-24_Download_Germany_-_Sven_-_5DS_R_-_0367_-_5DSR4314.jpg/330px-Holding_Absence_-_2022175151342_2022-06-24_Download_Germany_-_Sven_-_5DS_R_-_0367_-_5DSR4314.jpg", portrait13],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/2/29/Machine_Gun_Kelly_Charity_Softball_%2853117851335%29crop.png/330px-Machine_Gun_Kelly_Charity_Softball_%2853117851335%29crop.png", portrait14],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/8/8a/The_World_Alive_2016232164718_2016-08-19_Summer_Breeze_-_Sven_-_5DS_R_-_0034_-_5DSR7915_mod.jpg/330px-The_World_Alive_2016232164718_2016-08-19_Summer_Breeze_-_Sven_-_5DS_R_-_0034_-_5DSR7915_mod.jpg", portrait15],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/7/76/Tokiohotel.jpg/330px-Tokiohotel.jpg", portrait16],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Omnium_Gatherum_John_Smith_2019_%282%29.jpg/330px-Omnium_Gatherum_John_Smith_2019_%282%29.jpg", portrait17],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/7/71/20200229_03_Alcest_%2849605436357%29.jpg/330px-20200229_03_Alcest_%2849605436357%29.jpg", portrait18],
  ["https://commons.wikimedia.org/wiki/Special:FilePath/Deafheaven%20%40%20A%20Colossal%20Weekend%202017%2037%20Crop.jpg?width=330", portraitMember0],
  ["https://commons.wikimedia.org/wiki/Special:FilePath/Deafheaven%20%40%20A%20Colossal%20Weekend%202017%2037%20Crop.jpg?width=500", portraitMember0],
  ["https://commons.wikimedia.org/wiki/Special:FilePath/Deafheaven%20%40%20A%20Colossal%20Weekend%202017%2037%20Crop.jpg?width=960", portraitMember0],
  ["https://commons.wikimedia.org/wiki/Special:FilePath/Alcest%20%40%20Prophecy%20Fest%202016%2013.jpg?width=330", portraitMember1],
  ["https://commons.wikimedia.org/wiki/Special:FilePath/Alcest%20%40%20Prophecy%20Fest%202016%2013.jpg?width=500", portraitMember1],
  ["https://commons.wikimedia.org/wiki/Special:FilePath/Alcest%20%40%20Prophecy%20Fest%202016%2013.jpg?width=960", portraitMember1],
  ["https://commons.wikimedia.org/wiki/Special:FilePath/Johnny%20Franck%20Live.jpg?width=330", portraitMember2],
  ["https://commons.wikimedia.org/wiki/Special:FilePath/Johnny%20Franck%20Live.jpg?width=500", portraitMember2],
  ["https://commons.wikimedia.org/wiki/Special:FilePath/Johnny%20Franck%20Live.jpg?width=960", portraitMember2],
]);

export function localPortraitFor(url: string | undefined): string | undefined {
  return url ? local.get(url) : undefined;
}
