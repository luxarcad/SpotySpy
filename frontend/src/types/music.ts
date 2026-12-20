export interface User {
    id: number
    username: string
    email: string
    created_at: string
}

export interface AuthResponse {
    access_token: string
    refresh_token: string
    token_type: string
    user: User
}

export interface Track {
    id: number
    title: string
    artist: string
    album: string
    genre: string
    duration_seconds: number
    accent_color: string
    cover_url: string
    stream_url: string
    is_favorit: boolean
    last_position_seconds: number
}

export interface PlaylistSummary {
    id: number
    name: string
    description: string
    track_count: number
    cover_previews: string[]
    created_at: string
}

export interface PlaylistDetail {
    id: number
    name: string
    description: string
    tracks: Track[]
    created_at: string
}

export interface HistoryItem {
    track: Track
    play_count: number
    last_position_seconds: number
    last_played_at: string
}

export interface StatsSummary {
    total_plays: number
    unique_tracks_played: number
    estimated_minutes_listened: number
    favorites_count: number
    playlists_count: number
    top_tracks: HistoryItem[]
}