export const MOBILE_MAX = 767;

/**
 * Ruang pulau sistem di atas (.island): tinggi + jarak atas + napas. Desktop 40 + 10 + 6,
 * ponsel 36 + 6 + 6 (ponsel ditambah safe area atas). Pasangan CSS: `--island-space`.
 */
export const ISLAND_RESERVED_DESKTOP = 56;
export const ISLAND_RESERVED_MOBILE = 48;
export const islandReserve = (mobile: boolean) => (mobile ? ISLAND_RESERVED_MOBILE : ISLAND_RESERVED_DESKTOP);
