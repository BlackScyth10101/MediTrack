import { OfferDTO } from '../../types';


// Sort strategy interface
export interface SortStrategy {
  sort(offers: OfferDTO[]): OfferDTO[];
}

// Sort by lowest price
export class LowestPriceStrategy implements SortStrategy {
  sort(offers: OfferDTO[]): OfferDTO[] {
    return [...offers].sort((a, b) => a.unitPrice - b.unitPrice);
  }
}

// Sort by highest price
export class HighestPriceStrategy implements SortStrategy {
  sort(offers: OfferDTO[]): OfferDTO[] {
    return [...offers].sort((a, b) => b.unitPrice - a.unitPrice);
  }
}

// Sort by nearest expiry
export class NearestExpiryStrategy implements SortStrategy {
  sort(offers: OfferDTO[]): OfferDTO[] {
    return [...offers].sort(
      (a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime()
    );
  }
}

// Sorter context
export class CatalogSorter {
  private strategy: SortStrategy;

  // Inject initial sorting strategy
  constructor(strategy: SortStrategy) {
    this.strategy = strategy;
  }


  // Swap sorting strategy at runtime
  setStrategy(strategy: SortStrategy): void {
    this.strategy = strategy;
  }


  // Run the currently selected strategy
  executeSort(offers: OfferDTO[]): OfferDTO[] {
    return this.strategy.sort(offers);
  }
}
