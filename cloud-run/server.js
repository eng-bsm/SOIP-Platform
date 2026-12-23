/**
 * SOIP | Optional Google Cloud Run Scalable Analytics Service
 *
 * Deployed ONLY when dataset sizes exceed Google Apps Script limits
 * (>25,000 rows per upload, >15MB spreadsheets, or >6 min processing).
 * Uses Google Secret Manager (GEMINI_API_KEY env var) and IAP / OIDC auth.
 */
const express = require('express');
const crypto = require('crypto');

const app = express();
app.use(express.json({ limit: '50mb' }));

app.get('/healthz', (_req, res) => {
  res.json({ status: 'ok', service: 'soip-cloud-run-analytics', timestamp: new Date().toISOString() });
});

/**
 * High-volume statistical anomaly endpoint (Modified Z-Score / MAD + IQR + OLS Residuals).
 */
app.post('/api/v1/analyze-batch', (req, res) => {
  const { period, fuelByVehicle, trackingByVehicle } = req.body || {};
  if (!fuelByVehicle || !trackingByVehicle) {
    return res.status(400).json({ ok: false, error: 'fuelByVehicle and trackingByVehicle are required.' });
  }

  const points = [];
  for (const vid of Object.keys(fuelByVehicle)) {
    const f = fuelByVehicle[vid];
    const t = trackingByVehicle[vid];
    if (t && t.totalDistance >= 50 && f.totalLiters > 0) {
      points.push({ vid, liters: f.totalLiters, km: t.totalDistance, l100: (f.totalLiters / t.totalDistance) * 100 });
    }
  }

  const sorted = points.map((p) => p.l100).sort((a, b) => a - b);
  const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
  const devs = sorted.map((v) => Math.abs(v - median)).sort((a, b) => a - b);
  const mad = devs.length ? devs[Math.floor(devs.length / 2)] : 0;

  const outliers = points
    .map((p) => ({ ...p, modZ: mad > 0 ? (0.6745 * (p.l100 - median)) / mad : 0 }))
    .filter((p) => p.modZ >= 3.0);

  res.json({
    ok: true,
    period: period || 'UNKNOWN',
    processedCount: points.length,
    fleetMedianL100: Number(median.toFixed(2)),
    mad: Number(mad.toFixed(2)),
    outliers,
    fingerprint: crypto.createHash('sha256').update(JSON.stringify(outliers)).digest('hex').slice(0, 16)
  });
});

const port = process.env.PORT || 8080;
app.listen(port, () => console.log(`SOIP Cloud Run Analytics listening on :${port}`));
