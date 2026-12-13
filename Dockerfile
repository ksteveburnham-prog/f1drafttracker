# The Slack draft bot, for an always-on host. The website is on Vercel and
# doesn't use this file. Settings the host needs: docs/hosting.md
FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
COPY scripts ./scripts
COPY slack ./slack
USER node
CMD ["npx", "vite-node", "slack/main.ts"]
