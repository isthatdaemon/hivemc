FROM node:20-alpine

WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY src ./src

ENV NODE_ENV=production
ENV PORT=8787
ENV WORK_DIR=/tmp/hive-modpack-worker

EXPOSE 8787
CMD ["node", "src/index.mjs"]
