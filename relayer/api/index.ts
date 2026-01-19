import type { VercelRequest, VercelResponse } from '@vercel/node';
import express, { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';

const app = express();

// Middleware
app.use(helmet());
app.use(express.json({ limit: '10mb' }));

// Config from environment
const config = {
  chainhook: {
    authToken: process.env.CHAINHOOK_AUTH_TOKEN || 'dev-token',
  },
  emergencyPause: process.env.EMERGENCY_PAUSE_ENABLED === 'true',
  stacks: {
    network: process.env.STACKS_NETWORK || 'testnet',
  },
  bitcoin: {
    requiredConfirmations: parseInt(process.env.REQUIRED_CONFIRMATIONS || '6'),
    custodyAddress: process.env.CUSTODY_ADDRESS || '',
  },
};

// Auth middleware
function authenticateChainhook(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  const token = authHeader.slice(7);
  if (token !== config.chainhook.authToken) {
    res.status(401).json({ error: 'Invalid token' });
    return;
  }
  next();
}

// Routes
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    paused: config.emergencyPause,
  });
});

app.get('/api/status', (req: Request, res: Response) => {
  res.status(200).json({
    relayer: {
      pendingDeposits: 0,
      processedTxs: 0,
      userMappings: 0,
    },
    config: {
      network: config.stacks.network,
      requiredConfirmations: config.bitcoin.requiredConfirmations,
      emergencyPause: config.emergencyPause,
    },
  });
});

app.post('/api/chainhook/btc-deposit', authenticateChainhook, (req: Request, res: Response) => {
  console.log('Received BTC deposit webhook', req.body?.chainhook?.uuid);
  res.status(200).json({ status: 'accepted' });
});

app.post('/api/chainhook/btc-deposit-memo', authenticateChainhook, (req: Request, res: Response) => {
  console.log('Received BTC deposit memo webhook', req.body?.chainhook?.uuid);
  res.status(200).json({ status: 'accepted' });
});

// Root handler
app.get('/', (req: Request, res: Response) => {
  res.status(200).json({
    name: 'BTC Stablecoin Relayer',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      status: '/api/status',
      btcDeposit: '/api/chainhook/btc-deposit',
      btcDepositMemo: '/api/chainhook/btc-deposit-memo',
    },
  });
});

// Export for Vercel
export default (req: VercelRequest, res: VercelResponse) => {
  return app(req as any, res as any);
};
