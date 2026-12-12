FROM node:22-bookworm-slim
WORKDIR /service
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY app.mjs index.mjs ./
USER node
EXPOSE 4100
CMD ["node", "index.mjs"]
