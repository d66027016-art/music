import React from 'react';
import { Sunset, Radio, CupSoda, Flame, BookOpen } from 'lucide-react';

const SECTIONS = [
  {
    id: 'lofi',
    name: 'Lofi Chill',
    icon: Sunset,
    description: 'Relax, focus, or study with cozy bedroom beats and warm ambient sounds.',
    spotifyUri: 'spotify:playlist:37i9dQZF1DWWGFQLnwXJ31',
    keywords: 'lofi cozy bedroom coffee rain room sunset',
    colorClass: 'accent-lofi',
    gradient: 'linear-gradient(135deg, rgba(255, 126, 179, 0.2) 0%, rgba(255, 180, 162, 0.2) 100%)'
  },
  {
    id: 'synthwave',
    name: 'Synthwave Grid',
    icon: Radio,
    description: 'Retro-futuristic synth beats, neon horizons, and electronic vibes for coding.',
    spotifyUri: 'spotify:playlist:37i9dQZF1DXdLTE7WyqCOQ',
    keywords: 'cyberpunk neon synthwave retro outrun city night',
    colorClass: 'accent-synthwave',
    gradient: 'linear-gradient(135deg, rgba(241, 0, 134, 0.2) 0%, rgba(0, 242, 254, 0.2) 100%)'
  },
  {
    id: 'jazz',
    name: 'Rainy Jazz Cafe',
    icon: CupSoda,
    description: 'Warm acoustic jazz, vinyl crackles, and sophisticated night melodies.',
    spotifyUri: 'spotify:playlist:37i9dQZF1DWVqF6FSufFkJ',
    keywords: 'jazz cafe record player whiskey bar rainy city street',
    colorClass: 'accent-jazz',
    gradient: 'linear-gradient(135deg, rgba(230, 150, 40, 0.2) 0%, rgba(120, 80, 20, 0.2) 100%)'
  },
  {
    id: 'rock',
    name: 'Energy Rock',
    icon: Flame,
    description: 'High-voltage electric guitar anthems, grunge, and alt-rock to energize.',
    spotifyUri: 'spotify:playlist:37i9dQZF1DX82Zzp6wUwqA',
    keywords: 'rock concert guitar stage smoke neon red lights crowd',
    colorClass: 'accent-rock',
    gradient: 'linear-gradient(135deg, rgba(242, 1, 1, 0.2) 0%, rgba(60, 0, 0, 0.2) 100%)'
  },
  {
    id: 'classical',
    name: 'Ambient Classical',
    icon: BookOpen,
    description: 'Deep orchestral focus, classical piano, and starry natural soundscapes.',
    spotifyUri: 'spotify:playlist:37i9dQZF1DWWEJl22Z97L8',
    keywords: 'classical library grand piano ancient forest starry sky night',
    colorClass: 'accent-classical',
    gradient: 'linear-gradient(135deg, rgba(0, 180, 219, 0.2) 0%, rgba(0, 131, 176, 0.2) 100%)'
  }
];

export default function GenreSections({ activeVibe, onSelectSection }) {
  return (
    <div className="sections-container">
      <div className="section-header-row">
        <h2>24/7 Vibe Stations</h2>
        <span className="live-pill-global">
          <span className="live-dot-global"></span>
          BROADCASTING 24/7
        </span>
      </div>
      
      <div className="sections-grid">
        {SECTIONS.map((section) => {
          const IconComp = section.icon;
          const isActive = activeVibe === section.id;
          
          return (
            <div 
              key={section.id}
              className={`section-card glass ${section.colorClass} ${isActive ? 'active' : ''}`}
              style={{ '--card-gradient': section.gradient }}
              onClick={() => onSelectSection(section)}
            >
              <div className="section-glow"></div>
              
              <div className="card-top">
                <div className="icon-wrapper">
                  <IconComp size={24} />
                </div>
                {isActive && (
                  <span className="live-badge">
                    <span className="pulse-dot"></span>
                    LIVE
                  </span>
                )}
              </div>
              
              <div className="card-body">
                <h3>{section.name}</h3>
                <p>{section.description}</p>
              </div>

              <div className="card-hover-border"></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
export { SECTIONS };
