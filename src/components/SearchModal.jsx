import React, { useState, useEffect, useRef } from 'react';
import { spotify } from '../utils/spotifyApi';
import { Search, X, Play, Music, Users, FolderHeart, Loader } from 'lucide-react';

export default function SearchModal({ isOpen, onClose, onPlayItem }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('tracks'); // 'tracks', 'playlists', 'artists'
  const inputRef = useRef(null);

  // Focus input on mount
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  // Debounced search
  useEffect(() => {
    if (!query.trim()) {
      setResults(null);
      return;
    }

    setLoading(true);
    const delayDebounceFn = setTimeout(async () => {
      try {
        const searchData = await spotify.search(query);
        setResults(searchData);
      } catch (err) {
        console.error('Search error:', err);
      } finally {
        setLoading(false);
      }
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [query]);

  if (!isOpen) return null;

  const handleItemClick = (item, type) => {
    let uri = item.uri;
    let trackMeta = null;

    if (type === 'track') {
      trackMeta = {
        name: item.name,
        artist: item.artists.map(a => a.name).join(', '),
        album: item.album.name,
        albumArt: item.album.images[0]?.url,
        duration_ms: item.duration_ms
      };
    } else if (type === 'playlist') {
      trackMeta = {
        name: item.name,
        artist: `Playlist by ${item.owner.display_name}`,
        album: 'Spotify Playlist',
        albumArt: item.images[0]?.url,
        duration_ms: 0
      };
    } else if (type === 'artist') {
      trackMeta = {
        name: item.name,
        artist: 'Spotify Artist',
        album: 'Top Tracks',
        albumArt: item.images[0]?.url,
        duration_ms: 0
      };
    }

    onPlayItem(uri, trackMeta);
    onClose();
  };

  return (
    <div className="modal-backdrop">
      <div className="search-modal glass slide-up">
        {/* Modal Header */}
        <div className="modal-header">
          <div className="search-input-wrapper">
            <Search size={20} className="search-icon" />
            <input
              ref={inputRef}
              type="text"
              placeholder="Search songs, artists, or playlists..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="search-input-field"
            />
            {query && (
              <button className="btn-icon btn-sm clear-btn" onClick={() => setQuery('')}>
                <X size={16} />
              </button>
            )}
          </div>
          <button className="btn-icon close-btn" onClick={onClose} title="Close Search">
            <X size={20} />
          </button>
        </div>

        {/* Search Results Tabs */}
        {results && (
          <div className="search-tabs">
            <button 
              className={`search-tab ${activeTab === 'tracks' ? 'active' : ''}`}
              onClick={() => setActiveTab('tracks')}
            >
              <Music size={14} /> Tracks ({results.tracks?.items?.length || 0})
            </button>
            <button 
              className={`search-tab ${activeTab === 'playlists' ? 'active' : ''}`}
              onClick={() => setActiveTab('playlists')}
            >
              <FolderHeart size={14} /> Playlists ({results.playlists?.items?.length || 0})
            </button>
            <button 
              className={`search-tab ${activeTab === 'artists' ? 'active' : ''}`}
              onClick={() => setActiveTab('artists')}
            >
              <Users size={14} /> Artists ({results.artists?.items?.length || 0})
            </button>
          </div>
        )}

        {/* Results Body */}
        <div className="search-results-body">
          {loading ? (
            <div className="search-status">
              <Loader size={36} className="spinner" />
              <p>Searching Spotify catalog...</p>
            </div>
          ) : !query.trim() ? (
            <div className="search-status">
              <Search size={40} className="search-icon-placeholder" />
              <p>Type above to discover live audio streams</p>
            </div>
          ) : results ? (
            /* Results Lists */
            <div className="results-list">
              {/* TRACKS TAB */}
              {activeTab === 'tracks' && (
                results.tracks?.items?.length > 0 ? (
                  results.tracks.items.map((track) => (
                    <div 
                      key={track.id} 
                      className="result-item"
                      onClick={() => handleItemClick(track, 'track')}
                    >
                      <div className="result-img-container">
                        <img 
                          src={track.album.images[2]?.url || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=80'} 
                          alt={track.album.name} 
                        />
                        <div className="play-overlay">
                          <Play size={16} fill="currentColor" />
                        </div>
                      </div>
                      <div className="result-info">
                        <h4>{track.name}</h4>
                        <p>{track.artists.map(a => a.name).join(', ')} • {track.album.name}</p>
                      </div>
                    </div>
                  ))
                ) : <p className="no-results">No tracks found.</p>
              )}

              {/* PLAYLISTS TAB */}
              {activeTab === 'playlists' && (
                results.playlists?.items?.length > 0 ? (
                  results.playlists.items.map((playlist) => (
                    <div 
                      key={playlist.id} 
                      className="result-item"
                      onClick={() => handleItemClick(playlist, 'playlist')}
                    >
                      <div className="result-img-container">
                        <img 
                          src={playlist.images[0]?.url || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=80'} 
                          alt={playlist.name} 
                        />
                        <div className="play-overlay">
                          <Play size={16} fill="currentColor" />
                        </div>
                      </div>
                      <div className="result-info">
                        <h4>{playlist.name}</h4>
                        <p>By {playlist.owner.display_name} • {playlist.tracks.total} tracks</p>
                      </div>
                    </div>
                  ))
                ) : <p className="no-results">No playlists found.</p>
              )}

              {/* ARTISTS TAB */}
              {activeTab === 'artists' && (
                results.artists?.items?.length > 0 ? (
                  results.artists.items.map((artist) => (
                    <div 
                      key={artist.id} 
                      className="result-item"
                      onClick={() => handleItemClick(artist, 'artist')}
                    >
                      <div className="result-img-container rounded-circle">
                        <img 
                          src={artist.images[2]?.url || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=80'} 
                          alt={artist.name} 
                        />
                        <div className="play-overlay">
                          <Play size={16} fill="currentColor" />
                        </div>
                      </div>
                      <div className="result-info">
                        <h4>{artist.name}</h4>
                        <p>Artist • {artist.followers.total.toLocaleString()} followers</p>
                      </div>
                    </div>
                  ))
                ) : <p className="no-results">No artists found.</p>
              )}
            </div>
          ) : (
            <p className="no-results">No results found for "{query}".</p>
          )}
        </div>
      </div>
    </div>
  );
}
