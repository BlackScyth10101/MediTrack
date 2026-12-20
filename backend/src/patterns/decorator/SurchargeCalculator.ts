// 1. The Core Interface
// Every delivery option, whether Normal or decorated, MUST have a cost and a description.
export interface DeliveryCost {
  getCost(): number;
  getDescription(): string;
}
