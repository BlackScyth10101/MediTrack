import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AuthenticatedRequest, AuthTokenPayload, UserRole } from '../types';
import { DatabaseManager } from '../patterns/singleton/DatabaseManager';

// Get JWT secret
const getJwtSecret = (): string =>
  process.env.JWT_SECRET || 'meditrack_secret_key_change_in_prod';

// Sign JWT token
export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });
}

// Express middleware: validates the Bearer JWT header and attaches req.user.
export function authenticate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthTokenPayload;
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

// Express middleware factory: restricts route access to the specified RBAC...
export function authorizeRoles(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: `Forbidden: requires role ${allowedRoles.join(' or ')}.`,
      });
      return;
    }

    next();
  };
}

// Blocks unverified pharmacies (is_approved = FALSE) from managing inventory.
export async function requireApprovedVendor(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.user?.vendorId) {
    res.status(403).json({ error: 'Vendor profile not found on token.' });
    return;
  }

  try {
    const rows = await DatabaseManager.getInstance().query<any[]>(
      'SELECT is_approved FROM VENDORS WHERE vendor_id = ?',
      [req.user.vendorId]
    );

    if (!rows.length || !Boolean(rows[0].is_approved)) {
      res.status(403).json({
        error: 'Vendor license is pending admin verification. Inventory access is blocked.',
      });
      return;
    }

    next();
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to verify vendor approval status.' });
  }
}
