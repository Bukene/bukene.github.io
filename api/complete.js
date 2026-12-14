const express = require('express');
const axios = require('axios');
const router = express.Router();

const PI_API_BASE_URL = 'https://api.minepi.com';

// POST /api/complete
router.post('/complete', async (req, res) => {
  const { paymentId, txid } = req.body;
  const apiKey = process.env.PI_API_KEY;

  if (!paymentId) {
    return res.status(400).json({ error: 'paymentId inahitajika.' });
  }

  if (!txid) {
    return res.status(400).json({ error: 'txid inahitajika.' });
  }

  if (!apiKey) {
    return res.status(500).json({ error: 'PI_API_KEY haijawekwa kwenye seva.' });
  }

  try {
    const response = await axios.post(
      `${PI_API_BASE_URL}/v2/payments/${paymentId}/complete`,
      { txid },
      {
        headers: {
          Authorization: `Key ${apiKey}`,
          'Content-Type': 'application/json',
        },
      }
    );

    return res.status(200).json({
      message: 'Malipo yamekamilishwa kwa mafanikio.',
      payment: response.data,
    });
  } catch (error) {
    console.error('Hitilafu wakati wa kukamilisha malipo:', error.response?.data || error.message);
    return res.status(error.response?.status || 500).json({
      error: 'Imeshindwa kukamilisha malipo na Pi API.',
      details: error.response?.data || error.message,
    });
  }
});

module.exports = router;
