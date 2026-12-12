FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY client/package.json client/package.json
COPY server/package.json server/package.json
COPY mcp/package.json mcp/package.json
RUN npm ci --omit=dev && mkdir -p /data && chown node:node /data
COPY server/ ./server/
COPY mcp/ ./mcp/
USER node
EXPOSE 1337
CMD ["node", "server/app.js"]
