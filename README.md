# Inzpektor Server

Backend server built with Node.js and Express.

## Installation

```bash
npm install
```

## Scripts

```bash
npm start        # Production
npm run start:dev # Development with nodemon
npm run dev      # Development (alternative)
```

## Environment Variables

Create a `.env` file:

```
PORT=3000
NODE_ENV=development
DATABASE_URL=mongodb://localhost:27017/inzpektor
JWT_SECRET=your-secret-key
```

## API Endpoints

- `GET /` - Server status
- `GET /api/health` - Health check

## Project Structure

```
src/
├── config/         # Configuration files
├── middleware/     # Custom middleware
├── routes/         # API routes
├── services/       # Business logic
├── app.js         # Express app setup
├── server.js      # Server entry point
└── config.js      # Main configuration
```