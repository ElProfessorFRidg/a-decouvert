FROM node:22-alpine
RUN apk add --no-cache git
WORKDIR /app
COPY package.json *.mjs ./
USER node
ENV HOME=/tmp PORT=3000
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "index.mjs"]
