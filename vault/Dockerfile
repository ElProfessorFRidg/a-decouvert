FROM node:22-alpine
WORKDIR /app
COPY package.json *.mjs ./
RUN mkdir /data && chown node /data && chmod 700 /data
USER node
ENV DATA_DIR=/data PORT=3000 NODE_OPTIONS=--disable-warning=ExperimentalWarning
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "index.mjs"]
