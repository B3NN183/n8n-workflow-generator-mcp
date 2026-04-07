/**
 * Pure tool functions — business logic for n8n Workflow Generator MCP Server.
 * All Claude API calls happen here. No MCP dependency.
 */

import Anthropic from "@anthropic-ai/sdk";
import { TEMPLATES, VALID_CATEGORIES } from "./templates.js";

// Lazy-init Anthropic client (only fails at call-time if key missing)
let _client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!_client) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error(
        "ANTHROPIC_API_KEY environment variable is not set. " +
          "Please configure it in your MCPize server settings."
      );
    }
    _client = new Anthropic({ apiKey });
  }
  return _client;
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface GenerateWorkflowResult {
  [key: string]: unknown;
  workflow_json: string;
  name: string;
  description: string;
  node_count: number;
}

export interface GetTemplateResult {
  [key: string]: unknown;
  workflow_json: string;
  name: string;
  description: string;
  category: string;
}

export interface AnalyzeWorkflowResult {
  [key: string]: unknown;
  summary: string;
  insights: string[];
  complexity: string;
  node_count: number;
  trigger_type: string;
}

// ─── System Prompts ───────────────────────────────────────────────────────────

const GENERATE_SYSTEM_PROMPT = `You are an expert n8n workflow developer. Generate a complete, valid n8n workflow JSON based on the user's description.

The output MUST be valid n8n workflow JSON with this exact structure:
{
  "name": "Descriptive Workflow Name",
  "nodes": [
    {
      "parameters": { ... },
      "id": "unique-node-id",
      "name": "Human-Readable Node Name",
      "type": "n8n-nodes-base.typehere",
      "typeVersion": 1,
      "position": [x, y]
    }
  ],
  "connections": {
    "Source Node Name": {
      "main": [[{"node": "Target Node Name", "type": "main", "index": 0}]]
    }
  },
  "active": false,
  "settings": {"executionOrder": "v1"},
  "id": "wf-generated-001"
}

Common n8n node types to use:
- Triggers: n8n-nodes-base.webhook, n8n-nodes-base.scheduleTrigger, n8n-nodes-base.gmailTrigger, n8n-nodes-base.rssFeedReadTrigger, n8n-nodes-base.hubspotTrigger
- Actions: n8n-nodes-base.gmail (send), n8n-nodes-base.emailSend, n8n-nodes-base.slack, n8n-nodes-base.httpRequest, n8n-nodes-base.hubspot, n8n-nodes-base.airtable, n8n-nodes-base.notion, n8n-nodes-base.googleSheets
- Logic: n8n-nodes-base.if, n8n-nodes-base.switch, n8n-nodes-base.merge, n8n-nodes-base.set, n8n-nodes-base.code, n8n-nodes-base.splitInBatches
- Utilities: n8n-nodes-base.noOp, n8n-nodes-base.respondToWebhook

Rules:
- Always start with a trigger node
- Use n8n expressions like ={{$json["fieldName"]}} for dynamic values
- Position nodes left-to-right with 250px horizontal spacing and 200px vertical spacing
- Use descriptive node names (not "Node 1", "Node 2")
- typeVersion should typically be 1 or 2 depending on the node
- Return ONLY valid JSON — no markdown code blocks, no explanations`;

const ANALYZE_SYSTEM_PROMPT = `You are an expert n8n workflow developer and automation consultant. Analyze the provided n8n workflow JSON and return insights.

Your response MUST be valid JSON with exactly this structure:
{
  "summary": "One sentence describing what this workflow does",
  "insights": [
    "Specific actionable insight 1",
    "Specific actionable insight 2",
    "Specific actionable insight 3"
  ],
  "complexity": "simple|moderate|complex"
}

Analysis guidelines:
- summary: Describe the workflow purpose in plain language
- insights: Provide 3-5 specific, actionable recommendations covering:
  * Error handling (missing error branches, no retry logic)
  * Performance (unnecessary nodes, missing batching, polling frequency)
  * Reliability (credential management, webhook validation)
  * Maintainability (node naming, missing notes, hardcoded values)
  * Security (exposed secrets in parameters, missing authentication)
- complexity: "simple" (1-5 nodes), "moderate" (6-15 nodes), "complex" (16+ nodes)

Return ONLY valid JSON — no markdown code blocks, no explanations`;

