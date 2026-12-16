// scenarioData.js
// Defines simple service node layouts for the learning lab.
// scenarioData.js
// Defines service node layouts for the learning lab.
export const scenarioData = {
  // Each scenario defines its services and the functional connections between them.
  // Connections are drawn as solid lines; telemetry (CloudWatch) lines are drawn separately as dashed gray.

  basic: {
    services: [
      { name: 'API Gateway', x: -3, y: 0, z: 0, color: 0x1565c0 },
      { name: 'Lambda', x: 0, y: 0, z: 0, color: 0x43a047 },
      { name: 'DynamoDB', x: 3, y: 0, z: 0, color: 0xf57c00 }
    ],
    connections: [
      { from: 'API Gateway', to: 'Lambda' },
      { from: 'Lambda', to: 'DynamoDB' }
    ]
  },
  full: {
    services: [
      { name: 'API Gateway', x: -4, y: 0, z: 0, color: 0x1565c0 },
      { name: 'Lambda', x: -2, y: 0, z: 0, color: 0x43a047 },
      { name: 'DynamoDB', x: 0, y: 0, z: 0, color: 0xf57c00 },
      { name: 'S3', x: 2, y: 0, z: 0, color: 0x8e24aa },
      { name: 'SNS', x: 4, y: 0, z: 0, color: 0xffa726 },
      { name: 'CloudWatch', x: 0, y: -2, z: 0, color: 0x90a4ae }
    ],
    // Functional flow: API Gateway → Lambda → DynamoDB → S3 (data transfer). SNS is optional.
    connections: [
      { from: 'API Gateway', to: 'Lambda' },
      { from: 'Lambda', to: 'DynamoDB' },
      { from: 'DynamoDB', to: 'S3' },
      { from: 'Lambda', to: 'SNS', optional: true, label: 'Notify (optional)' }
    ]
    // Note: SNS branch is optional and not required for the primary data path.
   },
   analytics: {
    services: [
      { name: 'API Gateway', x: -5, y: 0, z: 0, color: 0x1565c0 },
      { name: 'Lambda', x: -3, y: 0, z: 0, color: 0x43a047 },
      { name: 'DynamoDB', x: -1, y: 0, z: 0, color: 0xf57c00 },
      { name: 'S3', x: 1, y: 0, z: 0, color: 0x8e24aa },
      { name: 'Athena', x: 3, y: 0, z: 0, color: 0x5e35b1 },
      { name: 'CloudWatch', x: 0, y: -2, z: 0, color: 0x90a4ae }
    ],
    // Functional flow: API Gateway → Lambda → DynamoDB → S3 → Athena (query).
    // The S3 export is optional; Athena can query data that has been batch‑exported to S3.
    connections: [
      { from: 'API Gateway', to: 'Lambda' },
      { from: 'Lambda', to: 'DynamoDB' },
      { from: 'DynamoDB', to: 'S3' },
      { from: 'S3', to: 'Athena', optional: true } // Athena query flow (optional)

    ]
  },
  ml: {
    // Inference‑only flow – unused data‑store nodes removed.
    services: [
      { name: 'API Gateway', x: -5, y: 0, z: 0, color: 0x1565c0 },
      { name: 'Lambda',      x: -3, y: 0, z: 0, color: 0x43a047 },
      { name: 'SageMaker',   x:  3, y: 0, z: 0, color: 0x00796b },
      { name: 'CloudWatch',  x:  0, y: -2, z: 0, color: 0x90a4ae }
    ],
    // Inference path: API Gateway → Lambda → SageMaker endpoint.
    connections: [
      { from: 'API Gateway', to: 'Lambda' },
      { from: 'Lambda',      to: 'SageMaker' }
    ]
  },
  event: {
    services: [
      { name: 'API Gateway', x: -5, y: 0, z: 0, color: 0x1565c0 },
      { name: 'Lambda', x: -3, y: 0, z: 0, color: 0x43a047 },
      { name: 'SNS', x: 3, y: 0, z: 0, color: 0xffa726 },
      { name: 'EventBridge', x: 5, y: 0, z: 0, color: 0x6d4c41 },
      { name: 'CloudWatch', x: 0, y: -2, z: 0, color: 0x90a4ae }
    ],
    // Event flow: API Gateway → Lambda → EventBridge → SNS
    connections: [
      { from: 'API Gateway', to: 'Lambda' },
      { from: 'Lambda', to: 'EventBridge' },
      { from: 'EventBridge', to: 'SNS' }
    ]
  },
  "ci-cd": {
    services: [
      { name: 'API Gateway', x: -5, y: 0, z: 0, color: 0x1565c0 },
      { name: 'Lambda', x: -3, y: 0, z: 0, color: 0x43a047 },
      { name: 'DynamoDB', x: -1, y: 0, z: 0, color: 0xf57c00 },
      { name: 'S3', x: 1, y: 0, z: 0, color: 0x8e24aa },
      { name: 'SNS', x: 3, y: 0, z: 0, color: 0xffa726 },
      { name: 'CodeBuild', x: 5, y: 0, z: 0, color: 0x0288d1 },
      { name: 'Deploy', x: 7, y: 0, z: 0, color: 0x9c27b0 },
      { name: 'CloudWatch', x: 0, y: -2, z: 0, color: 0x90a4ae }
    ],
    // Functional flow: API Gateway → Lambda → DynamoDB → S3 (application request).
    // CI/CD pipeline: CodeBuild → Deploy (separate, not part of request path).
    connections: [
      { from: 'API Gateway', to: 'Lambda' },
      { from: 'Lambda', to: 'DynamoDB' },
      { from: 'DynamoDB', to: 'S3' },
      { from: 'Lambda', to: 'SNS', optional: true, label: 'Notify (optional)' },
      { from: 'CodeBuild', to: 'Deploy', label: 'Deploy pipeline', type: 'ci' }
    ]
  },
  edge: {
    services: [
      { name: 'API Gateway', x: -5, y: 0, z: 0, color: 0x1565c0 },
      { name: 'Lambda@Edge', x: -3, y: 0, z: 0, color: 0x43a047 },
      { name: 'CloudFront', x: -1, y: 0, z: 0, color: 0x7e57c2 },
      { name: 'S3', x: 1, y: 0, z: 0, color: 0x8e24aa },
      { name: 'CloudWatch', x: 0, y: -2, z: 0, color: 0x90a4ae }
    ],
    // Functional flow: CloudFront (origin) → Lambda@Edge → API Gateway → S3 (origin storage).
    connections: [
      { from: 'CloudFront', to: 'Lambda@Edge' },
      { from: 'Lambda@Edge', to: 'API Gateway', alternative: true },
      { from: 'Lambda@Edge', to: 'S3', alternative: true }
    ]
  }
};

