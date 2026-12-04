/* Open-licence (SIL OFL) book fonts, bundled with Qalam so they work offline and in print. */
import '@fontsource/eb-garamond/400.css';
import '@fontsource/eb-garamond/700.css';
import '@fontsource/crimson-pro/400.css';
import '@fontsource/crimson-pro/700.css';
import '@fontsource/libre-baskerville/400.css';
import '@fontsource/libre-baskerville/700.css';
import '@fontsource/lora/400.css';
import '@fontsource/lora/700.css';
import '@fontsource/merriweather/400.css';
import '@fontsource/merriweather/700.css';
import '@fontsource/source-serif-4/400.css';
import '@fontsource/source-serif-4/700.css';
import '@fontsource/spectral/400.css';
import '@fontsource/spectral/700.css';
import '@fontsource/alegreya/400.css';
import '@fontsource/alegreya/700.css';
import '@fontsource/libre-caslon-text/400.css';
import '@fontsource/libre-caslon-text/700.css';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/700.css';
import '@fontsource/cinzel/400.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/scheherazade-new/400.css';
import '@fontsource/scheherazade-new/700.css';
import '@fontsource/lateef/400.css';
import '@fontsource/lateef/700.css';
import '@fontsource/markazi-text/400.css';
import '@fontsource/markazi-text/700.css';
import '@fontsource/noto-kufi-arabic/400.css';
import '@fontsource/noto-kufi-arabic/700.css';
import '@fontsource/el-messiri/400.css';
import '@fontsource/el-messiri/700.css';
import './thaana-fonts.css';

// The team's own Dhivehi fonts (files in /fonts), listed next to the other Dhivehi fonts.
import { BUILTIN_FONTS } from './model.js';
const teamThaana = [
  { family: 'MV A Waheed', label: 'MV A Waheed (Dhivehi, bold headings)', script: 'thaana' },
  { family: 'MV Utheemu', label: 'MV Utheemu (Dhivehi, regular and bold)', script: 'thaana' },
  { family: 'MV Aammu FK', label: 'MV Aammu FK (Dhivehi, headings)', script: 'thaana' },
  { family: 'Thundu', label: 'Thundu (Dhivehi, headings)', script: 'thaana' },
  { family: 'Haluvidhaa', label: 'Haluvidhaa (Dhivehi)', script: 'thaana' },
];
const at = BUILTIN_FONTS.findIndex((f) => f.family === 'Noto Sans Thaana');
BUILTIN_FONTS.splice(at < 0 ? BUILTIN_FONTS.length : at + 1, 0, ...teamThaana.filter((t) => !BUILTIN_FONTS.some((f) => f.family === t.family)));
