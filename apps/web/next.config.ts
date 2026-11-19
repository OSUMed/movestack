import type { NextConfig } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';

export default function nextConfig(phase: string): NextConfig {
  // NEXT_PUBLIC_* values are inlined at build time, so a missing API URL would
  // ship a frontend that cannot reach the backend. Fail the build instead.
  if (phase === PHASE_PRODUCTION_BUILD && !process.env.NEXT_PUBLIC_API_URL) {
    throw new Error(
      'NEXT_PUBLIC_API_URL must be set for production builds (see apps/web/.env.example).',
    );
  }

  return {
    // Static export: the frontend is plain HTML/JS/CSS served by a CDN.
    // All business logic and data access live in the NestJS API.
    output: 'export',
    reactStrictMode: true,
  };
}
