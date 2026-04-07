import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import express, { Request, Response } from "express";
import { z } from "zod";
import chalk from "chalk";
import { generateWorkflow, getWorkflowTemplate, analyzeWorkflow } from "./tools.js";
import { VALID_CATEGORIES } from "./templates.js";

// ============================================================================
// Dev Logging Utilities
// ============================================================================

const isDev = process.env.NODE_ENV !== "production";

function timestamp(): string {
  return new Date().toLocaleTimeString("en-US", { hour12: false });
}

function formatLatency(ms: number): string {
  if (ms < 100) return chalk.green(`${ms}ms`);
  if (ms < 500) return chalk.yellow(`${ms}ms`);
  return chalk.red(`${ms}ms`);
}

function truncate(str: string, maxLen = 80): string {
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 3) + "...";
}

function logRequest(method: string, params?: unknown): void {
  if (!isDev) return;
  const paramsStr = params ? chalk.gray(` ${truncate(JSON.stringify(params))}`) : "";
  console.log(`${chalk.gray(`[${timestamp()}]`)} ${chalk.cyan("→")} ${method}${paramsStr}`);
}

function logResponse(method: string, result: unknown, latencyMs: number): void {
  if (!isDev) return;
  const latency = formatLatency(latencyMs);
  if (method === "tools/call" && result) {
    const resultStr = typeof result === "string" ? result : JSON.stringify(result);
    console.log(
      `${chalk.gray(`[${timestamp()}]`)} ${chalk.green("←")} ${truncate(resultStr)} ${chalk.gray(`(${latency})`)}`
    );
  } else {
    console.log(`${chalk.gray(`[${timestamp()}]`)} ${chalk.green("✓")} ${method} ${chalk.gray(`(${latency})`)}`);
  }
}

function logError(method: string, error: unknown, latencyMs: number): void {
  const latency = formatLatency(latencyMs);
  let errorMsg: string;
  if (error instanceof Error) {
    errorMsg = error.message;
  } else if (typeof error === "object" && error !== null) {
    const rpcError = error as { message?: string; code?: number };
    errorMsg = rpcError.message || `Error ${rpcError.code || "unknown"}`;
  } else {
    errorMsg = String(error);
  }
  console.log(
    `${chalk.gray(`[${timestamp()}]`)} ${chalk.red("✖")} ${method} ${chalk.red(truncate(errorMsg))} ${chalk.gray(`(${latency})`)}`
  );
}

// ============================================================================
// MCP Server Setup
// ============================================================================

const server = new McpServer({
  name: "n8n-workflow-generator",
  version: "1.0.0",
});

// ─── Tool 1: generate_workflow ────────────────────────────────────────────────
server.registerTool(
  "generate_workflow",
  {
    title: "Generate n8n Workflow",
    description:
      "Generate a complete, ready-to-import n8n workflow JSON from a natural language description. " +
      "Describe what you want to automate and get a full workflow with nodes, connections, and parameters. " +
      "Example: 'Send a Slack message when a new HubSpot lead comes in' or 'Every day at 9am, fetch new rows from Google Sheets and send emails'.",
    inputSchema: {
      description: z
        .string()
        .min(10)
        .describe(
          "Natural language description of the automation workflow to generate. " +
            "Be specific about: trigger (what starts it), actions (what it does), and integrations (which tools/services)."
        ),
    },
    outputSchema: {
      workflow_json: z.string(),
      name: z.string(),
      description: z.string(),
      node_count: z.number(),
    },
  },
  async ({ description }) => {
    const output = await generateWorkflow(description);
    return {
      content: [{ type: "text", text: JSON.stringify(output) }],
      structuredContent: output,
    };
  }
);

// ─── Tool 2: get_workflow_template ────────────────────────────────────────────
server.registerTool(
  "get_workflow_template",
  {
    title: "Get n8n Workflow Template",
    description:
      "Get a pre-built, production-ready n8n workflow template for a specific category. " +
      "Templates are complete workflows that can be imported directly into n8n with minimal configuration. " +
      `Available categories: ${VALID_CATEGORIES.join(", ")}.`,
    inputSchema: {
      category: z
        .enum(VALID_CATEGORIES as [string, ...string[]])
        .describe(
          `Workflow category. Choose from: ${VALID_CATEGORIES.join(", ")}. ` +
            "email-automation=auto-reply workflows, lead-gen=lead capture & CRM, " +
            "crm-sync=sync between CRM tools, ecommerce=order processing, social-media=social posting."
        ),
    },
    outputSchema: {
      workflow_json: z.string(),
      name: z.string(),
      description: z.string(),
      category: z.string(),
    },
  },
  async ({ category }) => {
    const output = getWorkflowTemplate(category);
    return {
      content: [{ type: "text", text: JSON.stringify(output) }],
      structuredContent: output,
    };
  }
);

