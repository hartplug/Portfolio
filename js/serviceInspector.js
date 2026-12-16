// serviceInspector.js
// Updates the inspector pane with service details.
//
// P3.7 — Interactive Service Learning (owner-authorized narrow exception):
// the inspector now renders an approved Service Dossier for the six services
// of the execution architecture. Everything else is unchanged: the original
// service descriptions are kept verbatim, show()'s signature, the placeholder
// text, and the selection behavior are identical to the accepted baseline.
// Rendering uses DOM element creation + textContent only — no dynamic string
// is ever interpolated into HTML (the accepted P3.6 rendering standard).
//
// Dossier content is the owner-reviewed amended wording, copied verbatim:
// every architecture role is framed as THIS LAB'S simulated request path,
// and the CloudWatch and SNS entries carry explicit lab-versus-production
// distinctions.

const serviceDescriptions = {
  'API Gateway': 'Managed entry point for HTTP requests, routes to Lambda functions.',
  'Lambda': 'Serverless compute that runs code in response to events.',
  'DynamoDB': 'Fully managed NoSQL database.',
  'S3': 'Object storage for files and static assets.',
  'SNS': 'Pub/Sub messaging service.',
  'CloudWatch': 'Monitoring and observability platform.',
  'Athena': 'Serverless query service for S3 data.',
  'SageMaker': 'Managed ML model training and inference.',
  'EventBridge': 'Event bus for decoupled architectures.',
  'CodeBuild': 'Continuous integration build service.',
  'Lambda@Edge': 'Runs Lambda functions at CloudFront edge locations.',
  'CloudFront': 'Content Delivery Network for fast global distribution.'
};

// P3.7 Service Dossiers — approved amended content, verbatim. Only the six
// services of the execution architecture carry a dossier; every other
// service keeps the original name + description behavior.
const serviceDossiers = {
  'API Gateway': {
    architecture: "Within this lab's simulated request path: the front door — every run starts here, and the request body is schema-validated before anything downstream is invoked. Real applications may place different services (or none) in front of Lambda.",
    inputs: 'Inbound HTTP request (method, path, JSON body) → validated request forwarded to Lambda, or a 4xx rejection returned to the caller.',
    talks: 'Invokes Lambda (mandatory path); reports telemetry to CloudWatch.',
    failure: "Caller-side errors stop the request here — a 400 (BadRequestException) never reaches Lambda and is never retried; every downstream node is cancelled (API Validation Failure scenario).",
    real: "The public API behind mobile and web apps without running your own servers — e.g. a delivery app's order endpoint."
  },
  'Lambda': {
    architecture: "Within this lab's simulated request path: the brain — invoked by API Gateway, reading/writing DynamoDB, and triggering the optional SNS notification after it succeeds. Real architectures may invoke Lambda from many other event sources.",
    inputs: 'Event payload (the validated request) → processed result, or an unhandled runtime error.',
    talks: 'Called by API Gateway; calls DynamoDB (mandatory); triggers SNS (optional branch).',
    failure: 'A 5xx (InternalServerError) is retried with backoff but keeps failing while the defect is in the handler code (Lambda Execution Failure); a transient 503 recovers on the retry (Retry and Recovery).',
    real: 'Glue code for events — image thumbnailing on upload, stream processing, API backends, paid per invocation.'
  },
  'DynamoDB': {
    architecture: "Within this lab's simulated request path: the storage step — the request's record is written between the Lambda and S3 stages. Real systems may use DynamoDB anywhere in their own flow, or other stores entirely.",
    inputs: 'Item write/read (key + attributes) → acknowledged write or retrieved item.',
    talks: 'Called by Lambda (mandatory path); the flow continues to S3 afterward.',
    failure: 'Throttling — ProvisionedThroughputExceededException carries HTTP 400 but is a capacity signal, not a caller error; the engine retries with backoff and recovers on attempt 3 (DynamoDB Throttling).',
    real: 'Session stores, shopping carts, and user profiles where predictable single-digit-millisecond latency matters.'
  },
  'S3': {
    architecture: "Within this lab's simulated request path: the archival stage — the record is persisted as an object before the Response completes the request. Real pipelines may write to S3 from anywhere, or not at all.",
    inputs: 'Object PUT/GET (key + bytes) → stored object or retrieved content.',
    talks: 'Receives the record from the flow after DynamoDB; Response finalizes after the S3 step.',
    failure: 'NoSuchKey (404) is deterministic — the object simply is not there, so no retry can help; the request finalizes as FAILURE (S3 Object Not Found).',
    real: 'Static website hosting, backups, data lakes, and media delivery.'
  },
  'SNS': {
    architecture: "Within this lab's simulated request path: the only optional branch — launched after Lambda succeeds and never awaited by the mandatory path. This isolation is a property of this lab's simulation: its failure is logged as its own node event and never changes the mandatory request's final status. In production, whether a notification failure affects your outcome depends entirely on how you design the integration — nothing about SNS itself guarantees this isolation.",
    inputs: 'Message payload (topic, subject, body) → fan-out delivery to subscribers.',
    talks: 'Triggered by Lambda (the optional connection in the graph); never gates the request.',
    failure: 'InternalError on both attempts is logged as its own node event while the request still finalizes as SUCCESS (SNS Publishing Failure) — the lab hard-codes this so you can observe the isolation.',
    real: 'Order-confirmation emails, alert fan-out to operations teams, event distribution to many consumers.'
  },
  'CloudWatch': {
    architecture: "Within this lab's simulated request path: telemetry-only — the lab models every service reporting its telemetry to CloudWatch automatically. Real AWS services emit logs and metrics only where you configure them — log groups, metric filters, agents, or SDK instrumentation; automatic all-service telemetry is the lab's simplification of the intended pattern, not an AWS default.",
    inputs: 'Logs and metrics from each service → dashboards, metrics, and alarms.',
    talks: 'Receives the dashed telemetry lines from every service; no service waits on it.',
    failure: 'Telemetry never fails a request here — but in real systems missing telemetry is how outages go unnoticed; observability is a reliability concern, not a request-path one.',
    real: 'Dashboards for API latency and error rates, and alarms that page the on-call engineer.'
  }
};

