import { Request } from 'express';

// Supported RBAC roles across MediTrack portals.
export type UserRole = 'CUSTOMER' | 'VENDOR' | 'ADMIN' | 'RIDER';

// Claims stored inside each signed JWT authentication token.
export interface AuthTokenPayload {
  userId: number;
  email: string;
  username: string;
  role: UserRole;
  permissions: string[];
  customerId?: number;
  vendorId?: number;
  adminId?: number;
  riderId?: number;
}

// Authenticated request
export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

// Catalog offer DTO
export interface OfferDTO {
  inventoryId: number;
  medicineId: number;
  genericName: string;
  brandName: string;
  dosageStrength: string;
  therapeuticCategory: string;
  contraindications: string;
  vendorId: number;
  pharmacyName: string;
  batchNo: string;
  expiryDate: string;
  stockQuantity: number;
  unitPrice: number;
  basePrice?: number;
  discountPercent?: number;
  manufacturer?: string;
  packInfo?: string;
  imageUrl?: string;
}
