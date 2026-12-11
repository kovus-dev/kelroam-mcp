# Runs the open launcher (packages/npm/kelroam-mcp) as a stdio MCP server, for MCP directories that build and
# introspect servers in a container. The Kelroam desktop app isn't in the image, so the server lists Kelroam's tools
# and answers each tool call with an error saying where to get the app. To use Kelroam's tools, install the app and
# run the launcher on the same computer instead: https://kelroam.com/agents/
FROM node:24-alpine

WORKDIR /app
COPY packages/npm/kelroam-mcp/package.json packages/npm/kelroam-mcp/README.md packages/npm/kelroam-mcp/LICENSE ./
COPY packages/npm/kelroam-mcp/bin ./bin
COPY packages/npm/kelroam-mcp/lib ./lib
COPY packages/npm/kelroam-mcp/data ./data

USER node
ENTRYPOINT ["node", "/app/bin/kelroam-mcp.js"]
