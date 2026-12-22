# VULN-10: outdated, end-of-life base image (many known CVEs)
FROM node:14-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
# VULN-11: runs as root
EXPOSE 3000
CMD ["node", "server.js"]
