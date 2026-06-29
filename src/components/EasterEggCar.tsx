'use client';

import React, { useEffect, useState } from 'react';

export default function EasterEggCar() {
  const [isDriving, setIsDriving] = useState(false);
  const [direction, setDirection] = useState<'ltr' | 'rtl'>('ltr'); // Drive left-to-right or right-to-left
  const [laneY, setLaneY] = useState(80); // percentage height from top (e.g. bottom 20%)

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;

    const scheduleNextDrive = () => {
      // Random delay between 1 and 3 minutes (60,000ms to 180,000ms)
      const randomTime = Math.floor(Math.random() * (180000 - 60000)) + 60000;
      
      timeoutId = setTimeout(() => {
        // Randomize direction
        setDirection(Math.random() > 0.5 ? 'ltr' : 'rtl');
        // Randomize lane position (wider range from 10% to 85% Y height)
        setLaneY(Math.floor(Math.random() * 75) + 10);
        
        setIsDriving(true);
      }, randomTime);
    };

    // Only set up the timer if not currently driving
    if (!isDriving) {
      scheduleNextDrive();
    }

    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [isDriving]);

  const handleAnimationEnd = () => {
    setIsDriving(false);
  };

  if (!isDriving) return null;

  return (
    <>
      <style>{`
        @keyframes drive-ltr {
          0% {
            transform: translateX(-200px) scaleX(-1);
          }
          100% {
            transform: translateX(calc(100vw + 200px)) scaleX(-1);
          }
        }
        @keyframes drive-rtl {
          0% {
            transform: translateX(calc(100vw + 200px)) scaleX(1);
          }
          100% {
            transform: translateX(-200px) scaleX(1);
          }
        }
        @keyframes pixel-bounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-1px); }
        }
      `}</style>
      <div
        key={`${direction}-${laneY}`}
        onAnimationEnd={handleAnimationEnd}
        className="fixed pointer-events-none z-[1] left-0"
        style={{
          top: `${laneY}%`,
          animationName: direction === 'ltr' ? 'drive-ltr' : 'drive-rtl',
          animationDuration: '6s', // Cozy cruising speed
          animationTimingFunction: 'linear',
          animationFillMode: 'forwards',
        }}
      >
        {/* Step-end animation gives a true retro 1px suspension bounce */}
        <div style={{ animation: 'pixel-bounce 0.16s infinite step-end' }}>
          <img
            src="/pixel_cat_ae86.png"
            alt="Pixel Cat AE86"
            className="w-36 h-36 object-contain"
          />
        </div>
      </div>
    </>
  );
}
