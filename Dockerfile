FROM node:24-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY web ./web
ENV NODE_ENV=production
EXPOSE 8099
CMD ["node", "src/server.mjs"]
