# SOIP Optional Google Cloud Run Overflow Backend

Deploy this lightweight container **only when** operational spreadsheets exceed Google Apps Script infrastructure ceilings (> 25,000 rows per upload, > 15 MB file size, or > 6 minutes execution time).

## Deploy Commands (Google Cloud CLI)
```bash
gcloud run deploy soip-cloud-run-analytics \
  --source . \
  --region me-central2 \
  --no-allow-unauthenticated \
  --memory 1Gi \
  --timeout 300
```

## Integration With Google Apps Script
1. Copy the deployed HTTPS service URL (`https://soip-cloud-run-analytics-xxxx.run.app`).
2. In SOIP **System Administration → Config & Thresholds** (or `ScriptProperties`), set `SOIP_CLOUD_RUN_URL`.
3. Grant the Apps Script service account `roles/run.invoker` IAM permission so endpoints remain strictly private.
