import geistPixelWoff2 from '@fontsource-variable/geist-pixel/files/geist-pixel-latin-full-normal.woff2?inline';
import pixelifySansWoff2 from '@fontsource-variable/pixelify-sans/files/pixelify-sans-latin-wght-normal.woff2?inline';
import sixtyfourWoff2 from '@fontsource-variable/sixtyfour/files/sixtyfour-latin-full-normal.woff2?inline';
import handjetWoff2 from '@fontsource-variable/handjet/files/handjet-latin-full-normal.woff2?inline';
import jacquardaWoff2 from '@fontsource/jacquarda-bastarda-9/files/jacquarda-bastarda-9-latin-400-normal.woff2?inline';
import coralPixelsWoff2 from '@fontsource/coral-pixels/files/coral-pixels-latin-400-normal.woff2?inline';

const STYLE_ID = 'local-pixel-fonts-style';

/**
 * Registers Latin-subset local pixel fonts as inlined data-URI @font-face rules
 * so both dev server and single-file index.html builds work completely offline
 * with zero external font requests or broken node_modules paths.
 */
export function registerLocalPixelFonts(): void {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.setAttribute('data-local-pixel-fonts', 'true');
  style.textContent = `
@font-face {
  font-family: 'Geist Pixel Variable';
  font-style: normal;
  font-display: swap;
  font-weight: 400;
  src: url('${geistPixelWoff2}') format('woff2-variations');
  unicode-range: U+20-7E, U+A0-AC, U+AE-FF, U+131, U+152-153, U+2BB, U+2C6, U+2DA, U+2DC, U+300-301, U+303-304, U+308, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2191, U+2193, U+2212;
}
@font-face {
  font-family: 'Pixelify Sans Variable';
  font-style: normal;
  font-display: swap;
  font-weight: 400 700;
  src: url('${pixelifySansWoff2}') format('woff2-variations');
  unicode-range: U+20-7E, U+A0-A5, U+A7-AC, U+AE-FF, U+131, U+152-153, U+2C6, U+2DA, U+2DC, U+300-301, U+303-304, U+308, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2039-203A, U+20AC, U+2122, U+2212, U+2215;
}
@font-face {
  font-family: 'Sixtyfour Variable';
  font-style: normal;
  font-display: swap;
  font-weight: 400;
  src: url('${sixtyfourWoff2}') format('woff2-variations');
  unicode-range: U+0, U+D, U+20-7E, U+A0-AC, U+AE-FF, U+131, U+152-153, U+2C6, U+2DA, U+2DC, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215;
}
@font-face {
  font-family: 'Handjet Variable';
  font-style: normal;
  font-display: swap;
  font-weight: 100 900;
  src: url('${handjetWoff2}') format('woff2-variations');
  unicode-range: U+0, U+D, U+20-7E, U+A0-FF, U+131, U+152-153, U+1FA-1FB, U+22A-22D, U+2BC, U+2C6, U+2DA, U+2DC, U+300-304, U+308-30A, U+323, U+1EA0-1EA1, U+1EA4-1EAD, U+1EB8-1EB9, U+1EBE-1EC7, U+1ECC-1ECD, U+1ED0-1ED9, U+2002, U+2009, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+202F, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215;
}
@font-face {
  font-family: 'Jacquarda Bastarda 9';
  font-style: normal;
  font-display: swap;
  font-weight: 400;
  src: url('${jacquardaWoff2}') format('woff2');
  unicode-range: U+20-7E, U+A0-A3, U+A5, U+A7-AB, U+AE-B0, U+B4, U+B6-B8, U+BA-BB, U+BF-FF, U+131, U+152-153, U+2C6, U+2DA, U+2DC, U+300-301, U+303-304, U+308, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2039-203A, U+20AC, U+2122, U+2212;
}
@font-face {
  font-family: 'Coral Pixels';
  font-style: normal;
  font-display: swap;
  font-weight: 400;
  src: url('${coralPixelsWoff2}') format('woff2');
  unicode-range: U+20-7E, U+A0-A3, U+A5, U+A7-AB, U+AE-B0, U+B4, U+B6-B8, U+BA-BB, U+BF-FF, U+131, U+152-153, U+2C6, U+2DA, U+2DC, U+300-301, U+303-304, U+308, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2039-203A, U+20AC, U+2122, U+2212;
}
`;
  document.head.appendChild(style);
}
