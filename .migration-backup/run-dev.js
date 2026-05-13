#!/usr/bin/env node

// Simple script to start the server with NODE_ENV=development
process.env.NODE_ENV = 'development';
import { spawn } from 'child_process';

const server = spawn('tsx', ['server/index.ts'], { 
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: 'development' }
});

server.on('error', (err) => {
  console.error('Failed to start server:', err);
});

// Handle process termination
process.on('SIGINT', () => {
  server.kill('SIGINT');
  process.exit(0);
});

process.on('SIGTERM', () => {
  server.kill('SIGTERM');
  process.exit(0);
});