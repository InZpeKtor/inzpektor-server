const express = require('express');
const routes = require('./routes/api');
const app = express();

app.use(express.json());
app.use('/api', routes);

app.get('/', (req, res) => {
  res.json({ message: 'Server running' });
});

module.exports = app;