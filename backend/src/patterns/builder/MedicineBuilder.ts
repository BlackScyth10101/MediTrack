import { HttpError } from '../singleton/DatabaseManager';

const fail = (status: number, msg: string): never => {
  throw new HttpError(status, msg);
};

const trim = (v: any) => String(v ?? '').trim();

// Abstract chained builder
export abstract class ChainMedicineBuilder {
  protected readonly record: Record<string, any> = {};

  abstract setCore(genericName: string, brandName: string, dosageStrength: string, unitPrice: number): this;
  abstract setClassification(therapeuticCategory: string, contraindications: string): this;
  abstract setClinicalInfo(info: Record<string, any>): this;
  abstract setPackaging(manufacturer?: string, packInfo?: string, imageUrl?: string): this;

  // Validate and build
  build() {
    const required = [
      'generic_name',
      'brand_name',
      'dosage_strength',
      'therapeutic_category',
      'contraindications',
      'indications',
      'manufacturer',
      'pack_info',
    ];
    required.some((k) => !this.record[k]) && fail(400, 'All required medicine fields must be provided.');
    (!Number.isNaN(this.record.unit_price) && this.record.unit_price > 0) || fail(400, 'unitPrice must be a positive number set by Admin.');
    this.record.unit_price = Number(this.record.unit_price.toFixed(2));
    return { ...this.record };
  }
}

// Standard medicine builder
export class StandardMedicineBuilder extends ChainMedicineBuilder {
  setCore(genericName: string, brandName: string, dosageStrength: string, unitPrice: number): this {
    this.record.generic_name = trim(genericName);
    this.record.brand_name = trim(brandName);
    this.record.dosage_strength = trim(dosageStrength);
    this.record.unit_price = Number(unitPrice);
    return this;
  }

  setClassification(therapeuticCategory: string, contraindications: string): this {
    this.record.therapeutic_category = trim(therapeuticCategory);
    this.record.contraindications = trim(contraindications);
    return this;
  }

  setClinicalInfo(info: Record<string, any>): this {
    this.record.indications = trim(info.indications);
    this.record.pharmacology = trim(info.pharmacology);
    this.record.dosage_admin = trim(info.dosageAdmin);
    this.record.interaction = trim(info.interaction);
    this.record.side_effects = trim(info.sideEffects);
    this.record.pregnancy_lactation = trim(info.pregnancyLactation);
    this.record.precautions = trim(info.precautions);
    this.record.overdose_effects = trim(info.overdoseEffects);
    this.record.storage_conditions = trim(info.storageConditions);
    return this;
  }

  setPackaging(manufacturer?: string, packInfo?: string, imageUrl?: string): this {
    this.record.manufacturer = trim(manufacturer);
    this.record.pack_info = trim(packInfo);
    this.record.image_url = trim(imageUrl);
    return this;
  }
}

// Build medicine
export function buildMedicine(builder: ChainMedicineBuilder, body: any) {
  return builder
    .setCore(body?.genericName, body?.brandName, body?.dosageStrength, body?.unitPrice)
    .setClassification(body?.therapeuticCategory, body?.contraindications)
    .setClinicalInfo(body ?? {})
    .setPackaging(body?.manufacturer, body?.packInfo, body?.imageUrl)
    .build();
}
