/**
 * ============================================================================
 * Logger Module
 * ============================================================================
 * Structured logging using Winston.
 */

import winston from 'winston';
import { config } from './config';

const { combine, timestamp, json, printf, colorize } = winston.format;

// Custom format for development
const devFormat = printf(({ level, message, timestamp, ...meta }) => {
  const metaStr = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : '';
  return `${timestamp} [${level}]: ${message} ${metaStr}`;
});

// Create logger instance
export const logger = winston.createLogger({
  level: config.logging.level,
  format: combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    config.logging.format === 'json' ? json() : devFormat
  ),
  defaultMeta: { service: 'btcd-relayer' },
  transports: [
    new winston.transports.Console({
      format: config.server.nodeEnv === 'development' 
        ? combine(colorize(), devFormat)
        : json(),
    }),
  ],
});

// Add file transport for production
if (config.server.nodeEnv === 'production') {
  logger.add(new winston.transports.File({ 
    filename: 'logs/error.log', 
    level: 'error' 
  }));
  logger.add(new winston.transports.File({ 
    filename: 'logs/combined.log' 
  }));
}

export default logger;
