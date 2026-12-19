FROM node:24-bookworm

LABEL org.opencontainers.image.source="https://github.com/mani-hosseini/etude-panel"
WORKDIR /app

COPY package*.json ./
RUN npm ci --no-audit --no-fund

COPY . .

RUN npx prisma generate
RUN npm run build

EXPOSE 4000

CMD ["sh", "-c", "npx prisma migrate deploy && exec npm run start:prod"]
