import React, { useState } from 'react';
import { X, Save, LogOut, Check, Palette, Sparkles, Sliders } from 'lucide-react';

const THEME_COLORS = [
  { name: 'Midnight Scarlet', hex: '#ff0055', class: 'theme-red' },
  { name: 'Cyber Pink', hex: '#f10086', class: 'theme-pink' },
  { name: 'Neon Blue', hex: '#00f2fe', class: 'theme-blue' },
  { name: 'Emerald Glow', hex: '#10b981', class: 'theme-green' },
  { name: 'Vapor Purple', hex: '#a855f7', class: 'theme-purple' }
];

export default function SettingsModal({ 
  isOpen, 
  onClose, 
  onDisconnect, 
  activeTheme, 
  onSelectTheme, 
  activeVisStyle, 
  onSelectVisStyle 
}) {
  const [clientId, setClientId] = useState(localStorage.getItem('spotify_client_id') || '007a776c7ea34deb88a6c2010d8ea03d');
  const [unsplashKey, setUnsplashKey] = useState(localStorage.getItem('unsplash_access_key') || '');
  const [saveSuccess, setSaveSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSave = (e) => {
    e.preventDefault();
    localStorage.setItem('spotify_client_id', clientId.trim());
    
    if (unsplashKey.trim()) {
      localStorage.setItem('unsplash_access_key', unsplashKey.trim());
    } else {
      localStorage.removeItem('unsplash_access_key');
    }

    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
      onClose();
    }, 1000);
  };

  return (
    <div className="modal-backdrop">
      <div className="settings-modal glass slide-up">
        {/* Header */}
        <div className="modal-header">
          <h3>
            <Sliders size={20} className="modal-header-icon" />
            Control Center Settings
          </h3>
          <button className="btn-icon close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSave} className="settings-form">
          {/* Theme Color Picker */}
          <div className="settings-section">
            <h4>
              <Palette size={16} /> Theme Accent Color
            </h4>
            <div className="theme-options">
              {THEME_COLORS.map((color) => (
                <button
                  key={color.name}
                  type="button"
                  className={`theme-color-btn ${activeTheme.hex === color.hex ? 'active' : ''}`}
                  style={{ backgroundColor: color.hex }}
                  onClick={() => onSelectTheme(color)}
                  title={color.name}
                >
                  {activeTheme.hex === color.hex && <Check size={14} className="check-icon" />}
                </button>
              ))}
            </div>
            <p className="section-tip">Select a neon color palette to skin your dashboard interface.</p>
          </div>

          {/* Visualizer Style */}
          <div className="settings-section">
            <h4>
              <Sparkles size={16} /> Audio Visualizer Animation
            </h4>
            <div className="vis-options-grid">
              <button
                type="button"
                className={`vis-option-btn ${activeVisStyle === 'waves' ? 'active' : ''}`}
                onClick={() => onSelectVisStyle('waves')}
              >
                Neon Waves
              </button>
              <button
                type="button"
                className={`vis-option-btn ${activeVisStyle === 'orbit' ? 'active' : ''}`}
                onClick={() => onSelectVisStyle('orbit')}
              >
                Pulsing Orbit
              </button>
              <button
                type="button"
                className={`vis-option-btn ${activeVisStyle === 'bars' ? 'active' : ''}`}
                onClick={() => onSelectVisStyle('bars')}
              >
                Retro Equalizer
              </button>
            </div>
          </div>

          {/* Credentials Settings */}
          <div className="settings-section">
            <h4>API Access Configurations</h4>
            <div className="form-group">
              <label htmlFor="settings-clientId">Spotify Client ID</label>
              <input
                type="text"
                id="settings-clientId"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="glass-input"
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="settings-unsplash">Unsplash Access Key</label>
              <input
                type="password"
                id="settings-unsplash"
                value={unsplashKey}
                onChange={(e) => setUnsplashKey(e.target.value)}
                placeholder="Enter Access Key (leave empty for curated fallback)"
                className="glass-input"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="settings-actions">
            <button type="button" className="btn-danger-outline" onClick={onDisconnect}>
              <LogOut size={16} /> Disconnect Spotify
            </button>
            
            <button type="submit" className="btn-primary">
              {saveSuccess ? (
                <>
                  <Check size={16} /> Saved!
                </>
              ) : (
                <>
                  <Save size={16} /> Save Settings
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