// ─── Tool 3: analyze_workflow ─────────────────────────────────────────────────
server.registerTool(
  "analyze_workflow",
  {
    title: "Analyze n8n Workflow",
    description:
      "Analyze an existing n8n workflow JSON and receive expert optimization insights. " +
      "Identifies issues with error handling, performance, reliability, security, and maintainability. " +
      "Paste your exported n8n workflow JSON to get actionable improvement recommendations.",
    inputSchema: {
      workflow_json: z
        .string()
        .min(50)
        .describe(
          "The complete n8n workflow JSON to analyze. " +
            "Export it from n8n via: Workflow menu → Download → Copy the JSON content."
        ),
    },
    outputSchema: {
      summary: z.string(),
      insights: z.array(z.string()),
      complexity: z.string(),
      node_count: z.number(),
      trigger_type: z.string(),
    },
  },
  async ({ workflow_json }) => {
    const output = await analyzeWorkflow(workflow_json);
    return {
      content: [{ type: "text", text: JSON.stringify(output) }],
      structuredContent: output,
    };
  }
);

// ============================================================================
// Express App Setup
// ============================================================================

const app = express();
app.use(express.json({ limit: "2mb" })); // n8n workflows can be large

app.get("/health", (_req: Request, res: Response) => {
  res.status(200).json({ status: "healthy", server: "n8n-workflow-generator", version: "1.0.0" });
});

app.post("/mcp", async (req: Request, res: Response) => {
  const startTime = Date.now();
  const body = req.body;
  const method = body?.method || "unknown";
  const params = body?.params;

  if (method === "tools/call") {
    const toolName = params?.name || "unknown";
    const toolArgs = params?.arguments;
    logRequest(`tools/call ${chalk.bold(toolName)}`, toolArgs);
  } else if (method !== "notifications/initialized") {
    logRequest(method, params);
  }

  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  let responseBody = "";
  const originalWrite = res.write.bind(res) as typeof res.write;
  const originalEnd = res.end.bind(res) as typeof res.end;

  res.write = function (
    chunk: unknown,
    encodingOrCallback?: BufferEncoding | ((error: Error | null | undefined) => void),
    callback?: (error: Error | null | undefined) => void
  ) {
    if (chunk) {
      responseBody += typeof chunk === "string" ? chunk : Buffer.from(chunk as ArrayBuffer).toString();
    }
    return originalWrite(chunk as string, encodingOrCallback as BufferEncoding, callback);
  };

  res.end = function (
    chunk?: unknown,
    encodingOrCallback?: BufferEncoding | (() => void),
    callback?: () => void
  ) {
    if (chunk) {
      responseBody += typeof chunk === "string" ? chunk : Buffer.from(chunk as ArrayBuffer).toString();
    }
    if (method !== "notifications/initialized") {
      const latency = Date.now() - startTime;
      try {
        const rpcResponse = JSON.parse(responseBody) as { result?: unknown; error?: unknown };
        if (rpcResponse?.error) {
          logError(method, rpcResponse.error, latency);
        } else if (method === "tools/call") {
          const content = (rpcResponse?.result as { content?: Array<{ text?: string }> })?.content;
          logResponse(method, content?.[0]?.text, latency);
        } else {
          logResponse(method, null, latency);
        }
      } catch {
        logResponse(method, null, latency);
      }
    }
    return originalEnd(chunk as string, encodingOrCallback as BufferEncoding, callback);
  };

  res.on("close", () => { transport.close(); });

  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

app.use((_err: unknown, _req: Request, res: Response, _next: Function) => {
  res.status(500).json({ error: "Internal server error" });
});

// ============================================================================
// Start Server
// ============================================================================

const port = parseInt(process.env.PORT || "8080");
const httpServer = app.listen(port, () => {
  console.log();
  console.log(chalk.bold("n8n Workflow Generator MCP Server"), chalk.cyan(`http://localhost:${port}`));
  console.log(`  ${chalk.gray("Health:")} http://localhost:${port}/health`);
  console.log(`  ${chalk.gray("MCP:")}    http://localhost:${port}/mcp`);
  console.log(`  ${chalk.gray("Tools:")}  generate_workflow | get_workflow_template | analyze_workflow`);
  if (isDev) {
    console.log();
    console.log(chalk.gray("─".repeat(50)));
    console.log();
  }
});

process.on("SIGTERM", () => {
  console.log("Received SIGTERM, shutting down...");
  httpServer.close(() => { process.exit(0); });
});
