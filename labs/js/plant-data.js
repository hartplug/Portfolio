/* What each machine stands for. Latencies are typical-looking figures for a teaching model, not measurements. */
export const TIERS = {
  edge: { name: "Network edge", note: "Where names become addresses and traffic enters the network." },
  security: { name: "Security and ingress", note: "Every request is shaped and checked before it reaches any code." },
  compute: { name: "Compute", note: "Private servers and containers that do the actual work." },
  data: { name: "Data", note: "The system of record, copied to standby machines." },
  observe: { name: "Observability", note: "Logs, metrics and alarms from every tier, collected in one place." },
};
export const NODES = {
  route53: { tier: "edge", name: "Route 53", machine: "A turning directory globe. The capsule passes through its centre and leaves with an address.", role: "Turns the domain name into the address of the load balancer. It answers first, before any request is sent.", ms: 18, facts: [["Type", "DNS, global"], ["Fails to", "Healthy region"]], step: "The name is looked up" },
  igw: { tier: "edge", name: "Internet gateway", machine: "A double airlock. Its two shutters open only while a capsule passes.", role: "The network's front door. It connects the public subnets to the internet and holds no logic of its own.", ms: 1, facts: [["Scope", "Whole VPC"], ["Scaling", "Managed by AWS"]], step: "The request enters the network" },
  alb: { tier: "edge", name: "Load balancer", machine: "A rotary valve. It sends one capsule round the front, the next round the back.", role: "Ends the TLS connection, checks which targets are healthy and shares requests between them.", ms: 3, facts: [["Spread", "Two zones"], ["Health check", "Every 15 s"]], step: "A healthy target is chosen" },
  api: { tier: "security", name: "API / Ingress", machine: "A scanner arch on a conveyor. Malformed requests turn red and drop into the bin.", role: "Matches the route, checks the shape of the request and applies rate limits.", ms: 5, facts: [["Route", "POST /orders"], ["Rejects with", "400 or 429"]], step: "Route and body are validated" },
  iam: { tier: "security", name: "IAM", machine: "A vault. The bolts pull back and the door swings open once permission is shown.", role: "Decides what the caller and the workload may do. Access is denied unless a policy allows it.", ms: 2, facts: [["Model", "Least privilege"], ["Default", "Deny"]], step: "Permission is checked" },
  compute: { tier: "compute", name: "App servers", machine: "Four server cabinets fed from the pipe above. A robot arm replaces any that fail.", role: "Application servers in a private subnet. The group adds or removes machines as load changes.", ms: 12, facts: [["Subnet", "Private"], ["Scaling", "On CPU load"]], step: "The application takes over" },
  containers: { tier: "compute", name: "Containers", machine: "A glass work cell, with a crane restacking containers behind it.", role: "Small isolated services that run the order logic and can be replaced one at a time.", ms: 21, facts: [["Rollout", "One at a time"], ["Restart", "Automatic"]], step: "Order logic runs" },
  rds: { tier: "data", name: "RDS cluster", machine: "Three drums of spinning platters. Every write travels across to both standbys.", role: "The primary database takes writes. Standby copies follow it and can take over if it fails.", ms: 7, facts: [["Layout", "Primary, two standbys"], ["Backups", "Automatic"]], step: "The order is written and copied" },
  cloudwatch: { tier: "observe", name: "CloudWatch", machine: "The control tower. Its screens chart this simulation as it runs.", role: "Receives logs and metrics from every tier. It never holds a request up.", ms: 0, facts: [["Path", "Alongside the request"], ["Alerts", "On error rate"]], step: "The trace is recorded" },
};
