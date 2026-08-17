// Spotify API helper library for client-side PKCE Authorization Code flow

export const SPOTIFY_SCOPES = [
  'user-read-currently-playing',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-library-read',
  'streaming'
];

// Helper functions for PKCE cryptography
const generateRandomString = (length) => {
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const values = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(values).map((x) => possible[x % possible.length]).join('');
};

const sha256 = async (plain) => {
  const encoder = new TextEncoder();
  const data = encoder.encode(plain);
  return window.crypto.subtle.digest('SHA-256', data);
};

const base64urlencode = (buffer) => {
  return btoa(String.fromCharCode.apply(null, new Uint8Array(buffer)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
};

class SpotifyApi {
  constructor() {
    this.token = localStorage.getItem('spotify_access_token') || null;
    this.refreshToken = localStorage.getItem('spotify_refresh_token') || null;
    this.tokenExpiry = localStorage.getItem('spotify_token_expiry') || null;
  }

  // Get Spotify authorization URL with PKCE
  async getAuthUrl(clientId, redirectUri) {
    const codeVerifier = generateRandomString(64);
    localStorage.setItem('spotify_code_verifier', codeVerifier);

    const challengeBuffer = await sha256(codeVerifier);
    const codeChallenge = base64urlencode(challengeBuffer);

    const scopesEncoded = encodeURIComponent(SPOTIFY_SCOPES.join(' '));
    const redirectEncoded = encodeURIComponent(redirectUri);

    return `https://accounts.spotify.com/authorize?client_id=${clientId}&redirect_uri=${redirectEncoded}&scope=${scopesEncoded}&response_type=code&code_challenge_method=S256&code_challenge=${codeChallenge}&show_dialog=true`;
  }

  // Parse code from URL and exchange it for a Token
  async handleCallback(clientId, redirectUri) {
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');
    
    if (!code) return null;

    const codeVerifier = localStorage.getItem('spotify_code_verifier');
    if (!codeVerifier) {
      throw new Error('Code verifier not found in localStorage');
    }

    try {
      const payload = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: clientId,
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
          code_verifier: codeVerifier,
        }),
      };

      const response = await fetch('https://accounts.spotify.com/api/token', payload);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error_description || 'Failed to exchange authorization code for token');
      }

      this.saveSession(data);
      
      // Clean up code query parameters from URL
      window.history.pushState("", document.title, window.location.pathname + window.location.search.replace(/\??code=[^&]*&?/, ''));
      
      return this.token;
    } catch (err) {
      console.error('Error exchanging PKCE code:', err);
      this.logout();
      throw err;
    }
  }

  // Refreshes the access token using the stored refresh token
  async refreshAccessToken(clientId) {
    if (!this.refreshToken) {
      this.logout();
      throw new Error('No refresh token available');
    }

    try {
      const payload = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: clientId,
          grant_type: 'refresh_token',
          refresh_token: this.refreshToken,
        }),
      };

      const response = await fetch('https://accounts.spotify.com/api/token', payload);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error_description || 'Failed to refresh access token');
      }

      this.saveSession(data);
      return this.token;
    } catch (err) {
      console.error('Failed to refresh Spotify access token:', err);
      this.logout();
      window.dispatchEvent(new Event('spotify_logout'));
      throw err;
    }
  }

  saveSession(data) {
    this.token = data.access_token;
    if (data.refresh_token) {
      this.refreshToken = data.refresh_token;
      localStorage.setItem('spotify_refresh_token', this.refreshToken);
    }
    
    // Save token and calculated absolute expiry timestamp
    const expiryTime = new Date().getTime() + parseInt(data.expires_in) * 1000;
    this.tokenExpiry = expiryTime;

    localStorage.setItem('spotify_access_token', this.token);
    localStorage.setItem('spotify_token_expiry', expiryTime.toString());
  }

  // Check if token is present and not expired
  isAuthenticated() {
    if (!this.token) return false;
    // We check if it is expired or will expire in 30 seconds
    const isExpired = this.tokenExpiry && new Date().getTime() > (parseInt(this.tokenExpiry) - 30000);
    
    // If expired but we have refresh token, we allow it (the request helper will refresh it)
    if (isExpired && this.refreshToken) {
      return true; 
    }
    
    if (isExpired && !this.refreshToken) {
      this.logout();
      return false;
    }

    return true;
  }

  logout() {
    this.token = null;
    this.refreshToken = null;
    this.tokenExpiry = null;
    localStorage.removeItem('spotify_access_token');
    localStorage.removeItem('spotify_refresh_token');
    localStorage.removeItem('spotify_token_expiry');
    localStorage.removeItem('spotify_code_verifier');
  }

  // Internal helper for authorized requests
  async request(endpoint, options = {}) {
    const clientId = localStorage.getItem('spotify_client_id') || '007a776c7ea34deb88a6c2010d8ea03d';

    // 1. Silent Refresh if token is expired or close to it
    const isNearExpiry = this.tokenExpiry && new Date().getTime() > (parseInt(this.tokenExpiry) - 30000);
    if ((!this.token || isNearExpiry) && this.refreshToken) {
      try {
        await this.refreshAccessToken(clientId);
      } catch (err) {
        throw new Error('Session expired. Please reconnect Spotify.');
      }
    }

    if (!this.token) {
      throw new Error('Not authenticated with Spotify');
    }

    const headers = {
      'Authorization': `Bearer ${this.token}`,
      'Content-Type': 'application/json',
      ...options.headers
    };

    const response = await fetch(`https://api.spotify.com/v1${endpoint}`, {
      ...options,
      headers
    });

    // 204 No Content
    if (response.status === 204) {
      return { success: true };
    }

    // Handle token expiration/invalid token (401)
    if (response.status === 401) {
      if (this.refreshToken) {
        // Try refreshing once more and retry request
        try {
          const newToken = await this.refreshAccessToken(clientId);
          headers['Authorization'] = `Bearer ${newToken}`;
          const retryResponse = await fetch(`https://api.spotify.com/v1${endpoint}`, {
            ...options,
            headers
          });
          if (retryResponse.status === 204) return { success: true };
          return retryResponse.json();
        } catch (e) {
          this.logout();
          window.dispatchEvent(new Event('spotify_logout'));
          throw new Error('Session expired. Please reconnect.');
        }
      } else {
        this.logout();
        window.dispatchEvent(new Event('spotify_logout'));
        throw new Error('Session expired. Please reconnect.');
      }
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `HTTP ${response.status} error`);
    }

    return response.json();
  }

  // Get currently logged-in user profile
  getUserProfile() {
    return this.request('/me');
  }

  // Get user's current playback state
  getPlaybackState() {
    return this.request('/me/player');
  }

  // Get user's active devices
  getDevices() {
    return this.request('/me/player/devices');
  }

  // Control playback: Play
  async play(contextUri = null, uris = null, offsetIndex = 0) {
    const body = {};
    if (contextUri) {
      body.context_uri = contextUri;
      if (contextUri.includes('playlist') || contextUri.includes('album')) {
        body.offset = { position: offsetIndex };
      }
    } else if (uris) {
      body.uris = Array.isArray(uris) ? uris : [uris];
    }
    
    return this.request('/me/player/play', {
      method: 'PUT',
      body: JSON.stringify(body)
    });
  }

  // Control playback: Pause
  pause() {
    return this.request('/me/player/pause', { method: 'PUT' });
  }

  // Control playback: Skip to Next
  next() {
    return this.request('/me/player/next', { method: 'POST' });
  }

  // Control playback: Skip to Previous
  previous() {
    return this.request('/me/player/previous', { method: 'POST' });
  }

  // Control playback: Seek position (in milliseconds)
  seek(positionMs) {
    return this.request(`/me/player/seek?position_ms=${positionMs}`, { method: 'PUT' });
  }

  // Control playback: Volume percentage
  setVolume(volumePercent) {
    return this.request(`/me/player/volume?volume_percent=${volumePercent}`, { method: 'PUT' });
  }

  // Search Spotify Catalog
  search(query, types = 'track,playlist,artist', limit = 12) {
    const encodedQuery = encodeURIComponent(query);
    return this.request(`/search?q=${encodedQuery}&type=${types}&limit=${limit}`);
  }

  // Get Audio Features for a track (tempo/BPM)
  async getTrackTempo(trackId) {
    try {
      const data = await this.request(`/audio-features/${trackId}`);
      return data?.tempo || 120;
    } catch (e) {
      console.warn('Could not fetch tempo:', e);
      return 120;
    }
  }
}

export const spotify = new SpotifyApi();
