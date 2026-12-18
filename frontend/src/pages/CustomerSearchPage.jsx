import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  ArrowUpDown,
  Pill,
  ShoppingCart,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

const QUICK_FILTERS = [
  { label: 'All Medicines', query: '' },
  { label: 'Paracetamol', query: 'Paracetamol' },
  { label: 'Omeprazole', query: 'Omeprazole' },
  { label: 'Azithromycin', query: 'Azithromycin' },
  { label: 'Metformin', query: 'Metformin' },
  { label: 'Insulin', query: 'Insulin' },
  { label: 'Vitamin D3', query: 'Cholecalciferol' },
  { label: 'Syrup', query: 'Syrup' },
];

const SORT_OPTIONS = [
  { key: 'price', label: 'Lowest Price' },
  { key: 'price_desc', label: 'Highest Price' },
  { key: 'expiry', label: 'Nearest Expiry' },
];

// Computes whole calendar days remaining until a batch expiry date string.
function daysUntil(dateStr) {
  const diffMs = new Date(dateStr).getTime() - Date.now();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

// Customer catalog search page displaying Arogga-style compact medicine ca...
export default function CustomerSearchPage({ refreshSignal = 0 }) {
  const { user } = useAuth();
  const { addItem } = useCart();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('');
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Queries GET /api/medicines/search with the selected text filter and sort...
  const runSearch = async (searchText, sortStrategy) => {
    setLoading(true);
    setError('');
    try {
      const data = await api.searchMedicines(searchText, sortStrategy);
      setOffers(data.offers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Re-fetch offers automatically when sort strategy changes or a checkout completes
  useEffect(() => {
    runSearch(query, sort);
  }, [sort, refreshSignal]);

  // Handles the search bar form submission.
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    runSearch(query, sort);
  };

  // Applies a quick-filter therapeutic chip and triggers an immediate search.
  const handleChipClick = (chipQuery) => {
    setQuery(chipQuery);
    runSearch(chipQuery, sort);
  };

  return (
    <>
      <section className="hero-section-clean">
        <div className="container">
          <div className="hero-photo-card">
            <img
              src="/hero-pharmacy.jpg"
              alt="Pharmacist handing medicine to a customer at a community pharmacy counter"
            />
          </div>
        </div>
      </section>

      <div className="container" id="catalog">
        <div className="search-panel">
          <form onSubmit={handleSubmit} className="search-bar-row">
            <div className="search-input-wrap">
              <Search size={18} color="#5b7088" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search generic name, brand name, or therapeutic category (e.g., Paracetamol, Seclo)..."
              />
            </div>

            <button type="submit" className="btn btn-teal" disabled={loading}>
              <Search size={16} />
              {loading ? 'Searching...' : 'Search Catalog'}
            </button>
          </form>

          <div className="strategy-pills">
            <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--muted)' }}>
              Sort By:
            </span>
            {SORT_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`strategy-pill ${sort === opt.key ? 'active' : ''}`}
                onClick={() => setSort((prev) => (prev === opt.key ? '' : opt.key))}
              >
                <ArrowUpDown size={13} />
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="cat-strip">
          {QUICK_FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              className={`cat-chip ${query === f.query ? 'active' : ''}`}
              onClick={() => handleChipClick(f.query)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {offers.length === 0 && !loading ? (
          <div className="card" style={{ textAlign: 'center', padding: '40px 20px' }}>
            <Pill size={36} color="#94a3b8" style={{ marginBottom: '10px' }} />
            <h3>No Matching Active Offers</h3>
            <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: '6px' }}>
              Only active, in-stock, non-expired batches from verified pharmacies are listed.
            </p>
          </div>
        ) : (
          <div className="offer-grid">
            {offers.map((offer) => (
              <article
                key={offer.inventoryId}
                className="offer-card"
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  gap: '16px',
                  alignItems: 'center',
                  padding: '16px',
                }}
              >
                <Link
                  to={`/medicine/${offer.medicineId}?offer=${offer.inventoryId}`}
                  style={{
                    flexShrink: 0,
                    width: '116px',
                    height: '116px',
                    borderRadius: '10px',
                    border: '1px solid var(--border)',
                    background: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '6px',
                    overflow: 'hidden',
                  }}
                  title={`View details for ${offer.brandName}`}
                >
                  <img
                    src={offer.imageUrl || '/medicines/tablet-pack.svg'}
                    alt={`${offer.brandName} ${offer.dosageStrength}`}
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                </Link>

                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>
                    <Link
                      to={`/medicine/${offer.medicineId}?offer=${offer.inventoryId}`}
                      style={{ color: 'var(--navy)', textDecoration: 'none' }}
                    >
                      {offer.brandName}
                    </Link>
                  </h3>

                  <div style={{ fontSize: '13.5px', color: '#475569', fontWeight: 500 }}>
                    {offer.dosageStrength} • {offer.genericName}
                  </div>

                  <div style={{ fontSize: '13px', color: 'var(--muted)' }}>
                    {offer.manufacturer || 'Licensed Pharma'}
                  </div>

                  <div style={{ fontSize: '12.5px', color: '#0f766e', fontWeight: 600 }}>
                    {offer.packInfo || '1 x 10 Strip'} • {offer.pharmacyName}
                  </div>

                  <div style={{ fontSize: '12px', color: 'var(--muted)', fontWeight: 600 }}>
                    Exp:{' '}
                    <strong style={{ color: 'var(--navy)' }}>
                      {offer.expiryDate} ({daysUntil(offer.expiryDate)}d left)
                    </strong>
                    {' '}•{' '}
                    <strong style={{ color: '#0f766e' }}>
                      {offer.stockQuantity} units
                    </strong>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      marginTop: '8px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div className="offer-price" style={{ fontSize: '20px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span>Tk {offer.unitPrice.toFixed(2)}</span>
                      {offer.discountPercent > 0 && offer.basePrice != null && (
                        <>
                          <span style={{ fontSize: '13px', color: 'var(--muted)', textDecoration: 'line-through', fontWeight: 500 }}>
                            Tk {Number(offer.basePrice).toFixed(2)}
                          </span>
                          <span style={{ fontSize: '11.5px', background: '#dcfce7', color: '#15803d', padding: '2px 6px', borderRadius: '999px', fontWeight: 700 }}>
                            {offer.discountPercent}% OFF
                          </span>
                        </>
                      )}
                    </div>

                    {(!user || user.role === 'CUSTOMER') && (
                      <button
                        type="button"
                        className="btn btn-teal btn-sm"
                        onClick={() => {
                          addItem(offer);
                          navigate('/cart');
                        }}
                      >
                        <ShoppingCart size={14} />
                        Add To Cart
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
