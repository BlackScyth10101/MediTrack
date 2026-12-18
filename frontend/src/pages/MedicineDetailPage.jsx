import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  ShoppingCart,
  Star,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

// Arogga-style detailed medicine page displaying product pack image, selec...
export default function MedicineDetailPage() {
  const { medicineId } = useParams();
  const [searchParams] = useSearchParams();
  const requestedOfferId = Number(searchParams.get('offer'));
  const { user } = useAuth();
  const { addItem } = useCart();
  const navigate = useNavigate();

  const [medicine, setMedicine] = useState(null);
  const [offers, setOffers] = useState([]);
  const [selectedOfferId, setSelectedOfferId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMedicine = () => {
    setLoading(true);
    setError('');
    api
      .getMedicineDetails(medicineId)
      .then((res) => {
        setMedicine(res.medicine);
        const list = res.offers || [];
        setOffers(list);
        const matched = list.find((o) => o.inventoryId === requestedOfferId);
        setSelectedOfferId(matched ? matched.inventoryId : (list.length ? list[0].inventoryId : null));
      })
      .catch((err) => setError(err.message || 'Failed to load medicine details.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMedicine();
  }, [medicineId]);

  if (loading) {
    return (
      <div className="container" style={{ paddingTop: '24px' }}>
        <div className="card">Loading medicine details...</div>
      </div>
    );
  }

  if (error || !medicine) {
    return (
      <div className="container" style={{ paddingTop: '24px' }}>
        <div className="alert alert-error">{error || 'Medicine not found.'}</div>
        <Link to="/customer" className="btn btn-outline btn-sm">
          <ArrowLeft size={14} />
          Back to Search
        </Link>
      </div>
    );
  }

  const activeOffer = offers.find((o) => o.inventoryId === selectedOfferId) || offers[0] || null;

  const monographSections = [
    { title: 'Indication', content: medicine.indications },
    { title: 'Pharmacology', content: medicine.pharmacology },
    { title: 'Dosage & Administration', content: medicine.dosageAdmin },
    { title: 'Interaction', content: medicine.interaction },
    { title: 'Contraindication', content: medicine.contraindications },
    { title: 'Side Effects', content: medicine.sideEffects },
    { title: 'Pregnancy & Lactation', content: medicine.pregnancyLactation },
    { title: 'Precautions & Warnings', content: medicine.precautions },
    { title: 'Overdose Effects', content: medicine.overdoseEffects },
    { title: 'Therapeutic Class', content: medicine.therapeuticCategory },
    { title: 'Storage Conditions', content: medicine.storageConditions },
  ];

  const handleAddAndGoToCart = (offer) => {
    addItem(offer);
    navigate('/cart');
  };

  return (
    <div className="container" style={{ paddingTop: '20px', paddingBottom: '40px', display: 'grid', gap: '20px' }}>
      {/* Arogga Breadcrumb */}
      <nav style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--muted)', flexWrap: 'wrap' }}>
        <Link to="/customer" style={{ color: '#0e8a7d', fontWeight: 600, textDecoration: 'none' }}>Home</Link>
        <ChevronRight size={14} />
        <Link to="/customer" style={{ color: '#0e8a7d', fontWeight: 600, textDecoration: 'none' }}>Medicine</Link>
        <ChevronRight size={14} />
        <span>{medicine.therapeuticCategory}</span>
        <ChevronRight size={14} />
        <strong style={{ color: 'var(--navy)' }}>{medicine.brandName}</strong>
      </nav>

      {/* Top 2-Column Hero Card (Arogga Style) */}
      <div
        className="card"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '28px',
          alignItems: 'start',
        }}
      >
        {/* Left: White Product Image Box */}
        <div
          style={{
            background: '#ffffff',
            border: '1px solid var(--border)',
            borderRadius: '12px',
            padding: '24px',
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '300px',
          }}
        >
          <img
            src={medicine.imageUrl || '/medicines/tablet-pack.svg'}
            alt={`${medicine.brandName} ${medicine.dosageStrength}`}
            style={{ width: '100%', maxWidth: '340px', maxHeight: '260px', objectFit: 'contain' }}
          />
        </div>

        {/* Right: Product Info, Price, Add To Cart, About this item */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            <h1 style={{ margin: 0, fontSize: '26px', fontWeight: 800, color: 'var(--navy)' }}>
              {medicine.brandName}
            </h1>
            <CheckCircle2 size={20} color="#0e8a7d" title="DGDA Standardized Master Medicine" />
          </div>

          <div style={{ fontSize: '14px', color: 'var(--muted)', fontWeight: 600 }}>
            {medicine.dosageStrength}
          </div>

          <div style={{ fontSize: '14.5px', color: '#0e8a7d', fontWeight: 700 }}>
            {medicine.manufacturer || 'Licensed Pharmaceutical Manufacturer'}
          </div>

          <div style={{ fontSize: '14px', color: '#334155' }}>
            Generic: <strong style={{ color: '#0e8a7d' }}>{medicine.genericName}</strong>
          </div>

          <div style={{ fontSize: '14px', color: activeOffer ? '#059669' : '#dc2626', fontWeight: 600 }}>
            Stock: {activeOffer ? `Available (${activeOffer.stockQuantity} units)` : 'Currently Out of Stock'}
          </div>

          {activeOffer && (
            <div style={{ fontSize: '13px', color: 'var(--muted)' }}>
              Pharmacy: <strong style={{ color: 'var(--navy)' }}>{activeOffer.pharmacyName}</strong> • Batch{' '}
              <code>{activeOffer.batchNo}</code> • Exp {activeOffer.expiryDate}
            </div>
          )}

          {/* Price & Add To Cart Row */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '14px',
              padding: '14px 0',
              borderTop: '1px solid var(--border)',
              borderBottom: '1px solid var(--border)',
              marginTop: '4px',
              flexWrap: 'wrap',
            }}
          >
            <div>
              {medicine.packInfo && (
                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--navy)' }}>
                  {medicine.packInfo}
                </div>
              )}
              <div style={{ fontSize: '26px', fontWeight: 800, color: 'var(--navy)', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <span>{activeOffer ? `Tk ${activeOffer.unitPrice.toFixed(2)}` : '—'}</span>
                {activeOffer?.discountPercent > 0 && activeOffer?.basePrice != null && (
                  <>
                    <span style={{ fontSize: '15px', color: 'var(--muted)', textDecoration: 'line-through', fontWeight: 500 }}>
                      Tk {Number(activeOffer.basePrice).toFixed(2)}
                    </span>
                    <span style={{ fontSize: '12px', background: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: '999px', fontWeight: 700 }}>
                      {activeOffer.discountPercent}% OFF
                    </span>
                  </>
                )}
                <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--muted)' }}> / unit</span>
              </div>
            </div>

            {activeOffer && (!user || user.role === 'CUSTOMER') && (
              <button
                type="button"
                className="btn btn-teal"
                style={{ padding: '12px 24px', fontSize: '15px' }}
                onClick={() => handleAddAndGoToCart(activeOffer)}
              >
                <ShoppingCart size={16} />
                Add To Cart
              </button>
            )}
          </div>

          {/* About this item */}
          <div>
            <h3 style={{ margin: '4px 0 6px 0', fontSize: '16px', color: 'var(--navy)' }}>
              About this item
            </h3>
            <p style={{ margin: 0, fontSize: '13.5px', lineHeight: 1.65, color: '#334155' }}>
              {medicine.indications}
            </p>
            <div style={{ marginTop: '8px', fontSize: '12px', color: '#b45309' }}>
              * Take medicine as advised by a registered physician.
            </div>
          </div>
        </div>
      </div>

      {/* MedEx Brief Description */}
      <div className="card" style={{ display: 'grid', gap: '16px' }}>
          <h2
            style={{
              margin: 0,
              fontSize: '19px',
              color: '#0e8a7d',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              borderBottom: '1px solid var(--border)',
              paddingBottom: '10px',
            }}
          >
            <FileText size={18} />
            Brief Description — {medicine.brandName} ({medicine.dosageStrength})
          </h2>

          {monographSections.map(({ title, content }) =>
            content ? (
              <section key={title}>
                <h4 style={{ margin: '0 0 4px 0', fontSize: '14.5px', color: '#0e8a7d', fontWeight: 700 }}>
                  {title}
                </h4>
                <p style={{ margin: 0, fontSize: '13.5px', lineHeight: 1.65, color: '#334155', whiteSpace: 'pre-line' }}>
                  {content}
                </p>
              </section>
            ) : null
          )}
      </div>
    </div>
  );
}
