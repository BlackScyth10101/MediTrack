import React from 'react';
import {
  ShieldCheck,
  HeartPulse,
  BadgeCheck,
  Pill,
  ArrowUpDown,
  Calendar,
} from 'lucide-react';

// Global footer containing the About MediTrack Network section and trust h...
export default function Footer() {
  return (
    <footer className="footer" id="about">
      <div className="container">
        <div className="footer-about-grid">
          <div className="footer-about-intro">
            <div className="flex-row" style={{ marginBottom: '10px' }}>
              <ShieldCheck size={20} color="#5eead4" />
              <h3 style={{ margin: 0, color: '#ffffff', fontSize: '18px' }}>
                About MediTrack Network
              </h3>
            </div>
            <p style={{ color: '#cbd5e1', fontSize: '13.5px', lineHeight: 1.65 }}>
              MediTrack connects patients directly with licensed neighborhood pharmacies for
              transparent pricing, verified medicine batches, and upfront expiry visibility.
            </p>
            <div className="footer-badges">
              <div className="footer-badge-item">
                <ShieldCheck size={16} color="#5eead4" />
                <div>
                  <strong>100% License-Verified</strong>
                  <span>DGDA-approved local pharmacies</span>
                </div>
              </div>
              <div className="footer-badge-item">
                <Calendar size={16} color="#5eead4" />
                <div>
                  <strong>Batch &amp; Expiry Visible</strong>
                  <span>Verify shelf-life upfront</span>
                </div>
              </div>
            </div>
          </div>

          <div className="footer-pillars">
            <h4 style={{ margin: '0 0 12px', color: '#e2e8f0', fontSize: '14px' }}>
              Why MediTrack Network?
            </h4>
            <div className="footer-pillar-list">
              <div className="footer-pillar-item">
                <BadgeCheck size={17} color="#5eead4" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong>Licensed Community Pharmacies</strong>
                  <p>Every pharmacy trade license is verified before listing stock.</p>
                </div>
              </div>
              <div className="footer-pillar-item">
                <Pill size={17} color="#5eead4" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong>Standardized Clinical Catalog</strong>
                  <p>Consistent generic names, dosages &amp; safety contraindications.</p>
                </div>
              </div>
              <div className="footer-pillar-item">
                <ArrowUpDown size={17} color="#5eead4" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong>Transparent Offer Comparison</strong>
                  <p>Compare competing offers by price &amp; shelf-life.</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <div className="flex-row">
            <ShieldCheck size={15} color="#5eead4" />
            <span>
              <strong style={{ color: '#e2e8f0' }}>MediTrack</strong> — Decentralized Multi-Vendor
              Online Pharmacy Network
            </span>
          </div>
          <div className="flex-row">
            <HeartPulse size={15} color="#5eead4" />
            <span>Verified Community Pharmacies • Transparent Batch &amp; Expiry Data</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
