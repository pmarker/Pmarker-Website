import type { ServiceArea } from './local-foundation-matching';

type DirectorySource = {
  name: string;
  url: string;
  serviceAreas?: ServiceArea[];
  serviceAreaEvidence?: { name: string; url: string }[];
  regionNote?: string;
};

export const localFoundationDirectories: DirectorySource[] = [
  { name: 'Lancaster County Community Foundation', url: 'https://www.lancfound.org/grant/general-scholarships', serviceAreas: [{ type: 'county', name: 'Lancaster' }], regionNote: 'Lancaster County' },
  {
    name: 'Community Foundation for the Alleghenies',
    url: 'https://www.cfalleghenies.org/scholarships',
    serviceAreas: [
      { type: 'school district', name: 'United School District' },
      { type: 'school district', name: 'North Star School District' },
      { type: 'school district', name: 'Richland School District' },
      { type: 'school district', name: 'Westmont School District' },
      { type: 'school district', name: 'Meyersdale Area School District' },
      { type: 'school district', name: 'Portage Area School District' },
      { type: 'school district', name: 'Central Cambria School District' },
      { type: 'school district', name: 'Bedford Area School District' },
      { type: 'school district', name: 'Everett Area School District' },
      { type: 'school district', name: 'Tussey Mountain School District' },
      { type: 'school district', name: 'Chestnut Ridge School District' },
      { type: 'school district', name: 'Northern Bedford County School District' },
    ],
    serviceAreaEvidence: [
      { name: 'United School District', url: 'https://www.cfalleghenies.org/wp-content/uploads/2026/12/United-High-School-2027.pdf' },
      { name: 'North Star School District', url: 'https://www.cfalleghenies.org/wp-content/uploads/2026/12/North-Star-High-School-2027.pdf' },
      { name: 'Richland School District', url: 'https://www.cfalleghenies.org/wp-content/uploads/2026/12/Bishop-McCort-High-School-2027.pdf' },
      { name: 'Westmont School District', url: 'https://www.cfalleghenies.org/wp-content/uploads/2026/12/Bishop-McCort-High-School-2027.pdf' },
      { name: 'Meyersdale Area School District', url: 'https://www.cfalleghenies.org/fund/richard-and-doris-robertson-family-scholarship-fund' },
      { name: 'Portage Area School District', url: 'https://www.cfalleghenies.org/fund/dean-and-angela-damin-scholarship-fund' },
      { name: 'Central Cambria School District', url: 'https://www.cfalleghenies.org/fund/dean-and-angela-damin-scholarship-fund' },
      { name: 'Bedford Area School District', url: 'https://www.cfalleghenies.org/fund/brooke-l-leppert-scholarship-fund/' },
      { name: 'Everett Area School District', url: 'https://www.cfalleghenies.org/fund/brooke-l-leppert-scholarship-fund/' },
      { name: 'Tussey Mountain School District', url: 'https://www.cfalleghenies.org/fund/brooke-l-leppert-scholarship-fund/' },
      { name: 'Chestnut Ridge School District', url: 'https://www.cfalleghenies.org/fund/brooke-l-leppert-scholarship-fund/' },
      { name: 'Northern Bedford County School District', url: 'https://www.cfalleghenies.org/fund/brooke-l-leppert-scholarship-fund/' },
    ],
    regionNote: 'Award-specific district examples only; these do not describe every fund or the full service area.',
  },
  {
    name: 'Scranton Area Community Foundation',
    url: 'https://safdn.org/scholarship-application',
    serviceAreas: [{ type: 'school district', name: 'North Pocono School District' }],
    serviceAreaEvidence: [
      { name: 'North Pocono School District', url: 'https://safdn.org/charitable-funds/alan-b-cunningham-scholarship-fund' },
    ],
    regionNote: 'North Pocono is one award-specific example; residence and school requirements vary by fund.',
  },
  {
    name: 'The Foundation for Enhancing Communities',
    url: 'https://www.tfec.org/scholarships',
    serviceAreas: [
      { type: 'school district', name: 'Mechanicsburg Area School District' },
      { type: 'school district', name: 'Steelton-Highspire School District' },
      { type: 'school district', name: 'Susquehanna Township School District' },
      { type: 'school district', name: 'Central Dauphin School District' },
      { type: 'school district', name: 'West Perry School District' },
      { type: 'school district', name: 'Chambersburg Area School District' },
      { type: 'school district', name: 'Fannett-Metal School District' },
    ],
    serviceAreaEvidence: [
      { name: 'Mechanicsburg Area School District', url: 'https://www.tfec.org/scholarships-archive/operation-wildcat-scholarship-fund/' },
      { name: 'Steelton-Highspire School District', url: 'https://www.tfec.org/scholarships/leon-lowengard-scholarship/' },
      { name: 'Susquehanna Township School District', url: 'https://www.tfec.org/scholarships/leon-lowengard-scholarship/' },
      { name: 'Central Dauphin School District', url: 'https://www.tfec.org/scholarships-archive/bernice-m-brightbill-fund/' },
      { name: 'West Perry School District', url: 'https://www.tfec.org/scholarships-archive/baird-and-mary-jane-collins-scholarship-fund/' },
      { name: 'Chambersburg Area School District', url: 'https://www.tfec.org/scholarships-archive/chambersburg-fannett-metal-school-district' },
      { name: 'Fannett-Metal School District', url: 'https://www.tfec.org/scholarships-archive/chambersburg-fannett-metal-school-district' },
    ],
    regionNote: 'Award-specific district examples only; coverage varies across the foundation’s funds.',
  },
  {
    name: 'First Community Foundation Partnership of Pennsylvania',
    url: 'https://www.fcfpartnership.org/grants-scholarships/scholarships/',
    serviceAreas: [
      { type: 'county', name: 'Lycoming' },
      { type: 'county', name: 'Tioga' },
      { type: 'school district', name: 'East Lycoming School District' },
      { type: 'school district', name: 'Muncy School District' },
    ],
    serviceAreaEvidence: [
      { name: 'East Lycoming School District', url: 'https://www.fcfpartnership.org/scholarship/bud-haynes-scholarship-fund' },
      { name: 'Muncy School District', url: 'https://www.fcfpartnership.org/scholarship/ritter-family-scholarship-fund' },
    ],
    regionNote: 'Lycoming and Tioga Counties are named; East Lycoming and Muncy are award-specific district examples.',
  },
  {
    name: 'Central Pennsylvania Community Foundation',
    url: 'https://centralpagives.org/ways-to-receive/scholarships/',
    regionNote: 'Regional opportunities; the reviewed listing and award profile do not name an exact school district, so district coverage remains unknown.',
  },
  {
    name: 'Erie Community Foundation',
    url: 'https://eriecommunityfoundation.org/scholarships/',
    serviceAreas: [{ type: 'school district', name: 'Erie School District' }],
    serviceAreaEvidence: [
      { name: 'Erie School District', url: 'https://eriecommunityfoundation.org/scholarships/' },
    ],
    regionNote: 'At least one award names Erie School District; other awards have separate criteria.',
  },
  {
    name: 'Philadelphia Foundation',
    url: 'https://www.philafound.org/students/apply-for-a-scholarship',
    serviceAreas: ['Bucks', 'Chester', 'Montgomery', 'Delaware', 'Philadelphia'].map(name => ({ type: 'county' as const, name })),
    regionNote: 'Bucks, Chester, Montgomery, Delaware, and Philadelphia Counties, subject to award-specific exceptions.',
  },
  {
    name: 'The Pittsburgh Foundation',
    url: 'https://pittsburghfoundation.org/scholarshipsearch',
    serviceAreas: [
      { type: 'school district', name: 'Ellwood City Area School District' },
      { type: 'school district', name: 'Riverside Beaver County School District' },
      { type: 'school district', name: 'Baldwin-Whitehall School District' },
      { type: 'school district', name: 'Keystone Oaks School District' },
      { type: 'school district', name: 'Brentwood Borough School District' },
      { type: 'school district', name: 'Ligonier Valley School District' },
      { type: 'school district', name: 'Woodland Hills School District' },
      { type: 'school district', name: 'New Kensington-Arnold School District' },
      { type: 'school district', name: 'Bethlehem Area School District' },
    ],
    serviceAreaEvidence: [
      { name: 'Ellwood City Area School District', url: 'https://pittsburghfoundation.org/scholarship/10421' },
      { name: 'Riverside Beaver County School District', url: 'https://pittsburghfoundation.org/scholarship/10421' },
      { name: 'Baldwin-Whitehall School District', url: 'https://pittsburghfoundation.org/scholarship/10953' },
      { name: 'Keystone Oaks School District', url: 'https://pittsburghfoundation.org/scholarship/10953' },
      { name: 'Brentwood Borough School District', url: 'https://pittsburghfoundation.org/scholarship/10953' },
      { name: 'Ligonier Valley School District', url: 'https://pittsburghfoundation.org/scholarship/11044' },
      { name: 'Woodland Hills School District', url: 'https://pittsburghfoundation.org/scholarship/10544' },
      { name: 'New Kensington-Arnold School District', url: 'https://pittsburghfoundation.org/scholarship/1598' },
      { name: 'Bethlehem Area School District', url: 'https://pittsburghfoundation.org/scholarship/11152' },
    ],
    regionNote: 'These are award-specific examples only; review each fund for its current requirements.',
  },
];
