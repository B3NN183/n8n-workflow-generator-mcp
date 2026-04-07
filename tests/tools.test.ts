import { describe, it, expect } from "vitest";
import { getWorkflowTemplate } from "../src/tools.js";
import { VALID_CATEGORIES } from "../src/templates.js";

describe("getWorkflowTemplate", () => {
  it("returns a template for each valid category", () => {
    for (const category of VALID_CATEGORIES) {
      const result = getWorkflowTemplate(category);
      expect(result.category).toBe(category);
      expect(result.name).toBeTruthy();
      expect(result.description).toBeTruthy();
      expect(result.workflow_json).toBeTruthy();
    }
  });

  it("returns valid JSON in workflow_json", () => {
    const result = getWorkflowTemplate("email-automation");
    expect(() => JSON.parse(result.workflow_json)).not.toThrow();
    const workflow = JSON.parse(result.workflow_json);
    expect(workflow.nodes).toBeDefined();
    expect(Array.isArray(workflow.nodes)).toBe(true);
    expect(workflow.nodes.length).toBeGreaterThan(0);
    expect(workflow.connections).toBeDefined();
  });

  it("workflow has required n8n structure", () => {
    for (const category of VALID_CATEGORIES) {
      const result = getWorkflowTemplate(category);
      const workflow = JSON.parse(result.workflow_json);
      // Each node must have required fields
      for (const node of workflow.nodes) {
        expect(node.id).toBeTruthy();
        expect(node.name).toBeTruthy();
        expect(node.type).toMatch(/^n8n-nodes-base\./);
        expect(Array.isArray(node.position)).toBe(true);
        expect(node.position).toHaveLength(2);
      }
    }
  });

  it("throws for unknown category", () => {
    expect(() => getWorkflowTemplate("unknown-category")).toThrow();
  });

  it("is case-insensitive", () => {
    const lower = getWorkflowTemplate("email-automation");
    const upper = getWorkflowTemplate("EMAIL-AUTOMATION");
    expect(lower.name).toBe(upper.name);
  });
});

describe("VALID_CATEGORIES", () => {
  it("includes all required categories", () => {
    expect(VALID_CATEGORIES).toContain("email-automation");
    expect(VALID_CATEGORIES).toContain("lead-gen");
    expect(VALID_CATEGORIES).toContain("crm-sync");
    expect(VALID_CATEGORIES).toContain("ecommerce");
    expect(VALID_CATEGORIES).toContain("social-media");
  });
});
