export const MOBILE_MAX = 767;

// Harus cocok dengan `--island-space` di globals.css.
export const ISLAND_RESERVED_DESKTOP = 56;
export const ISLAND_RESERVED_MOBILE = 48;
export const islandReserve = (mobile: boolean) => (mobile ? ISLAND_RESERVED_MOBILE : ISLAND_RESERVED_DESKTOP);
