FROM node:18-alpine

WORKDIR /app

# Copy dependencies
COPY package*.json ./
RUN npm install --only=production

# Copy source
COPY . .

CMD ["node", "index.js"]
