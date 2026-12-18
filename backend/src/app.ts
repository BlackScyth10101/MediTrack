import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes';
import adminRoutes from './routes/adminRoutes';
import vendorRoutes from './routes/vendorRoutes';
import catalogRoutes from './routes/catalogRoutes';
import orderRoutes from './routes/orderRoutes';
import updatesRoutes from './routes/updatesRoutes';
import riderRoutes from './routes/riderRoutes';
import { DatabaseManager } from './patterns/singleton/DatabaseManager';
import { UserFactoryRegistry } from './patterns/factory/UserFactoryRegistry';

const app = express();

// Enable CORS and JSON
app.use(cors());
app.use(express.json());

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    milestone: '100% Complete',
    databaseMode: DatabaseManager.getInstance().getMode(),
    patterns: [
      'Singleton (DatabaseManager, UserFactoryRegistry)',
      'Factory Method (UserFactory -> CustomerUserFactory / VendorUserFactory / RiderUserFactory + UserFactoryRegistry)',
      'Builder (ChainMedicineBuilder -> StandardMedicineBuilder)',
      'Protection Proxy (UserFactoryProxy)',
      'Decorator (DeliveryFeeCalculator -> NormalDelivery / SaverDeliveryDecorator / PriorityDeliveryDecorator)',
      'Facade (CatalogFacade)',
      'Strategy (CatalogSorter + SortStrategy -> LowestPriceStrategy / HighestPriceStrategy / NearestExpiryStrategy)',
      'Observer (CatalogUpdateSubject -> UserFeedBroadcastObserver)',
    ],
    singletonInstances: {
      databaseManager: DatabaseManager.getInstanceCount(),
      userFactoryRegistry: UserFactoryRegistry.getInstanceCount(),
    },
  });
});

// Mount routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/vendor', vendorRoutes);
app.use('/api/medicines', catalogRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/updates', updatesRoutes);
app.use('/api/rider', riderRoutes);

export default app;
