# Download public X (Twitter) videos (MP4/MP3), inspect metadata & transcribe from any server
FROM node:22-alpine

WORKDIR /app
COPY package.json index.js index.d.ts LICENSE README.md ./
COPY bin ./bin
RUN chmod +x /app/bin/cli.js \
    && ln -s /app/bin/cli.js /usr/local/bin/twitter-suprsonic \
    && mkdir -p /videos && chown node:node /videos

USER node
WORKDIR /videos
ENTRYPOINT ["twitter-suprsonic"]
CMD ["--help"]
