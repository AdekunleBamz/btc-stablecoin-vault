/**
 * ============================================================================
 * BTC-Backed Stablecoin Chainhook Relayer Service
 * ============================================================================
 * Main entry point for the relayer service.
 * Receives Chainhook events and triggers Stacks contract calls.
 */

import express, { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from './config';
import logger from './logger';
import { 
  handleBtcDeposit, 
  handleBtcDepositWithMemo,
  ChainhookPayload,
  getRelayerStatus,
  getPendingDeposits,
  registerUserMapping,
  removeUserMapping,
} from './chainhook';
import { getSystemParams } from './stacks';

// ============================================================================
// Express App Setup
// ============================================================================

const app = express();

// Security middleware
app.use(helmet());
app.use(express.json({ limit: '10mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  message: { error: 'Too many requests, please try again later' },
});
app.use(limiter);

// Request logging middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  logger.info('Incoming request', {
    method: req.method,
    path: req.path,
    ip: req.ip,
  });
  next();
});

// ============================================================================
// Authentication Middleware
// ============================================================================

function authenticateChainhook(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    logger.warn('Missing or invalid authorization header');
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const token = authHeader.slice(7);
  if (token !== config.chainhook.authToken) {
    logger.warn('Invalid authorization token');
    res.status(401).json({ error: 'Invalid token' });
    return;
  }

  next();
}

// Admin authentication (simplified - use proper auth in production)
function authenticateAdmin(req: Request, res: Response, next: NextFunction): void {
  const adminKey = req.headers['x-admin-key'];
  
  // In production, use proper authentication
  if (adminKey !== process.env.ADMIN_API_KEY) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  next();
}

// ============================================================================
// Emergency Pause Check
// ============================================================================

function checkEmergencyPause(req: Request, res: Response, next: NextFunction): void {
  if (config.emergencyPause) {
    logger.warn('Request blocked due to emergency pause');
    res.status(503).json({ error: 'Service temporarily paused' });
    return;
  }
  next();
}

// ============================================================================
// Chainhook Webhook Endpoints
// ============================================================================

/**
 * POST /api/chainhook/btc-deposit
 * Receives BTC deposit events from Chainhook
 */
app.post(
  '/api/chainhook/btc-deposit',
  authenticateChainhook,
  checkEmergencyPause,
  async (req: Request, res: Response) => {
    try {
      const payload: ChainhookPayload = req.body;
      
      logger.info('Received BTC deposit webhook', {
        uuid: payload.chainhook?.uuid,
        applyBlocks: payload.apply?.length || 0,
      });

      // Validate payload structure
      if (!payload.chainhook || !payload.apply) {
        logger.warn('Invalid payload structure');
        res.status(400).json({ error: 'Invalid payload' });
        return;
      }

      // Process asynchronously
      handleBtcDeposit(payload).catch(error => {
        logger.error('Error processing deposit', { error });
      });

      // Return immediately to acknowledge receipt
      res.status(200).json({ status: 'accepted' });

    } catch (error) {
      logger.error('Error handling BTC deposit webhook', { error });
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

/**
 * POST /api/chainhook/btc-deposit-memo
 * Receives BTC deposit events with OP_RETURN memo
 */
app.post(
  '/api/chainhook/btc-deposit-memo',
  authenticateChainhook,
  checkEmergencyPause,
  async (req: Request, res: Response) => {
    try {
      const payload: ChainhookPayload = req.body;
      
      logger.info('Received BTC deposit with memo webhook', {
        uuid: payload.chainhook?.uuid,
      });

      if (!payload.chainhook || !payload.apply) {
        res.status(400).json({ error: 'Invalid payload' });
        return;
      }

      handleBtcDepositWithMemo(payload).catch(error => {
        logger.error('Error processing memo deposit', { error });
      });

      res.status(200).json({ status: 'accepted' });

    } catch (error) {
      logger.error('Error handling memo deposit webhook', { error });
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// ============================================================================
// Admin Endpoints
// ============================================================================

/**
 * POST /api/admin/register-mapping
 * Register a Bitcoin address to Stacks address mapping
 */
app.post(
  '/api/admin/register-mapping',
  authenticateAdmin,
  (req: Request, res: Response) => {
    const { btcAddress, stacksAddress, vaultId } = req.body;

    if (!btcAddress || !stacksAddress || vaultId === undefined) {
      res.status(400).json({ error: 'Missing required fields' });
      return;
    }

    registerUserMapping(btcAddress, stacksAddress, vaultId);
    res.status(200).json({ status: 'registered' });
  }
);

/**
 * DELETE /api/admin/register-mapping/:btcAddress
 * Remove a Bitcoin address mapping
 */
app.delete(
  '/api/admin/register-mapping/:btcAddress',
  authenticateAdmin,
  (req: Request, res: Response) => {
    const { btcAddress } = req.params;
    removeUserMapping(btcAddress);
    res.status(200).json({ status: 'removed' });
  }
);

/**
 * POST /api/admin/pause
 * Toggle emergency pause
 */
app.post(
  '/api/admin/pause',
  authenticateAdmin,
  (req: Request, res: Response) => {
    const { paused } = req.body;
    // Note: In production, this should update config and persist
    logger.warn('Emergency pause toggled', { paused });
    res.status(200).json({ status: 'updated', paused });
  }
);

// ============================================================================
// Status & Health Endpoints
// ============================================================================

/**
 * GET /health
 * Health check endpoint
 */
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    paused: config.emergencyPause,
  });
});

/**
 * GET /api/status
 * Get relayer status
 */
app.get('/api/status', async (req: Request, res: Response) => {
  try {
    const relayerStatus = getRelayerStatus();
    
    let contractStatus = null;
    try {
      contractStatus = await getSystemParams();
    } catch {
      // Contract might not be deployed yet
    }

    res.status(200).json({
      relayer: relayerStatus,
      contract: contractStatus,
      config: {
        network: config.stacks.network,
        requiredConfirmations: config.bitcoin.requiredConfirmations,
        emergencyPause: config.emergencyPause,
      },
    });
  } catch (error) {
    logger.error('Error getting status', { error });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/pending
 * Get pending deposits
 */
app.get('/api/pending', (req: Request, res: Response) => {
  const pending = getPendingDeposits();
  res.status(200).json({ pending });
});

// ============================================================================
// Error Handling
// ============================================================================

app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack });
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found' });
});

// ============================================================================
// Server Startup
// ============================================================================

const server = app.listen(config.server.port, config.server.host, () => {
  logger.info('Relayer service started', {
    host: config.server.host,
    port: config.server.port,
    network: config.stacks.network,
    requiredConfirmations: config.bitcoin.requiredConfirmations,
  });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

export default app;
