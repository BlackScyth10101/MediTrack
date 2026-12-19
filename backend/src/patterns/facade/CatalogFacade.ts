import { DatabaseManager, HttpError } from '../singleton/DatabaseManager';
import {
  CatalogSorter,
  HighestPriceStrategy,
  LowestPriceStrategy,
  NearestExpiryStrategy,
  SortStrategy,
} from '../strategy/CatalogSorter';
import { OfferDTO } from '../../types';

const NO_SORT_STRATEGY: SortStrategy = { sort: (items) => [...items] };

const SORT_STRATEGIES: Record<string, SortStrategy> = {
  price: new LowestPriceStrategy(),
  price_desc: new HighestPriceStrategy(),
  expiry: new NearestExpiryStrategy(),
};

function mapOfferRow(row: any, med?: any): OfferDTO {
  const src = med ?? row;
  return {
    inventoryId: Number(row.inventory_id),
    medicineId: Number(row.medicine_id),
    vendorId: Number(row.vendor_id),
    batchNo: row.batch_no,
    expiryDate:
      row.expiry_date instanceof Date
        ? row.expiry_date.toISOString().slice(0, 10)
        : String(row.expiry_date).slice(0, 10),
    unitPrice: Number(row.unit_price),
    basePrice: Number(row.base_price),
    discountPercent: Number(row.discount_percent || 0),
    stockQuantity: Number(row.stock_quantity),
    genericName: src.generic_name,
    brandName: src.brand_name,
    dosageStrength: src.dosage_strength,
    therapeuticCategory: src.therapeutic_category,
    contraindications: src.contraindications,
    pharmacyName: row.pharmacy_name,
    manufacturer: src.manufacturer || 'Licensed Pharma',
    packInfo: src.pack_info || '1 x 10 Strip',
    imageUrl: src.image_url || '/medicines/tablet-pack.svg',
  };
}

// Catalog facade
export class CatalogFacade {
  private readonly db = DatabaseManager.getInstance();
  private readonly sorter = new CatalogSorter(NO_SORT_STRATEGY);

  // Search offers
  async browseMedicines(queryText: string, sortKey: string) {
    const startTime = Date.now();
    const likeTerm = `%${queryText}%`;

    const rows = await this.db.query<any[]>(
      `SELECT
        vi.inventory_id, vi.medicine_id, vi.vendor_id, vi.batch_no, vi.expiry_date,
        m.unit_price AS base_price, v.discount_percent,
        ROUND(m.unit_price * (1.0 - COALESCE(v.discount_percent, 0) / 100.0), 2) AS unit_price,
        vi.stock_quantity, m.generic_name, m.brand_name, m.dosage_strength,
        m.therapeutic_category, m.contraindications, m.manufacturer, m.pack_info, m.image_url,
        v.pharmacy_name
      FROM VENDOR_INVENTORY vi
      JOIN MEDICINES m ON vi.medicine_id = m.medicine_id
      JOIN VENDORS v ON vi.vendor_id = v.vendor_id
      WHERE vi.is_active = 1 AND vi.stock_quantity > 0 AND vi.expiry_date > CURDATE() AND v.is_approved = 1
        AND (m.generic_name LIKE ? OR m.brand_name LIKE ? OR m.therapeutic_category LIKE ?)`,
      [likeTerm, likeTerm, likeTerm]
    );

    const offers = rows.map((row) => mapOfferRow(row));
    this.sorter.setStrategy(SORT_STRATEGIES[sortKey] ?? NO_SORT_STRATEGY);
    const sortedOffers = this.sorter.executeSort(offers);

    return {
      query: queryText,
      sort: sortKey,
      count: sortedOffers.length,
      elapsedMs: Date.now() - startTime,
      offers: sortedOffers,
    };
  }

  // Get medicine details
  async getMedicineFullView(medicineId: number) {
    const [medRows, offerRows] = await Promise.all([
      this.db.query<any[]>(
        `SELECT medicine_id, generic_name, brand_name, dosage_strength, therapeutic_category,
                contraindications, unit_price, manufacturer, pack_info, indications, pharmacology,
                dosage_admin, interaction, side_effects, pregnancy_lactation,
                precautions, overdose_effects, storage_conditions, image_url
         FROM MEDICINES WHERE medicine_id = ?`,
        [medicineId]
      ),
      this.db.query<any[]>(
        `SELECT vi.inventory_id, vi.medicine_id, vi.vendor_id, vi.batch_no, vi.expiry_date,
                m.unit_price AS base_price, v.discount_percent,
                ROUND(m.unit_price * (1.0 - COALESCE(v.discount_percent, 0) / 100.0), 2) AS unit_price,
                vi.stock_quantity, v.pharmacy_name
         FROM VENDOR_INVENTORY vi
         JOIN MEDICINES m ON vi.medicine_id = m.medicine_id
         JOIN VENDORS v ON vi.vendor_id = v.vendor_id
         WHERE vi.medicine_id = ? AND vi.is_active = 1 AND vi.stock_quantity > 0
           AND vi.expiry_date > CURDATE() AND v.is_approved = 1
         ORDER BY unit_price ASC`,
        [medicineId]
      ),
    ]);

    if (!medRows.length) throw new HttpError(404, 'Medicine not found.');
    const m = medRows[0];

    return {
      medicine: {
        medicineId: Number(m.medicine_id),
        genericName: m.generic_name,
        brandName: m.brand_name,
        dosageStrength: m.dosage_strength,
        therapeuticCategory: m.therapeutic_category,
        contraindications: m.contraindications,
        unitPrice: Number(m.unit_price),
        manufacturer: m.manufacturer,
        packInfo: m.pack_info,
        indications: m.indications,
        pharmacology: m.pharmacology,
        dosageAdmin: m.dosage_admin,
        interaction: m.interaction,
        sideEffects: m.side_effects,
        pregnancyLactation: m.pregnancy_lactation,
        precautions: m.precautions,
        overdoseEffects: m.overdose_effects,
        storageConditions: m.storage_conditions,
        imageUrl: m.image_url || '/medicines/tablet-pack.svg',
      },
      offers: offerRows.map((row) => mapOfferRow(row, m)),
    };
  }
}
