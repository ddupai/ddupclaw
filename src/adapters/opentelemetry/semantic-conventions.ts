// OpenTelemetry semantic-conventions ESM wrapper fix
// This file provides a workaround for the ESM import issue with @opentelemetry/semantic-conventions

// Direct ESM import from the esm build directory
export * from '@opentelemetry/semantic-conventions/build/esm/index.js';
