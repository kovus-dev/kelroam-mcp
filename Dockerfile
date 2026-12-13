# Runs the open launcher (packages/npm/kelroam-mcp) as a stdio MCP server, for MCP directories that build and
# introspect servers in a container. The Kelroam desktop app isn't in the image, so the server lists Kelroam's tools
# and answers each tool call with an error saying where to get the app. To use Kelroam's tools, install the app and
# run the launcher on the same computer instead: https://kelroam.com/agents/
# Pinned by digest so a changed tag can't alter the image. To update: docker buildx imagetools inspect node:24-alpine
FROM node:24-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4

WORKDIR /app
COPY packages/npm/kelroam-mcp/package.json packages/npm/kelroam-mcp/README.md packages/npm/kelroam-mcp/LICENSE ./
COPY packages/npm/kelroam-mcp/bin ./bin
COPY packages/npm/kelroam-mcp/lib ./lib
COPY packages/npm/kelroam-mcp/data ./data

USER node
ENTRYPOINT ["node", "/app/bin/kelroam-mcp.js"]
