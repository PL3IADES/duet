/** A catalog track with a link that opens it in the service's app. */
export interface CatalogTrack {
  title: string;
  artist: string;
  album?: string;
  isrc?: string;
  durationMs?: number;
  artworkUrl?: string;
  url: string;
}