// Safe DOM helpers (P3.6 rendering standard): createElement + textContent
// only; no dynamic string is ever placed into unsanitized HTML.
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function line(pane, label, text) {
  const p = el('p', 'dossier-line');
  const lead = el('strong', null, `${label} `);
  p.appendChild(lead);
  p.appendChild(document.createTextNode(text));
  pane.appendChild(p);
}

export const ServiceInspector = {
  show(serviceName) {
    const pane = document.getElementById('serviceInspector');
    if (!pane) return;
    const cleanName = (serviceName || '').trim();
    // Empty-state handling (unchanged placeholder text and structure).
    if (!cleanName) {
      pane.replaceChildren(
        el('h2', null, 'Service Inspector'),
        el('p', null, 'Select a service to explore its role.')
      );
      return;
    }
    const description = serviceDescriptions[cleanName] || 'No description available.';
    const dossier = serviceDossiers[cleanName];
    const frag = document.createDocumentFragment();
    frag.appendChild(el('h2', null, 'Service Inspector'));
    const nameP = el('p', null);
    nameP.appendChild(el('strong', null, cleanName));
    frag.appendChild(nameP);
    frag.appendChild(el('p', null, description));
    if (dossier) {
      const box = el('div', 'dossier');
      line(box, 'In this architecture:', dossier.architecture);
      line(box, 'Inputs → Outputs:', dossier.inputs);
      line(box, 'Talks to:', dossier.talks);
      const failureDetails = el('details', 'dossier-section');
      failureDetails.appendChild(el('summary', null, 'Failure modes in this lab'));
      failureDetails.appendChild(el('p', 'dossier-line', dossier.failure));
      box.appendChild(failureDetails);
      const realDetails = el('details', 'dossier-section');
      realDetails.appendChild(el('summary', null, 'In the real world'));
      realDetails.appendChild(el('p', 'dossier-line', dossier.real));
      box.appendChild(realDetails);
      frag.appendChild(box);
    }
    pane.replaceChildren(frag);
  }
};
