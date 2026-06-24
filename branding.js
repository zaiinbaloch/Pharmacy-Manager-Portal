// branding.js
// Single source of truth for app name and copyright. Change values here to
// rebrand the entire app instead of hunting through every file.

// module.exports = {
//   APP_NAME: 'Pharmacy Manager',
//   APP_NAME_SHORT: 'Pharmacy Manager',
//   COPYRIGHT_HOLDER: 'HUZ',
//   COPYRIGHT_LINE: `© ${new Date().getFullYear()} HUZ. All rights reserved.`,
//   DB_FILE_PREFIX: 'pharmacy_data', // used for the sqlite filename and backup filenames
// };
const branding = {
  APP_NAME: 'Pharmacy Manager',
  APP_NAME_SHORT: 'Pharmacy Manager',
  COPYRIGHT_HOLDER: 'HUZ',
  COPYRIGHT_LINE: `© ${new Date().getFullYear()} HUZ. All rights reserved.`,
  DB_FILE_PREFIX: 'pharmacy_data', 
};

// 1. For React / Vite frontend (ES Module named exports)
export const APP_NAME = branding.APP_NAME;
export const COPYRIGHT_LINE = branding.COPYRIGHT_LINE;
export const DB_FILE_PREFIX = branding.DB_FILE_PREFIX;
export const APP_NAME_SHORT = branding.APP_NAME_SHORT;

// 2. For Electron main.js backend (CommonJS compatibility fallback)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = branding;
}