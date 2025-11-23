const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const routes = require('./routes/api');
const kycRoutes = require('./routes/kyc.routes');
const verificationsRoutes = require('./routes/verifications.routes');

const app = express();

app.use(cors());
app.use(express.json());
app.use(helmet());

app.use('/api', routes);
app.use('/api/kyc', kycRoutes);
app.use('/api/verifications', verificationsRoutes);

app.get('/', (req, res) => {
  res.json({ message: 'InZpektor Server running' });
});

module.exports = app;