# Use Node.js base image
FROM node:18

# Set working directory
WORKDIR /app

# Copy application files
COPY package*.json ./
RUN npm install
COPY . .

# Set environment variables
ENV NODE_ENV=production

# Expose port
EXPOSE 3100

# Start the service
CMD ["node", "server.js"]
