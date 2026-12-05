/**
 * Generates a zero-cost Google Maps Universal Search URL for a Thai concert venue.
 * No paid Google Maps API key is required.
 */
export function buildGoogleMapsUrl(
  venueName: string,
  district: string,
  province: string
): string {
  const query = `${venueName} ${district} ${province}`.trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
