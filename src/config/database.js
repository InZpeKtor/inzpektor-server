module.exports = {
  database: {
    url: process.env.DATABASE_URL || 'mongodb://localhost:27017/inzpektor'
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'secret'
  }
};