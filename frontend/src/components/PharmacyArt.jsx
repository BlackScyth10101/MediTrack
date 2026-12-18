import React from 'react';

// Brand medical cross SVG mark displayed inside the header logo badge.
export function PharmacyCrossLogo() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="3" width="6" height="18" rx="2" fill="currentColor" />
      <rect x="3" y="9" width="18" height="6" rx="2" fill="currentColor" />
    </svg>
  );
}

// Custom vector illustration shown on the Login and Registration side panels.
export function AuthHealthcareIllustration() {
  return (
    <svg
      viewBox="0 0 360 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ width: '100%', maxWidth: '340px', margin: '14px auto', display: 'block' }}
      aria-hidden="true"
    >
      <rect x="12" y="18" width="336" height="144" rx="18" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.18)" />
      {/* Pharmacy building */}
      <rect x="36" y="54" width="84" height="82" rx="10" fill="rgba(255,255,255,0.15)" stroke="#5eead4" strokeWidth="1.5" />
      <rect x="68" y="34" width="20" height="20" rx="5" fill="#0e8a7d" />
      <path d="M78 38V50M72 44H84" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
      <rect x="52" y="74" width="20" height="18" rx="4" fill="rgba(255,255,255,0.28)" />
      <rect x="84" y="74" width="20" height="18" rx="4" fill="rgba(255,255,255,0.28)" />
      <rect x="66" y="106" width="24" height="30" rx="4" fill="rgba(94,234,212,0.4)" />

      {/* Connection line */}
      <path d="M128 95H192" stroke="#5eead4" strokeWidth="2.2" strokeDasharray="5 5" />
      <circle cx="160" cy="95" r="14" fill="#0e8a7d" stroke="#ffffff" strokeWidth="2" />
      <path d="M154 95L158 99L167 90" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

      {/* Pill & Batch Card */}
      <rect x="200" y="44" width="124" height="92" rx="12" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.25)" />
      <rect x="216" y="60" width="44" height="18" rx="9" fill="#5eead4" />
      <rect x="238" y="60" width="22" height="18" rx="0 9 9 0" fill="#ffffff" fillOpacity="0.85" />
      <rect x="216" y="88" width="90" height="8" rx="4" fill="rgba(255,255,255,0.45)" />
      <rect x="216" y="104" width="66" height="8" rx="4" fill="rgba(255,255,255,0.28)" />
      <rect x="216" y="120" width="48" height="7" rx="3.5" fill="#5eead4" fillOpacity="0.7" />
    </svg>
  );
}
