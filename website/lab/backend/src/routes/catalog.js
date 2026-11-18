const express = require('express');
const router = express.Router();
const labStore = require('../labStore');

router.get('/', (req, res) => {
  try {
    const catalog = labStore.getCatalog();
    res.json({
      success: true,
      data: catalog
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
