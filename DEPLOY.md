# Deployment Guide — n8n Workflow Generator MCP Server

## Status: Code complete — 1 Schritt fehlt (Email-Verifikation von Benjamin)

Der MCP Server ist vollständig gebaut, kompiliert und getestet (6/6 Tests).
Der MCPize Account wurde bereits erstellt — Benjamin muss nur noch die Bestätigungs-Email öffnen.

---

## JETZT SOFORT: Email bestätigen

**Email:** kontakt@noyra-x.de — MCPize Bestätigungs-Email öffnen und Link klicken.

---

## Schritt 1: CLI Login (nach Email-Bestätigung)

```bash
cd /opt/jarvis-agents/tom/projects/n8n-workflow-generator

npx mcpize@latest login --email
# Email: kontakt@noyra-x.de
# Password: MCPize2026#NoyraX
```

---

## Schritt 2: Anthropic API Key als Secret setzen

```bash
npx mcpize@latest secrets set ANTHROPIC_API_KEY=<Benjamins_Anthropic_API_Key>
```

Den Anthropic API Key eintragen — er wird für Claude AI Calls in generate_workflow + analyze_workflow benötigt.

---

## Schritt 3: Deploy

```bash
npx mcpize@latest deploy
```

Der Server wird gebaut und auf MCPize deployed. Die URL wird ausgegeben.

---

## Schritt 4: Preis setzen ($19/Monat)

Im MCPize Dashboard nach dem Deploy:
- Server öffnen → Monetization
- Pricing: Subscription $19/Monat
- Freemium-Limit: 5 Workflows/Monat kostenlos

---

## Was der Server kann

| Tool | Beschreibung |
|------|-------------|
| `generate_workflow` | Generiert vollständiges n8n Workflow JSON aus natürlichsprachiger Beschreibung via Claude AI |
| `get_workflow_template` | Gibt fertige n8n Templates zurück (email-automation, lead-gen, crm-sync, ecommerce, social-media) |
| `analyze_workflow` | Analysiert bestehende n8n Workflows und gibt Optimierungsvorschläge via Claude AI |

---

## Tech Details

- **Framework**: @modelcontextprotocol/sdk (Streamable HTTP Transport)
- **Runtime**: Node.js 20+, TypeScript
- **AI**: Claude claude-opus-4-6 (via ANTHROPIC_API_KEY Secret)
- **Tests**: 6/6 bestanden (vitest)
- **Build**: TypeScript kompiliert ohne Fehler
- **MCPize Doctor**: 9/9 Checks passed (außer auth, erwartet)
- **Project**: /opt/jarvis-agents/tom/projects/n8n-workflow-generator/
