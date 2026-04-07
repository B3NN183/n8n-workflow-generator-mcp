/**
 * Pre-built n8n workflow templates by category.
 * Ready to import into n8n — no modifications needed.
 */

export interface WorkflowTemplate {
  name: string;
  description: string;
  category: string;
  workflow: object;
}

export const TEMPLATES: Record<string, WorkflowTemplate> = {
  "email-automation": {
    name: "Email Auto-Reply for Support",
    description:
      "Monitors Gmail for incoming support emails and sends an automated acknowledgment reply within seconds.",
    category: "email-automation",
    workflow: {
      name: "Email Auto-Reply for Support",
      nodes: [
        {
          parameters: {
            pollTimes: { item: [{ mode: "everyMinute" }] },
            filters: {},
          },
          id: "node-gmail-trigger",
          name: "Gmail Trigger",
          type: "n8n-nodes-base.gmailTrigger",
          typeVersion: 1,
          position: [250, 300],
        },
        {
          parameters: {
            conditions: {
              string: [
                {
                  value1: "={{$json[\"subject\"]}}",
                  operation: "notContains",
                  value2: "Re:",
                },
              ],
            },
          },
          id: "node-if-new",
          name: "Is New Email?",
          type: "n8n-nodes-base.if",
          typeVersion: 1,
          position: [500, 300],
        },
        {
          parameters: {
            sendTo: "={{$json[\"from\"][\"value\"][0][\"address\"]}}",
            subject: "=Re: {{$json[\"subject\"]}}",
            emailType: "html",
            message:
              "=<p>Thank you for contacting us!</p><p>We have received your message and will respond within 24 hours.</p><p>Your ticket reference: <strong>{{$json[\"messageId\"]}}</strong></p>",
            options: {},
          },
          id: "node-send-reply",
          name: "Send Auto-Reply",
          type: "n8n-nodes-base.gmail",
          typeVersion: 2,
          position: [750, 200],
        },
        {
          parameters: {},
          id: "node-no-op",
          name: "Skip (Already Replied)",
          type: "n8n-nodes-base.noOp",
          typeVersion: 1,
          position: [750, 400],
        },
      ],
      connections: {
        "Gmail Trigger": {
          main: [[{ node: "Is New Email?", type: "main", index: 0 }]],
        },
        "Is New Email?": {
          main: [
            [{ node: "Send Auto-Reply", type: "main", index: 0 }],
            [{ node: "Skip (Already Replied)", type: "main", index: 0 }],
          ],
        },
      },
      active: false,
      settings: { executionOrder: "v1" },
      id: "tpl-email-automation",
    },
  },

  "lead-gen": {
    name: "Webhook Lead Capture → HubSpot + Slack",
    description:
      "Captures leads from any web form via webhook, creates a HubSpot contact, and sends a Slack notification to the sales team.",
    category: "lead-gen",
    workflow: {
      name: "Webhook Lead Capture → HubSpot + Slack",
      nodes: [
        {
          parameters: {
            httpMethod: "POST",
            path: "lead-capture",
            responseMode: "responseNode",
            options: {},
          },
          id: "node-webhook",
          name: "Webhook",
          type: "n8n-nodes-base.webhook",
          typeVersion: 2,
          position: [250, 300],
          webhookId: "lead-capture-webhook",
        },
        {
          parameters: {
            resource: "contact",
            operation: "create",
            additionalFields: {
              email: "={{$json[\"body\"][\"email\"]}}",
              firstName: "={{$json[\"body\"][\"firstName\"]}}",
              lastName: "={{$json[\"body\"][\"lastName\"]}}",
              phone: "={{$json[\"body\"][\"phone\"]}}",
              company: "={{$json[\"body\"][\"company\"]}}",
            },
          },
          id: "node-hubspot",
          name: "Create HubSpot Contact",
          type: "n8n-nodes-base.hubspot",
          typeVersion: 2,
          position: [500, 200],
        },
        {
          parameters: {
            channel: "#sales-leads",
            text: "=🎯 *New Lead!*\nName: {{$json[\"body\"][\"firstName\"]}} {{$json[\"body\"][\"lastName\"]}}\nEmail: {{$json[\"body\"][\"email\"]}}\nCompany: {{$json[\"body\"][\"company\"]}}\nPhone: {{$json[\"body\"][\"phone\"]}}",
            otherOptions: {},
          },
          id: "node-slack",
          name: "Notify Sales via Slack",
          type: "n8n-nodes-base.slack",
          typeVersion: 2,
          position: [500, 400],
        },
        {
          parameters: {
            respondWith: "json",
            responseBody: "={\"success\": true, \"message\": \"Lead captured\"}",
          },
          id: "node-response",
          name: "Send Success Response",
          type: "n8n-nodes-base.respondToWebhook",
          typeVersion: 1,
          position: [750, 300],
        },
      ],
      connections: {
        Webhook: {
          main: [
            [
              { node: "Create HubSpot Contact", type: "main", index: 0 },
              { node: "Notify Sales via Slack", type: "main", index: 0 },
            ],
          ],
        },
        "Create HubSpot Contact": {
          main: [[{ node: "Send Success Response", type: "main", index: 0 }]],
        },
      },
      active: false,
      settings: { executionOrder: "v1" },
      id: "tpl-lead-gen",
    },
  },

  "crm-sync": {
    name: "HubSpot → Airtable Contact Sync",
    description:
      "Syncs new and updated HubSpot contacts to an Airtable base every hour, keeping your CRM and tracking database in sync.",
    category: "crm-sync",
    workflow: {
      name: "HubSpot → Airtable Contact Sync",
      nodes: [
        {
          parameters: {
            rule: { interval: [{ field: "hours", minutesInterval: 1 }] },
          },
          id: "node-schedule",
          name: "Schedule (Every Hour)",
          type: "n8n-nodes-base.scheduleTrigger",
          typeVersion: 1,
          position: [250, 300],
        },
        {
          parameters: {
            resource: "contact",
            operation: "getAll",
            returnAll: false,
            limit: 100,
            additionalFields: {
              filters: {
                filters: [
                  {
                    propertyName: "lastmodifieddate",
                    operator: "GT",
                    value: "={{new Date(Date.now() - 3600000).toISOString()}}",
                  },
                ],
              },
            },
          },
          id: "node-hubspot-get",
          name: "Get Updated HubSpot Contacts",
          type: "n8n-nodes-base.hubspot",
          typeVersion: 2,
          position: [500, 300],
        },
        {
          parameters: {
            conditions: {
              number: [
                {
                  value1: "={{$items().length}}",
                  operation: "larger",
                  value2: 0,
                },
              ],
            },
          },
          id: "node-if-contacts",
          name: "Has Contacts?",
          type: "n8n-nodes-base.if",
          typeVersion: 1,
          position: [750, 300],
        },
        {
          parameters: {
            operation: "create",
            baseId: "YOUR_AIRTABLE_BASE_ID",
            tableId: "Contacts",
            columns: {
              mappingMode: "defineBelow",
              value: {
                Email: "={{$json[\"email\"]}}",
                "First Name": "={{$json[\"firstname\"]}}",
                "Last Name": "={{$json[\"lastname\"]}}",
                Company: "={{$json[\"company\"]}}",
                Phone: "={{$json[\"phone\"]}}",
                "HubSpot ID": "={{$json[\"id\"]}}",
                "Last Synced": "={{new Date().toISOString()}}",
              },
            },
          },
          id: "node-airtable",
          name: "Upsert in Airtable",
          type: "n8n-nodes-base.airtable",
          typeVersion: 2,
          position: [1000, 200],
        },
      ],
      connections: {
        "Schedule (Every Hour)": {
          main: [
            [
              {
                node: "Get Updated HubSpot Contacts",
                type: "main",
                index: 0,
              },
            ],
          ],
        },
        "Get Updated HubSpot Contacts": {
          main: [[{ node: "Has Contacts?", type: "main", index: 0 }]],
        },
        "Has Contacts?": {
          main: [
            [{ node: "Upsert in Airtable", type: "main", index: 0 }],
            [],
          ],
        },
      },
      active: false,
      settings: { executionOrder: "v1" },
      id: "tpl-crm-sync",
    },
  },

  ecommerce: {
    name: "New Order → Slack + Email Confirmation",
    description:
      "Triggered by a new order webhook (Shopify/WooCommerce), sends a Slack alert to the fulfillment team and an email receipt to the customer.",
    category: "ecommerce",
    workflow: {
      name: "New Order → Slack + Email Confirmation",
      nodes: [
        {
          parameters: {
            httpMethod: "POST",
            path: "new-order",
            responseMode: "onReceived",
            options: {},
          },
          id: "node-order-webhook",
          name: "New Order Webhook",
          type: "n8n-nodes-base.webhook",
          typeVersion: 2,
          position: [250, 300],
          webhookId: "new-order-webhook",
        },
        {
          parameters: {
            values: {
              string: [
                {
                  name: "customerEmail",
                  value: "={{$json[\"body\"][\"customer\"][\"email\"]}}",
                },
                {
                  name: "customerName",
                  value:
                    "={{$json[\"body\"][\"customer\"][\"first_name\"]}} {{$json[\"body\"][\"customer\"][\"last_name\"]}}",
                },
                {
                  name: "orderNumber",
                  value: "={{$json[\"body\"][\"order_number\"]}}",
                },
                {
                  name: "orderTotal",
                  value: "={{$json[\"body\"][\"total_price\"]}}",
                },
                {
                  name: "currency",
                  value: "={{$json[\"body\"][\"currency\"]}}",
                },
              ],
            },
            options: {},
          },
          id: "node-extract",
          name: "Extract Order Data",
          type: "n8n-nodes-base.set",
          typeVersion: 3,
          position: [500, 300],
        },
        {
          parameters: {
            channel: "#fulfillment",
            text: "=📦 *New Order #{{$json[\"orderNumber\"]}}*\nCustomer: {{$json[\"customerName\"]}}\nTotal: {{$json[\"orderTotal\"]}} {{$json[\"currency\"]}}",
            otherOptions: {},
          },
          id: "node-slack-order",
          name: "Notify Fulfillment Team",
          type: "n8n-nodes-base.slack",
          typeVersion: 2,
          position: [750, 200],
        },
        {
          parameters: {
            fromEmail: "orders@yourstore.com",
            toEmail: "={{$json[\"customerEmail\"]}}",
            subject: "=Order Confirmation #{{$json[\"orderNumber\"]}}",
            emailFormat: "html",
            html: "=<h2>Thank you for your order!</h2><p>Hi {{$json[\"customerName\"]}},</p><p>Your order <strong>#{{$json[\"orderNumber\"]}}</strong> has been received and is being processed.</p><p><strong>Total: {{$json[\"orderTotal\"]}} {{$json[\"currency\"]}}</strong></p><p>You will receive a shipping confirmation once your order is dispatched.</p>",
            options: {},
          },
          id: "node-email-confirm",
          name: "Send Order Confirmation",
          type: "n8n-nodes-base.emailSend",
          typeVersion: 2,
          position: [750, 400],
        },
      ],
      connections: {
        "New Order Webhook": {
          main: [[{ node: "Extract Order Data", type: "main", index: 0 }]],
        },
        "Extract Order Data": {
          main: [
            [
              { node: "Notify Fulfillment Team", type: "main", index: 0 },
              { node: "Send Order Confirmation", type: "main", index: 0 },
            ],
          ],
        },
      },
      active: false,
      settings: { executionOrder: "v1" },
      id: "tpl-ecommerce",
    },
  },

  "social-media": {
    name: "RSS Feed → LinkedIn + Twitter Auto-Post",
    description:
      "Monitors an RSS feed for new articles and automatically posts updates to LinkedIn and Twitter/X, keeping your social media active on autopilot.",
    category: "social-media",
    workflow: {
      name: "RSS Feed → LinkedIn + Twitter Auto-Post",
      nodes: [
        {
          parameters: {
            pollTimes: { item: [{ mode: "everyHour" }] },
            feedUrl: "https://your-blog.com/rss.xml",
            options: {},
          },
          id: "node-rss",
          name: "RSS Feed Trigger",
          type: "n8n-nodes-base.rssFeedReadTrigger",
          typeVersion: 1,
          position: [250, 300],
        },
        {
          parameters: {
            jsCode:
              "const title = $input.first().json.title || '';\nconst link = $input.first().json.link || '';\nconst summary = ($input.first().json.contentSnippet || '').substring(0, 200);\n\nreturn [{\n  json: {\n    title,\n    link,\n    summary,\n    linkedinPost: `📰 ${title}\\n\\n${summary}...\\n\\nRead more: ${link}`,\n    twitterPost: `${title.substring(0, 100)} ${link} #automation #n8n`\n  }\n}];",
          },
          id: "node-format",
          name: "Format Social Posts",
          type: "n8n-nodes-base.code",
          typeVersion: 2,
          position: [500, 300],
        },
        {
          parameters: {
            text: "={{$json[\"linkedinPost\"]}}",
            additionalFields: {},
          },
          id: "node-linkedin",
          name: "Post to LinkedIn",
          type: "n8n-nodes-base.linkedIn",
          typeVersion: 1,
          position: [750, 200],
        },
        {
          parameters: {
            text: "={{$json[\"twitterPost\"]}}",
            additionalFields: {},
          },
          id: "node-twitter",
          name: "Post to Twitter/X",
          type: "n8n-nodes-base.twitter",
          typeVersion: 2,
          position: [750, 400],
        },
      ],
      connections: {
        "RSS Feed Trigger": {
          main: [[{ node: "Format Social Posts", type: "main", index: 0 }]],
        },
        "Format Social Posts": {
          main: [
            [
              { node: "Post to LinkedIn", type: "main", index: 0 },
              { node: "Post to Twitter/X", type: "main", index: 0 },
            ],
          ],
        },
      },
      active: false,
      settings: { executionOrder: "v1" },
      id: "tpl-social-media",
    },
  },
};

export const VALID_CATEGORIES = Object.keys(TEMPLATES);
