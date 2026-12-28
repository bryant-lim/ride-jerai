// What a rider can colour, apart from the bike. An empty colour means the original look (for the helmet: the same as the bike).
// Each part: settings key, name, the first choice, and for the menu camera how high the part is, how far forward and how close to stand
export const GEAR = [
  ['helmetC', 'Helmet', 'Same as the bike', [1.68, .25, 2.1]], ['lensC', 'Glasses', 'Sunset mirror', [1.62, .3, 1.75]], ['jerseyC', 'Jersey', 'Original black', [1.3, .05, 2.8]],
  ['bibC', 'Bib', 'Original black', [.98, -.1, 2.6]], ['sockC', 'Socks', 'Original white', [.28, 0, 2.1]], ['shoeC', 'Shoes', 'Original white', [.2, 0, 2.1]]
];
export const COLOURS = [['Black', '#1b1e23'], ['White', '#f4f5f6'], ['Grey', '#7d848c'], ['Red', '#c8202b'], ['Orange', '#ee6a1f'], ['Yellow', '#f2d21b'], ['Green', '#1f8a4c'], ['Blue', '#1f5fc4'], ['Pink', '#e0559a']];
export const BASE = { jerseyC: '#1b1e23', bibC: '#1b1e23', sockC: '#f4f5f6', shoeC: '#f4f5f6' }; // what the original look is closest to
const HEX = /^#[0-9a-f]{6}$/i;
export const hex = v => HEX.test(v) ? v.toLowerCase() : '';
export const gearOf = s => GEAR.map(([k]) => hex(s[k])); // from the settings, in the order above
export const cleanGear = a => GEAR.map((_, i) => hex(Array.isArray(a) ? a[i] : '')); // from someone else's browser
export const pale = c => { const n = parseInt(c.slice(1), 16); return (.3 * (n >> 16) + .59 * (n >> 8 & 255) + .11 * (n & 255)) > 140; }; // dark lettering goes on these
export const PICS = { // line drawings for the buttons
  bike: '<circle cx="5.6" cy="16" r="4.1"/><circle cx="18.4" cy="16" r="4.1"/><path d="M5.6 16 9 8.6h6.6L12 16H5.6M9 8.6 12 16M8.2 6.4 9 8.6M6.8 6.4h2.8M18.4 16 15 6.2h2.8"/>',
  helmetC: '<path d="M2.8 14.6C2.6 8.6 7 4.8 12.6 4.8c5 0 8.3 3.500 8.700 8.900l-7.100.6c-3 .3-4.700 2.500-7.900 2.500-2.200 0-3.500-.7-3.500-2.200ZM7.200 9.200l3.600 2.800M11.700 7.200l3.900 3.900M14.200 14.300 12 20.200l-3.300-3.700"/>',
  lensC: '<path d="M2 8.600c5.500-1.600 14.500-1.600 20 0 0 4.800-1.700 7.400-4.800 7.400-3 0-3.500-3-5.200-3s-2.200 3-5.200 3C3.700 16 2 13.400 2 8.600ZM6 11l2.200-1.200"/>',
  jerseyC: '<path d="M8.800 3.200 4.200 5.400 2 11.200l4 1.500v8.100h12v-8.100l4-1.500-2.200-5.800-4.600-2.200c-1 2.200-5.400 2.200-6.400 0ZM12 4.900v6.600M6 15.200h12"/>',
  bibC: '<path d="M8 2.800v5.400c0 1.900-1.700 3-2 5L5 21.200h6l1-5.700 1 5.700h6l-1-8c-.3-2-2-3.100-2-5V2.800M8 8.200c1.900 2.300 6.100 2.300 8 0"/>',
  sockC: '<path d="M9 2.800h7.400v9.700c0 1.200-.4 2.200-1.200 3.100l-3.900 4.400c-1.500 1.700-4 1.700-5.300.2-1.200-1.500-1-3.500.5-4.800L9 13.300ZM9 6.800h7.400"/>',
  shoeC: '<path d="M2.800 7.200c1.900 1.200 4 .9 5.300-.7l5.300 4.700c2.300 1.800 7.800 1.300 7.800 5.200v1.200H2.800ZM8.700 11.200l2.200-2.200M11.400 13.200l2-2M13.800 17.600v2.200h4v-2.200"/>'
};
