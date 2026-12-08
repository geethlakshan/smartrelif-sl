const { Router } = require('express');
const { verifyToken, verifyAdmin } = require('../middleware/authMiddleware');
const { calendarDate, addDays } = require('../lib/schedule');
const { requireInput } = require('../lib/request');
const { loadReport } = require('../lib/report');
const { getReportInsights } = require('../lib/reportInsights');

const router = Router();

async function reportForRequest(req) {
  const from = calendarDate(req.query.from);
  const to = calendarDate(req.query.to);
  requireInput(to >= from, 'The report end date must be on or after its start date.');
  requireInput(to < addDays(from, 366), 'Choose a report range of 366 days or fewer.');
  return loadReport(from, to);
}

router.use(verifyToken, verifyAdmin);
router.get('/', async (req, res) => {
  res.json({ success: true, report: await reportForRequest(req) });
});
router.get('/insights', async (req, res) => {
  const report = await reportForRequest(req);
  res.json({ success: true, ...await getReportInsights(report) });
});

module.exports = router;
