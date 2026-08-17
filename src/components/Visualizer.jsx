import React, { useEffect, useRef } from 'react';

export default function Visualizer({ 
  isPlaying = false, 
  bpm = 120, 
  style = 'waves', // 'waves', 'orbit', 'bars'
  accentColor = '#f10086' 
}) {
  const canvasRef = useRef(null);
  const animationRef = useRef(null);

  // Hex to RGB helper for drawing transparent glow
  const hexToRgb = (hex) => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : { r: 241, g: 0, b: 134 }; // default pink
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    // Handle resize
    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    // Animation variables
    let frame = 0;
    let particles = [];
    const particleCount = 40;

    // Initialize particles for bars/orbit styles
    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: Math.random() * 2 + 1,
        speedX: Math.random() * 0.4 - 0.2,
        speedY: Math.random() * -0.6 - 0.1,
        alpha: Math.random() * 0.5 + 0.1
      });
    }

    const rgb = hexToRgb(accentColor);
    const colorStr = `${rgb.r}, ${rgb.g}, ${rgb.b}`;

    // Loop
    const draw = () => {
      if (!ctx || !canvas) return;
      
      // Clear canvas with a very slight trailing black overlay for motion blur
      ctx.fillStyle = 'rgba(10, 10, 15, 0.08)';
      ctx.fillRect(0, 0, width, height);

      // Calculate beat factor based on BPM
      // 120 BPM = 2 beats per second. So beat interval is 500ms
      const beatsPerSecond = bpm / 60;
      const t = Date.now() / 1000;
      
      // Pulse expands on the beat
      // Math.sin(t * beatsPerSecond * Math.PI) ranges -1 to 1.
      // We take absolute value to make it peak twice per full cycle (representing beats)
      const beatPulse = isPlaying 
        ? Math.abs(Math.sin(t * beatsPerSecond * Math.PI)) 
        : 0.1; // slow passive state when paused

      // Particle simulation (stars rising)
      ctx.fillStyle = `rgba(${colorStr}, 0.3)`;
      particles.forEach((p) => {
        // Draw particle
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * (1 + beatPulse * 0.5), 0, Math.PI * 2);
        ctx.fill();

        // Update particle
        if (isPlaying) {
          p.x += p.speedX * (1 + beatPulse * 2);
          p.y += p.speedY * (1 + beatPulse * 3);
        } else {
          p.x += p.speedX * 0.2;
          p.y += p.speedY * 0.2;
        }

        // Wrap around borders
        if (p.y < 0) {
          p.y = height;
          p.x = Math.random() * width;
        }
        if (p.x < 0 || p.x > width) {
          p.x = Math.random() * width;
        }
      });

      // STYLE 1: NEON SINE WAVES (Horizontal Flow)
      if (style === 'waves') {
        const waveCount = 3;
        for (let w = 0; w < waveCount; w++) {
          ctx.beginPath();
          ctx.lineWidth = w === 0 ? 3 : 1.5;
          ctx.strokeStyle = `rgba(${colorStr}, ${0.5 - w * 0.15})`;
          ctx.shadowBlur = w === 0 ? 15 : 0;
          ctx.shadowColor = accentColor;

          const waveOffset = w * 40;
          const frequency = 0.003 - w * 0.0005;
          const amplitude = (50 + w * 20) * (0.6 + beatPulse * 0.6);

          for (let x = 0; x < width; x += 4) {
            // Compute y using sine waves
            const angle = x * frequency + (frame * 0.02 * (1 + beatPulse)) + waveOffset;
            const y = height * 0.75 + Math.sin(angle) * amplitude;
            
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.shadowBlur = 0; // reset glow
        }
      }

      // STYLE 2: PULSING ORBIT (Radial Bars)
      else if (style === 'orbit') {
        const centerX = width / 2;
        const centerY = height / 2;
        const baseRadius = Math.min(width, height) * 0.25;
        const radius = baseRadius * (1 + beatPulse * 0.08); // pulse orbit size

        const barCount = 90;
        ctx.shadowBlur = 10;
        ctx.shadowColor = accentColor;

        for (let i = 0; i < barCount; i++) {
          const angle = (i / barCount) * Math.PI * 2 + (frame * 0.001);
          
          // Generate procedural bar heights using sinusoids and the beat
          const noise = Math.sin(i * 0.2 + frame * 0.05) * Math.cos(i * 0.05 - frame * 0.02);
          const barHeight = (25 + Math.abs(noise) * 70) * (0.5 + beatPulse * 0.8);

          const startX = centerX + Math.cos(angle) * radius;
          const startY = centerY + Math.sin(angle) * radius;
          const endX = centerX + Math.cos(angle) * (radius + barHeight);
          const endY = centerY + Math.sin(angle) * (radius + barHeight);

          ctx.beginPath();
          ctx.strokeStyle = `rgba(${colorStr}, ${0.4 + (barHeight / 100) * 0.6})`;
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.moveTo(startX, startY);
          ctx.lineTo(endX, endY);
          ctx.stroke();
        }
        ctx.shadowBlur = 0;

        // Draw inner glowing core
        ctx.beginPath();
        const grad = ctx.createRadialGradient(centerX, centerY, radius * 0.8, centerX, centerY, radius);
        grad.addColorStop(0, `rgba(${colorStr}, 0.0)`);
        grad.addColorStop(0.5, `rgba(${colorStr}, 0.05)`);
        grad.addColorStop(1, `rgba(${colorStr}, 0.15)`);
        ctx.fillStyle = grad;
        ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // STYLE 3: RETRO EQUALIZER (Vertical Bars)
      else if (style === 'bars') {
        const barWidth = Math.max(12, width / 70);
        const gap = 4;
        const totalBarWidth = barWidth + gap;
        const barsCount = Math.floor(width / totalBarWidth);
        const padding = (width - (barsCount * totalBarWidth)) / 2;

        ctx.shadowBlur = 8;
        ctx.shadowColor = accentColor;

        for (let i = 0; i < barsCount; i++) {
          const x = padding + i * totalBarWidth;
          
          // Generate procedural wave profile for the spectrum
          const distFromCenter = Math.abs(i - barsCount / 2) / (barsCount / 2);
          const factor = Math.max(0, 1 - distFromCenter * 1.5); // taper off at edges
          
          const noise = Math.sin(i * 0.15 + frame * 0.06) * Math.sin(i * 0.05 - frame * 0.03);
          const maxH = height * 0.35 * factor;
          const barHeight = Math.max(10, (15 + Math.abs(noise) * maxH) * (0.4 + beatPulse * 0.8));

          // Draw neon bar
          const y = height - barHeight;
          
          // Gradient for the bar
          const grad = ctx.createLinearGradient(x, height, x, y);
          grad.addColorStop(0, `rgba(${colorStr}, 0.1)`);
          grad.addColorStop(0.5, `rgba(${colorStr}, 0.5)`);
          grad.addColorStop(1, `rgba(${colorStr}, 0.9)`);

          ctx.fillStyle = grad;
          ctx.fillRect(x, y, barWidth, barHeight);
        }
        ctx.shadowBlur = 0;
      }

      frame++;
      animationRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [isPlaying, bpm, style, accentColor]);

  return (
    <canvas 
      ref={canvasRef} 
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        zIndex: -1,
        pointerEvents: 'none',
        opacity: 0.35,
        transition: 'opacity 1s ease'
      }}
    />
  );
}
export { Visualizer };
