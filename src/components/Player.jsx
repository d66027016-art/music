import React, { useState, useEffect, useRef } from 'react';
import { spotify } from '../utils/spotifyApi';
import { 
  Play, Pause, SkipForward, SkipBack, Shuffle, Repeat, 
  Volume2, VolumeX, Smartphone, RefreshCw, Layers, Monitor, ExternalLink
} from 'lucide-react';

export default function Player({ 
  currentTrack, 
  isPlaying, 
  playbackState, 
  activeVibe, 
  onTrackChange, 
  triggerPlaybackRefresh,
  currentUri // the URI of the active playlist/track to show in Embed
}) {
  const [volume, setVolume] = useState(50);
  const [isMuted, setIsMuted] = useState(false);
  const [progressMs, setProgressMs] = useState(0);
  const [durationMs, setDurationMs] = useState(1);
  const [devices, setDevices] = useState([]);
  const [showDevices, setShowDevices] = useState(false);
  const [playerMode, setPlayerMode] = useState('embed'); // 'remote' or 'embed'
  const [isHovered, setIsHovered] = useState(false);

  const progressInterval = useRef(null);

  // Sync progress state from playbackState
  useEffect(() => {
    if (playbackState) {
      setProgressMs(playbackState.progress_ms || 0);
      setDurationMs(playbackState.item?.duration_ms || 1);
      setVolume(playbackState.device?.volume_percent ?? 50);
      
      // Auto-switch player mode based on premium check if desired,
      // but let's let the user toggle.
      // If we are actively playing on a device, we can show remote control.
      if (playbackState.device && playerMode === 'embed' && !currentUri) {
        // If there's an active device, we can prompt remote control, but we keep default embed.
      }
    }
  }, [playbackState]);

  // Tick the progress bar locally when playing in remote mode
  useEffect(() => {
    if (progressInterval.current) clearInterval(progressInterval.current);

    if (isPlaying && playerMode === 'remote') {
      progressInterval.current = setInterval(() => {
        setProgressMs((prev) => {
          if (prev >= durationMs) {
            triggerPlaybackRefresh();
            return durationMs;
          }
          return prev + 1000;
        });
      }, 1000);
    }

    return () => {
      if (progressInterval.current) clearInterval(progressInterval.current);
    };
  }, [isPlaying, durationMs, playerMode]);

  // Fetch available devices
  const fetchDevices = async () => {
    try {
      const data = await spotify.getDevices();
      setDevices(data.devices || []);
    } catch (err) {
      console.error('Error fetching devices:', err);
    }
  };

  useEffect(() => {
    if (playerMode === 'remote') {
      fetchDevices();
      const interval = setInterval(fetchDevices, 10000);
      return () => clearInterval(interval);
    }
  }, [playerMode]);

  // Format milliseconds to MM:SS
  const formatTime = (ms) => {
    const totalSecs = Math.floor(ms / 1000);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  // Safe playback action executor
  const executePlayerAction = async (actionFn) => {
    try {
      await actionFn();
      // Give Spotify 400ms to process before updating state
      setTimeout(triggerPlaybackRefresh, 400);
    } catch (err) {
      console.warn('Action failed. Likely because user is Spotify Free or has no active device.', err);
      // Auto-switch to embed mode or alert
      if (err.message.includes('403') || err.message.includes('Premium')) {
        alert('Spotify API playback control is only available for Spotify Premium users. We have switched your player to "Browser Embed" mode so you can listen directly!');
        setPlayerMode('embed');
      } else {
        alert(`Playback control error: ${err.message}. Make sure your Spotify app is open and active!`);
      }
    }
  };

  const handlePlayPause = () => {
    if (isPlaying) {
      executePlayerAction(() => spotify.pause());
    } else {
      executePlayerAction(() => spotify.play());
    }
  };

  const handleNext = () => executePlayerAction(() => spotify.next());
  const handlePrev = () => executePlayerAction(() => spotify.previous());

  const handleSeek = (e) => {
    const value = parseInt(e.target.value);
    setProgressMs(value);
    executePlayerAction(() => spotify.seek(value));
  };

  const handleVolumeChange = (e) => {
    const val = parseInt(e.target.value);
    setVolume(val);
    executePlayerAction(() => spotify.setVolume(val));
  };

  const toggleMute = () => {
    if (isMuted) {
      executePlayerAction(() => spotify.setVolume(volume));
      setIsMuted(false);
    } else {
      executePlayerAction(() => spotify.setVolume(0));
      setIsMuted(true);
    }
  };

  // Convert Spotify URI to Embed URL
  const getEmbedUrl = (uri) => {
    if (!uri) {
      // Default fallback playlist (Chill Lofi Beats)
      return 'https://open.spotify.com/embed/playlist/37i9dQZF1DWWGFQLnwXJ31?utm_source=generator&theme=0';
    }
    
    // Parse URI like spotify:playlist:xxxx or spotify:track:xxxx
    const parts = uri.split(':');
    const type = parts[1];
    const id = parts[2];
    
    return `https://open.spotify.com/embed/${type}/${id}?utm_source=generator&theme=0`;
  };

  return (
    <div className="player-wrapper glass">
      {/* Player Mode Tabs */}
      <div className="player-tabs">
        <button 
          className={`tab-btn ${playerMode === 'embed' ? 'active' : ''}`}
          onClick={() => setPlayerMode('embed')}
        >
          <Layers size={14} /> Browser Embed (Free & Premium)
        </button>
        <button 
          className={`tab-btn ${playerMode === 'remote' ? 'active' : ''}`}
          onClick={() => {
            setPlayerMode('remote');
            triggerPlaybackRefresh();
          }}
        >
          <Monitor size={14} /> Spotify Remote Control (Premium Only)
        </button>
      </div>

      {playerMode === 'embed' ? (
        /* ================= BROWSER EMBED PLAYER ================= */
        <div className="embed-container">
          <iframe
            src={getEmbedUrl(currentUri)}
            width="100%"
            height="352"
            frameBorder="0"
            allowFullScreen=""
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
            title="Spotify Web Embed Player"
            className="spotify-iframe"
          ></iframe>
          <div className="embed-tip">
            <span>💡 Click Play inside the box above. Log in inside the frame to play full tracks!</span>
          </div>
        </div>
      ) : (
        /* ================= SPOTIFY REMOTE CONTROLLER ================= */
        <div className="remote-container">
          {currentTrack ? (
            <div className="track-details">
              <div 
                className="album-art-container"
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
              >
                <img 
                  src={currentTrack.albumArt || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=300'} 
                  alt={currentTrack.album} 
                  className={`album-art ${isPlaying ? 'spinning' : ''}`}
                />
                <div className="vinyl-center"></div>
              </div>

              <div className="track-meta">
                <div className="track-title-container">
                  <h2 className={currentTrack.name.length > 20 ? 'marquee' : ''}>
                    {currentTrack.name}
                  </h2>
                </div>
                <p className="track-artist">{currentTrack.artist}</p>
                <p className="track-album">{currentTrack.album}</p>
              </div>
            </div>
          ) : (
            <div className="no-track">
              <div className="disc-placeholder">
                <Smartphone size={32} className="pulse-icon" />
              </div>
              <h3>No Active Playback Detected</h3>
              <p>Start playing music on Spotify or connect a device below.</p>
              <button onClick={triggerPlaybackRefresh} className="btn-secondary btn-sm">
                <RefreshCw size={14} /> Refresh State
              </button>
            </div>
          )}

          {/* Controls Panel */}
          {currentTrack && (
            <div className="playback-controls">
              {/* Progress Slider */}
              <div className="progress-bar-container">
                <span className="time-label">{formatTime(progressMs)}</span>
                <input
                  type="range"
                  min="0"
                  max={durationMs}
                  value={progressMs}
                  onChange={handleSeek}
                  className="slider progress-slider"
                />
                <span className="time-label">{formatTime(durationMs)}</span>
              </div>

              {/* Player Buttons */}
              <div className="control-buttons">
                <button 
                  className={`btn-icon ${playbackState?.shuffle_state ? 'active' : ''}`}
                  onClick={() => executePlayerAction(() => spotify.request(`/me/player/shuffle?state=${!playbackState?.shuffle_state}`, { method: 'PUT' }))}
                  title="Shuffle"
                >
                  <Shuffle size={18} />
                </button>
                <button className="btn-icon" onClick={handlePrev} title="Previous">
                  <SkipBack size={20} />
                </button>
                <button 
                  className="btn-icon play-pause-btn" 
                  onClick={handlePlayPause}
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="play-icon-offset" />}
                </button>
                <button className="btn-icon" onClick={handleNext} title="Next">
                  <SkipForward size={20} />
                </button>
                <button 
                  className={`btn-icon ${playbackState?.repeat_state !== 'off' ? 'active' : ''}`}
                  onClick={() => {
                    const nextState = playbackState?.repeat_state === 'off' ? 'context' : playbackState?.repeat_state === 'context' ? 'track' : 'off';
                    executePlayerAction(() => spotify.request(`/me/player/repeat?state=${nextState}`, { method: 'PUT' }));
                  }}
                  title="Repeat"
                >
                  <Repeat size={18} />
                </button>
              </div>

              {/* Volume & Devices */}
              <div className="extra-controls">
                <div className="volume-container">
                  <button className="btn-icon volume-btn" onClick={toggleMute}>
                    {isMuted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
                  </button>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={isMuted ? 0 : volume}
                    onChange={handleVolumeChange}
                    className="slider volume-slider"
                  />
                </div>

                <div className="devices-dropdown-container">
                  <button 
                    className={`btn-icon ${showDevices ? 'active' : ''}`} 
                    onClick={() => {
                      setShowDevices(!showDevices);
                      if (!showDevices) fetchDevices();
                    }}
                    title="Available Devices"
                  >
                    <Smartphone size={16} />
                  </button>

                  {showDevices && (
                    <div className="devices-list glass slide-up">
                      <div className="devices-header">
                        <h4>Connect to a device</h4>
                        <button className="btn-icon btn-sm" onClick={fetchDevices}>
                          <RefreshCw size={12} />
                        </button>
                      </div>
                      {devices.length > 0 ? (
                        devices.map((device) => (
                          <div 
                            key={device.id} 
                            className={`device-item ${device.is_active ? 'active' : ''}`}
                            onClick={async () => {
                              try {
                                await spotify.request('/me/player', {
                                  method: 'PUT',
                                  body: JSON.stringify({ device_ids: [device.id], play: true })
                                });
                                setShowDevices(false);
                                setTimeout(triggerPlaybackRefresh, 600);
                              } catch (err) {
                                alert(`Failed to switch device: ${err.message}`);
                              }
                            }}
                          >
                            <Monitor size={14} className="device-icon" />
                            <div className="device-info">
                              <span className="device-name">{device.name}</span>
                              <span className="device-type">{device.type}</span>
                            </div>
                            {device.is_active && <span className="active-badge">Active</span>}
                          </div>
                        ))
                      ) : (
                        <div className="no-devices">
                          <p>No active devices found.</p>
                          <a 
                            href="https://open.spotify.com" 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="link-highlight"
                          >
                            Open Spotify Web Player <ExternalLink size={10} />
                          </a>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
