FROM node:24-bookworm-slim

LABEL org.opencontainers.image.source="https://github.com/mani-hosseini/etude-panel"
WORKDIR /app

COPY package*.json ./
COPY scripts ./scripts

RUN npm ci --no-audit --no-fund

COPY . .

ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]
