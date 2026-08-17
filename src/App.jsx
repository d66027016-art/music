import React, { useState, useEffect, useRef } from 'react';
import { spotify } from './utils/spotifyApi';
import { fetchBackgroundImage, determineVibe } from './utils/imageFetcher';
import Player from './components/Player';
import GenreSections, { SECTIONS } from './components/GenreSections';
import SearchModal from './components/SearchModal';
import Visualizer from './components/Visualizer';
import SettingsModal from './components/SettingsModal';
import { Music, Search, Sliders, LogOut } from 'lucide-react';

const DEFAULT_THEME = { name: 'Midnight Scarlet', hex: '#ff0055', class: 'theme-red' };

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(spotify.isAuthenticated());
  const [userProfile, setUserProfile] = useState(null);
  const [activeVibe, setActiveVibe] = useState('lofi');
  
  // Spotify Playback States
  const [playbackState, setPlaybackState] = useState(null);
  const [currentTrack, setCurrentTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [bpm, setBpm] = useState(120);
  const [currentUri, setCurrentUri] = useState(SECTIONS[0].spotifyUri); // start with Lofi playlist

  // Double-Background Cross-fade States
  const [bg0, setBg0] = useState({ url: '', credit: null });
  const [bg1, setBg1] = useState({ url: '', credit: null });
  const [activeBgIndex, setActiveBgIndex] = useState(0);

  // Layout Mods
  const [theme, setTheme] = useState(DEFAULT_THEME);
  const [visStyle, setVisStyle] = useState('waves');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const prevTrackId = useRef(null);
  const pollInterval = useRef(null);

  // Apply Theme color variable to Document Root
  useEffect(() => {
    document.documentElement.style.setProperty('--accent-color', theme.hex);
    // Convert hex to rgb for glow
    const hex = theme.hex.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    document.documentElement.style.setProperty('--accent-glow', `rgba(${r}, ${g}, ${b}, 0.35)`);
  }, [theme]);

  // Handle Spotify URL redirect callback (PKCE code exchange)
  useEffect(() => {
    const checkCallback = async () => {
      const clientId = '007a776c7ea34deb88a6c2010d8ea03d';
      const redirectUri = window.location.origin + '/';
      
      if (window.location.search.includes('code=')) {
        try {
          const token = await spotify.handleCallback(clientId, redirectUri);
          if (token) {
            setIsAuthenticated(true);
          }
        } catch (err) {
          console.error('Failed to handle PKCE redirect code exchange:', err);
          spotify.logout();
          setIsAuthenticated(false);
        }
      }
    };
    
    checkCallback();
  }, []);

  // Auto-redirect to Spotify Auth if not authenticated
  useEffect(() => {
    if (!isAuthenticated && !window.location.search.includes('code=')) {
      const clientId = '007a776c7ea34deb88a6c2010d8ea03d';
      const redirectUri = window.location.origin + '/';
      
      const triggerRedirect = async () => {
        try {
          const authUrl = await spotify.getAuthUrl(clientId, redirectUri);
          window.location.href = authUrl;
        } catch (err) {
          console.error('Failed to get Spotify Auth URL:', err);
        }
      };

      // Delay redirect slightly so the gorgeous loading animation is visible for a moment
      const delayFn = setTimeout(triggerRedirect, 800);
      return () => clearTimeout(delayFn);
    }
  }, [isAuthenticated]);

  // Set up background photo on initial mount based on default Vibe
  useEffect(() => {
    const loadInitialBackground = async () => {
      const img = await fetchBackgroundImage(SECTIONS[0].keywords, 'lofi');
      setBg0(img);
      setBg1(img);
      setActiveBgIndex(0);
    };
    loadInitialBackground();
  }, []);

  // Profile and Playback Synchronization
  useEffect(() => {
    if (!isAuthenticated) {
      if (pollInterval.current) clearInterval(pollInterval.current);
      return;
    }

    // Fetch user profile info
    spotify.getUserProfile()
      .then(setUserProfile)
      .catch((err) => console.warn('Could not fetch user profile:', err));

    // Initial check and 3s polling
    syncPlayback();
    pollInterval.current = setInterval(syncPlayback, 3000);

    // Event listener for expired sessions
    const handleLogoutEvent = () => {
      setIsAuthenticated(false);
      setUserProfile(null);
    };
    window.addEventListener('spotify_logout', handleLogoutEvent);

    return () => {
      if (pollInterval.current) clearInterval(pollInterval.current);
      window.removeEventListener('spotify_logout', handleLogoutEvent);
    };
  }, [isAuthenticated]);

  // Main sync function for Spotify playback state
  const syncPlayback = async () => {
    try {
      const data = await spotify.getPlaybackState();
      
      if (data && data.item) {
        setPlaybackState(data);
        setIsPlaying(data.is_playing);
        
        const track = data.item;
        const newTrackObj = {
          id: track.id,
          name: track.name,
          artist: track.artists.map(a => a.name).join(', '),
          album: track.album.name,
          albumArt: track.album.images[0]?.url,
          duration_ms: track.duration_ms
        };

        setCurrentTrack(newTrackObj);
        
        // If song changed, fetch new background image and tempo (BPM)
        if (track.id !== prevTrackId.current) {
          prevTrackId.current = track.id;
          
          // Get Tempo (BPM) for Visualizer
          spotify.getTrackTempo(track.id).then(setBpm);

          // Get Vibe category based on lyrics/meta
          const vibe = determineVibe(track.name, track.artists[0]?.name, activeVibe);
          
          // Fetch dynamic background photo according to song details (NON-AI real photography)
          const searchQuery = `${track.name} ${track.artists[0]?.name} music aesthetic`;
          handleBgTransition(searchQuery, vibe);
        }
      } else {
        // No active playback on device
        setPlaybackState(null);
        setIsPlaying(false);
      }
    } catch (err) {
      console.warn('Playback sync request error (normal if no active player session):', err);
    }
  };

  // Triggers smooth cross-fading of backgrounds
  const handleBgTransition = async (query, vibe) => {
    const newImage = await fetchBackgroundImage(query, vibe);
    
    if (activeBgIndex === 0) {
      setBg1(newImage);
      setActiveBgIndex(1);
    } else {
      setBg0(newImage);
      setActiveBgIndex(0);
    }
  };

  // Keyboard shortcut listener: Ctrl + K or Slash for Search
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey && e.key === 'k') || (e.key === '/')) {
        if (document.activeElement.tagName !== 'INPUT') {
          e.preventDefault();
          setIsSearchOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Handle station selection
  const handleSelectSection = async (section) => {
    setActiveVibe(section.id);
    setCurrentUri(section.spotifyUri);
    
    // Smooth crossfade to vibe-specific imagery
    handleBgTransition(section.keywords, section.id);

    // Try to trigger remote playback on active Spotify device
    if (isAuthenticated) {
      try {
        await spotify.play(section.spotifyUri);
        setTimeout(syncPlayback, 500);
      } catch (err) {
        console.warn('Remote play failed, falling back to Spotify Embed. error:', err.message);
      }
    }
  };

  // Play a specific item from search
  const handlePlaySearchItem = async (uri, metadata) => {
    setCurrentUri(uri);
    
    // Update track meta locally in case remote playback takes time to sync
    if (metadata) {
      setCurrentTrack(metadata);
      setIsPlaying(true);
      const query = `${metadata.name} ${metadata.artist} music landscape`;
      const vibe = determineVibe(metadata.name, metadata.artist, activeVibe);
      handleBgTransition(query, vibe);
    }

    if (isAuthenticated) {
      try {
        if (uri.includes('track')) {
          await spotify.play(null, uri);
        } else {
          await spotify.play(uri);
        }
        setTimeout(syncPlayback, 500);
      } catch (err) {
        console.warn('Could not launch search track on active device. Fallback to Embed. Error:', err);
      }
    }
  };

  const handleDisconnect = () => {
    spotify.logout();
    setIsAuthenticated(false);
    setUserProfile(null);
    setIsSettingsOpen(false);
  };

  // Login Screen Fallback
  if (!isAuthenticated) {
    return (
      <div className="setup-container">
        <div className="setup-card glass" style={{ border: '1px solid rgba(255, 0, 85, 0.25)', boxShadow: '0 0 40px rgba(255, 0, 85, 0.15)' }}>
          <div className="setup-logo" style={{ marginBottom: 0 }}>
            <div className="logo-glow" style={{ background: 'var(--accent-color)', boxShadow: '0 0 25px var(--accent-glow)' }}>
              <Music size={40} className="pulse-icon" />
            </div>
            <h1 style={{ marginTop: '20px' }}>Connecting to Spotify</h1>
            <p className="subtitle">Syncing your active music session...</p>
            <div className="search-status" style={{ padding: '24px 0 0 0' }}>
              <div className="spinner" style={{ 
                width: '36px', 
                height: '36px', 
                border: '3px solid rgba(255,255,255,0.05)', 
                borderTop: '3px solid var(--accent-color)', 
                borderRadius: '50%', 
                animation: 'spin 1s linear infinite' 
              }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Active Background variables
  const currentBgCredit = activeBgIndex === 0 ? bg0.credit : bg1.credit;

  return (
    <div className="app-container">
      {/* 24/7 Background Image Faders */}
      <div className="bg-layer-container">
        <div 
          className={`bg-layer ${activeBgIndex === 0 ? 'active' : ''}`}
          style={{ backgroundImage: `url(${bg0.url})` }}
        />
        <div 
          className={`bg-layer ${activeBgIndex === 1 ? 'active' : ''}`}
          style={{ backgroundImage: `url(${bg1.url})` }}
        />
        <div id="background-overlay" />
      </div>

      {/* Canvas Visualizer Overlay */}
      <Visualizer 
        isPlaying={isPlaying} 
        bpm={bpm} 
        style={visStyle} 
        accentColor={theme.hex} 
      />

      {/* Floating Background Image Credits */}
      {currentBgCredit && (
        <div className="bg-credit">
          Background photo by{' '}
          <a href={currentBgCredit.link} target="_blank" rel="noopener noreferrer">
            {currentBgCredit.name}
          </a>{' '}
          on Unsplash
        </div>
      )}

      {/* Navigation Header */}
      <header className="app-header glass">
        <div className="brand">
          <Music size={24} className="brand-icon pulse-icon" />
          <h1>BeatFlow 24/7</h1>
        </div>

        <div className="header-actions">
          {/* Quick Search Button */}
          <button className="btn-search-trigger" onClick={() => setIsSearchOpen(true)}>
            <Search size={16} />
            <span>Search music...</span>
            <kbd className="kbd">/</kbd>
          </button>

          {/* User Spotify badge */}
          {userProfile && (
            <div className="spotify-user-badge">
              {userProfile.images && userProfile.images[0] && (
                <img 
                  src={userProfile.images[0].url} 
                  alt={userProfile.display_name} 
                  className="user-avatar"
                />
              )}
              <span className="user-name">{userProfile.display_name}</span>
            </div>
          )}

          {/* Control Settings Trigger */}
          <button 
            className="btn-icon" 
            onClick={() => setIsSettingsOpen(true)}
            title="Open Control Panel"
          >
            <Sliders size={18} />
          </button>
        </div>
      </header>

      {/* Primary Dashboard Grid */}
      <main className="app-layout">
        {/* Left Side: Vibe sections */}
        <section className="dashboard-main">
          <GenreSections 
            activeVibe={activeVibe} 
            onSelectSection={handleSelectSection} 
          />
        </section>

        {/* Right Side: Player controller */}
        <aside className="dashboard-sidebar">
          <Player 
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            playbackState={playbackState}
            activeVibe={activeVibe}
            onTrackChange={setCurrentTrack}
            triggerPlaybackRefresh={syncPlayback}
            currentUri={currentUri}
          />
        </aside>
      </main>

      {/* Modals & Dialogs */}
      <SearchModal 
        isOpen={isSearchOpen} 
        onClose={() => setIsSearchOpen(false)} 
        onPlayItem={handlePlaySearchItem}
      />

      <SettingsModal 
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onDisconnect={handleDisconnect}
        activeTheme={theme}
        onSelectTheme={setTheme}
        activeVisStyle={visStyle}
        onSelectVisStyle={setVisStyle}
      />
    </div>
  );
}
export { App };
