import { createMtsApiApp } from '../server.ts';

// Unified Vercel Serverless API handler reusing the single authoritative MTS Express server.
// Zero duplicated routes, zero duplicated auth systems, full parity across all Student & Admin APIs.
const app = createMtsApiApp();

export default app;
