const express = require('express');
const axios = require('axios');
const router = express.Router();

const PI_API_BASE_URL = 'https://api.minepi.com';

// POST /api/approve
router.post('/approve', async (req, res) => {
  const { paymentId } = req.body;
  const apiKey = process.env.PI_API_KEY;

  if (!paymentId) {
    return res.status(400).json({ error: 'paymentId inahitajika.' });
  }

  if (!apiKey) {
    return res.status(500).json({ error: 'PI_API_KEY haijawekwa kwenye seva.' });
  }

  try {
    const response = await axios.post(
      `${PI_API_BASE_URL}/v2/payments/${paymentId}/approve`,
      {},
      {
        headers: {
          Authorization: `Key ${apiKey}`,
          'Content-Type': 'application/json',
        },
      }
    );

    return res.status(200).json({
      message: 'Malipo yameidhinishwa kwa mafanikio.',
      payment: response.data,
    });
  } catch (error) {
    console.error('Hitilafu wakati wa kuidhinisha malipo:', error.response?.data || error.message);
    return res.status(error.response?.status || 500).json({
      error: 'Imeshindwa kuidhinisha malipo na Pi API.',
      details: error.response?.data || error.message,
    });
  }
});

module.exports = router;
