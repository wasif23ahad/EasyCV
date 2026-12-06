# easycv-mcp

Stdio bridge that forwards MCP JSON-RPC messages over stdin/stdout to an EasyCV Streamable HTTP endpoint (`POST /mcp`).

## Environment Variables

- `EASYCV_API_KEY` (required): Bearer token generated in EasyCV under **MCP & Tokens** (`ecv_...`). Never logged or placed in URLs.
- `EASYCV_URL` (optional, default `http://127.0.0.1:3000`): Base URL of your EasyCV instance (or full `/mcp` endpoint URL).

## Claude Desktop Example

```json
{
  "mcpServers": {
    "easycv": {
      "command": "npx",
      "args": ["-y", "easycv-mcp"],
      "env": {
        "EASYCV_URL": "http://127.0.0.1:3000",
        "EASYCV_API_KEY": "<YOUR_EASYCV_TOKEN>"
      }
    }
  }
}
```