// ─── Tool Implementations ─────────────────────────────────────────────────────

/**
 * Generate a complete n8n workflow JSON from a natural language description.
 */
export async function generateWorkflow(
  description: string
): Promise<GenerateWorkflowResult> {
  const client = getClient();

  const message = await client.messages.create({
    model: "claude-opus-4-6",
    max_tokens: 4096,
    messages: [
      {
        role: "user",
        content: `Generate an n8n workflow for: ${description}`,
      },
    ],
    system: GENERATE_SYSTEM_PROMPT,
  });

  const rawText =
    message.content[0].type === "text" ? message.content[0].text : "";

  // Strip markdown code blocks if present
  const cleanedText = rawText
    .replace(/^```(?:json)?\n?/m, "")
    .replace(/\n?```$/m, "")
    .trim();

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleanedText) as Record<string, unknown>;
  } catch {
    throw new Error(
      "Generated workflow is not valid JSON. Please try a more specific description."
    );
  }

  const nodes = (parsed.nodes as unknown[]) || [];
  const workflowName = (parsed.name as string) || "Generated n8n Workflow";

  return {
    workflow_json: JSON.stringify(parsed, null, 2),
    name: workflowName,
    description: `n8n workflow with ${nodes.length} nodes. Import this JSON directly in n8n.`,
    node_count: nodes.length,
  };
}

/**
 * Return a pre-built n8n workflow template for a given category.
 */
export function getWorkflowTemplate(category: string): GetTemplateResult {
  const normalized = category.toLowerCase().trim();
  const template = TEMPLATES[normalized];

  if (!template) {
    throw new Error(
      `Unknown category: "${category}". Valid categories: ${VALID_CATEGORIES.join(", ")}`
    );
  }

  return {
    workflow_json: JSON.stringify(template.workflow, null, 2),
    name: template.name,
    description: template.description,
    category: template.category,
  };
}

/**
 * Analyze an existing n8n workflow JSON and return optimization insights.
 */
export async function analyzeWorkflow(
  workflowJson: string
): Promise<AnalyzeWorkflowResult> {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(workflowJson) as Record<string, unknown>;
  } catch {
    throw new Error(
      "Invalid JSON provided. Please paste the complete n8n workflow JSON."
    );
  }

  if (!parsed.nodes) {
    throw new Error(
      "The provided JSON does not appear to be a valid n8n workflow (missing 'nodes' field)."
    );
  }

  const nodes = (parsed.nodes as unknown[]) || [];
  const nodeCount = nodes.length;

  const firstNode = nodes[0] as Record<string, unknown> | undefined;
  const triggerType =
    (firstNode?.type as string)?.replace("n8n-nodes-base.", "") || "unknown";

  const client = getClient();

  const message = await client.messages.create({
    model: "claude-opus-4-6",
    max_tokens: 2048,
    messages: [
      {
        role: "user",
        content: `Analyze this n8n workflow:\n\n${workflowJson}`,
      },
    ],
    system: ANALYZE_SYSTEM_PROMPT,
  });

  const rawText =
    message.content[0].type === "text" ? message.content[0].text : "{}";

  const cleanedText = rawText
    .replace(/^```(?:json)?\n?/m, "")
    .replace(/\n?```$/m, "")
    .trim();

  let analysisResult: {
    summary?: string;
    insights?: string[];
    complexity?: string;
  };
  try {
    analysisResult = JSON.parse(cleanedText) as typeof analysisResult;
  } catch {
    analysisResult = {
      summary: "Workflow analysis complete.",
      insights: ["Consider adding error handling branches to all critical nodes."],
      complexity:
        nodeCount <= 5 ? "simple" : nodeCount <= 15 ? "moderate" : "complex",
    };
  }

  return {
    summary: analysisResult.summary || "Workflow analysis complete.",
    insights: analysisResult.insights || [],
    complexity: analysisResult.complexity || "moderate",
    node_count: nodeCount,
    trigger_type: triggerType,
  };
}
