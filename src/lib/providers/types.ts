/**
 * Provider-agnostic music model.
 *
 * Duet keeps the "source of truth" for shared playlists in its own database
 * and pushes changes out to each streaming service. Every service is
 * implemented as a `MusicProvider`; songs are matched across services by
 * ISRC first, then by title + artist as a fallback.
 */

export type ProviderId = "spotify" | "appleMusic" | "youtubeMusic";

/** A song as Duet understands it, independent of any one service. */
export interface Track {
  /** International Standard Recording Code: the cross-platform match key. */
  isrc?: string;
  title: string;
  artist: string;
  album?: string;
  artworkUrl?: string;
  durationMs?: number;
  /** IDs of this same recording on each service, once matched. */
  ids: Partial<Record<ProviderId, string>>;
}

/** What a provider can and can't do. Apple Music, for example, can't remove tracks. */
export interface ProviderCapabilities {
  removeTracks: boolean;
  reorderTracks: boolean;
}

/**
 * One streaming service. Methods take the user's access token for that
 * service; token refresh is handled by the caller.
 */
export interface MusicProvider {
  id: ProviderId;
  capabilities: ProviderCapabilities;

  /** Look up a single catalog track by this service's ID. */
  getTrack(token: string, id: string): Promise<Track | null>;
  /** Find this service's version of a track by ISRC. */
  findByIsrc(token: string, isrc: string): Promise<Track | null>;
  /** Fallback match when no ISRC is available or it doesn't match. */
  search(token: string, title: string, artist: string): Promise<Track[]>;

  createPlaylist(token: string, name: string, description?: string): Promise<string>;
  getPlaylistTrackIds(token: string, playlistId: string): Promise<string[]>;
  addTracks(token: string, playlistId: string, trackIds: string[]): Promise<void>;
  /** Only called when `capabilities.removeTracks` is true. */
  removeTracks?(token: string, playlistId: string, trackIds: string[]): Promise<void>;
}
