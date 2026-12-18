import { Request, Response } from 'express';
import { CatalogFacade } from '../patterns/facade/CatalogFacade';
import { HttpError } from '../patterns/singleton/DatabaseManager';

const catalogFacade = new CatalogFacade();

// Search medicines
export async function searchMedicines(req: Request, res: Response): Promise<void> {
  const queryText = String(req.query.q ?? '').trim();
  const sortKey = String(req.query.sort ?? '').toLowerCase();

  try {
    const result = await catalogFacade.browseMedicines(queryText, sortKey);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Medicine search failed.' });
  }
}

// GET /api/medicines/:medicineId
export async function getMedicineDetails(req: Request, res: Response): Promise<void> {
  const medicineId = Number(req.params.medicineId);
  if (!Number.isInteger(medicineId) || medicineId <= 0) {
    res.status(400).json({ error: 'Invalid medicineId parameter.' });
    return;
  }

  try {
    const result = await catalogFacade.getMedicineFullView(medicineId);
    res.json(result);
  } catch (err: any) {
    res.status(err instanceof HttpError ? err.status : 500).json({
      error: err.message || 'Failed to load medicine details.',
    });
  }
}