// ---------------------------------------------------------------------------
// Phase 2 — Execution scenarios (Milestone 1: execution data model).
// ---------------------------------------------------------------------------
// These are EXECUTION scenario definitions for RequestEngine, separate from the
// visual node layouts above. Every scenario drives the approved mandatory
// request path (validated by the engine, never inferred):
//
//     API Gateway → Lambda → DynamoDB → S3 → Response
//
// Approved rules encoded here:
// - CloudWatch is telemetry only: emitted after each node outcome, never a
//   graph dependency of the request path, but required before SUCCESS is
//   finalized.
// - SNS is an optional branch after Lambda (`sns` block): its failure never
//   changes the mandatory request's final status.
// - maxRetries counts retries AFTER the first attempt;
//   total attempts = maxRetries + 1.
// - failOnAttempts lists the exact attempt numbers that fail; any attempt not
//   listed succeeds.
//
// NOTE: the per-scenario numeric retry values below are Milestone-1 proposals.
// No approved scenarios.json with confirmed per-scenario values exists in the
// repo yet — flagged for owner review in the Milestone-1 report.
export const executionScenarios = {
  'successful-request': {
    name: 'Successful Request',
    description: 'Happy path: the request flows through every mandatory service and returns a 200 to the caller.',
    layout: 'full',
    expectedFinalStatus: 'SUCCESS',
    path: ['API Gateway', 'Lambda', 'DynamoDB', 'S3', 'Response'],
    steps: {
      'API Gateway': { maxRetries: 0, backoffMs: 200, failOnAttempts: [] },
      'Lambda':      { maxRetries: 2, backoffMs: 200, failOnAttempts: [] },
      'DynamoDB':    { maxRetries: 2, backoffMs: 200, failOnAttempts: [] },
      'S3':          { maxRetries: 2, backoffMs: 200, failOnAttempts: [] },
      'Response':    { maxRetries: 0, backoffMs: 200, failOnAttempts: [] }
    },
    sns: { enabled: true, maxRetries: 1, backoffMs: 200, failOnAttempts: [] },
    teachingNote: 'Every mandatory service succeeds on its first attempt; the optional SNS notification is delivered; final status SUCCESS.'
  },
  'api-validation-failure': {
    name: 'API Validation Failure',
    description: 'The request body fails schema validation at the API Gateway (400) and never reaches Lambda.',
    layout: 'full',
    expectedFinalStatus: 'FAILURE',
    path: ['API Gateway', 'Lambda', 'DynamoDB', 'S3', 'Response'],
    steps: {
      'API Gateway': {
        maxRetries: 0, backoffMs: 200, failOnAttempts: [1],
        failure: { code: 'BadRequestException', httpStatus: 400, message: 'Request body fails schema validation: "email" is required.' }
      },
      'Lambda':      { maxRetries: 2, backoffMs: 200, failOnAttempts: [] },
      'DynamoDB':    { maxRetries: 2, backoffMs: 200, failOnAttempts: [] },
      'S3':          { maxRetries: 2, backoffMs: 200, failOnAttempts: [] },
      'Response':    { maxRetries: 0, backoffMs: 200, failOnAttempts: [] }
    },
    sns: { enabled: true, maxRetries: 1, backoffMs: 200, failOnAttempts: [] },
    teachingNote: 'A 4xx client error is not retryable: the request dies at the gateway, all downstream nodes are cancelled, final status FAILURE.'
  },
  'lambda-execution-failure': {
    name: 'Lambda Execution Failure',
    description: 'The Lambda handler throws an unhandled runtime error on every attempt; retries are exhausted.',
    layout: 'full',
    expectedFinalStatus: 'FAILURE',
    path: ['API Gateway', 'Lambda', 'DynamoDB', 'S3', 'Response'],
    steps: {
      'API Gateway': { maxRetries: 0, backoffMs: 200, failOnAttempts: [] },
      'Lambda':      {
        maxRetries: 2, backoffMs: 200, failOnAttempts: [1, 2, 3],
        failure: { code: 'InternalServerError', httpStatus: 500, message: 'Runtime.UnhandledError: null reference in handler.' }
      },
      'DynamoDB':    { maxRetries: 2, backoffMs: 200, failOnAttempts: [] },
      'S3':          { maxRetries: 2, backoffMs: 200, failOnAttempts: [] },
      'Response':    { maxRetries: 0, backoffMs: 200, failOnAttempts: [] }
    },
    sns: { enabled: true, maxRetries: 1, backoffMs: 200, failOnAttempts: [] },
    teachingNote: 'A 5xx server error IS retryable (maxRetries 2 → 3 total attempts), but every attempt fails, so the run finalizes as FAILURE.'
  },
  'dynamodb-throttling': {
    name: 'DynamoDB Throttling',
    description: 'DynamoDB returns ProvisionedThroughputExceeded on the first two attempts; exponential backoff recovers on attempt 3.',
    layout: 'full',
    expectedFinalStatus: 'SUCCESS',
    path: ['API Gateway', 'Lambda', 'DynamoDB', 'S3', 'Response'],
    steps: {
      'API Gateway': { maxRetries: 0, backoffMs: 200, failOnAttempts: [] },
      'Lambda':      { maxRetries: 2, backoffMs: 200, failOnAttempts: [] },
      'DynamoDB':    {
        maxRetries: 2, backoffMs: 200, failOnAttempts: [1, 2],
        failure: { code: 'ProvisionedThroughputExceededException', httpStatus: 400, message: 'Table write capacity exceeded (throttling — transient).' }
      },
      'S3':          { maxRetries: 2, backoffMs: 200, failOnAttempts: [] },
      'Response':    { maxRetries: 0, backoffMs: 200, failOnAttempts: [] }
    },
    sns: { enabled: true, maxRetries: 1, backoffMs: 200, failOnAttempts: [] },
    teachingNote: 'Throttling is transient: attempts 1–2 fail, attempt 3 succeeds after backoff, and the request still finalizes as SUCCESS.'
  },
  's3-object-not-found': {
    name: 'S3 Object Not Found',
    description: 'The S3 GET returns NoSuchKey (404); the object truly does not exist, so retrying cannot help.',
    layout: 'full',
    expectedFinalStatus: 'FAILURE',
    path: ['API Gateway', 'Lambda', 'DynamoDB', 'S3', 'Response'],
    steps: {
      'API Gateway': { maxRetries: 0, backoffMs: 200, failOnAttempts: [] },
      'Lambda':      { maxRetries: 2, backoffMs: 200, failOnAttempts: [] },
      'DynamoDB':    { maxRetries: 2, backoffMs: 200, failOnAttempts: [] },
      'S3':          {
        maxRetries: 0, backoffMs: 200, failOnAttempts: [1],
        failure: { code: 'NoSuchKey', httpStatus: 404, message: 'The specified object does not exist.' }
      },
      'Response':    { maxRetries: 0, backoffMs: 200, failOnAttempts: [] }
    },
    sns: { enabled: true, maxRetries: 1, backoffMs: 200, failOnAttempts: [] },
    teachingNote: 'A 404 is a deterministic client error, not transient: no retries, downstream Response is cancelled, final status FAILURE.'
  },
  'sns-publishing-failure': {
    name: 'SNS Publishing Failure',
    description: 'The optional SNS notification branch fails after its retry, but the mandatory request has already returned a 200.',
    layout: 'full',
    expectedFinalStatus: 'SUCCESS',
    path: ['API Gateway', 'Lambda', 'DynamoDB', 'S3', 'Response'],
    steps: {
      'API Gateway': { maxRetries: 0, backoffMs: 200, failOnAttempts: [] },
      'Lambda':      { maxRetries: 2, backoffMs: 200, failOnAttempts: [] },
      'DynamoDB':    { maxRetries: 2, backoffMs: 200, failOnAttempts: [] },
      'S3':          { maxRetries: 2, backoffMs: 200, failOnAttempts: [] },
      'Response':    { maxRetries: 0, backoffMs: 200, failOnAttempts: [] }
    },
    sns: {
      enabled: true, maxRetries: 1, backoffMs: 200, failOnAttempts: [1, 2],
      failure: { code: 'InternalError', httpStatus: 500, message: 'SNS failed to publish the notification (injected).' }
    },
    teachingNote: 'SNS is an optional branch: its failure is logged as its own node event but never changes the mandatory request\u2019s final SUCCESS status.'
  },
  'retry-and-recovery': {
    name: 'Retry and Recovery',
    description: 'Lambda returns a transient 503 on attempt 1 only; the retry succeeds on attempt 2 and the request completes.',
    layout: 'full',
    expectedFinalStatus: 'SUCCESS',
    path: ['API Gateway', 'Lambda', 'DynamoDB', 'S3', 'Response'],
    steps: {
      'API Gateway': { maxRetries: 0, backoffMs: 200, failOnAttempts: [] },
      'Lambda':      {
        maxRetries: 2, backoffMs: 200, failOnAttempts: [1],
        failure: { code: 'ServiceUnavailableException', httpStatus: 503, message: 'Transient upstream error (injected on attempt 1 only).' }
      },
      'DynamoDB':    { maxRetries: 2, backoffMs: 200, failOnAttempts: [] },
      'S3':          { maxRetries: 2, backoffMs: 200, failOnAttempts: [] },
      'Response':    { maxRetries: 0, backoffMs: 200, failOnAttempts: [] }
    },
    sns: { enabled: true, maxRetries: 1, backoffMs: 200, failOnAttempts: [] },
    teachingNote: 'Demonstrates the retry model: total attempts = maxRetries + 1, failOnAttempts marks exactly which attempts fail, and recovery still ends in SUCCESS.'
  }
};
