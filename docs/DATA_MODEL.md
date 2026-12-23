# SOIP Unified Operational Data Model (`نموذج البيانات التشغيلي الموحد`)

## 1. Entity-Relationship Overview
```mermaid
erDiagram
    SourceRegistry ||--o{ FuelTransactions : "ingests"
    SourceRegistry ||--o{ TrackingRecords : "ingests"
    SourceRegistry ||--o{ MaintenanceRecords : "ingests"
    SourceRegistry ||--o{ VehicleMaster : "updates"
    VehicleMaster ||--o{ IdentityRegistry : "maps"
    VehicleMaster ||--o{ FuelTransactions : "consumes"
    VehicleMaster ||--o{ TrackingRecords : "moves"
    VehicleMaster ||--o{ MaintenanceRecords : "services"
    VehicleMaster ||--o{ AnalyticalFindings : "flagged_in"
    AnalyticalFindings ||--o| InvestigationCases : "escalates_to"
    InvestigationCases ||--o{ InvestigationNotes : "documents"
    SourceAdapters ||--o{ SourceRegistry : "defines_schema"
```

## 2. Core Analytical Tables (Google Sheets Tabs / Cloud DB Tables)

### 2.1 `VehicleMaster`
| Field | Type | Description |
| :--- | :--- | :--- |
| `unified_vehicle_id` | String (PK) | Canonical SOIP vehicle identifier (e.g., `VEH-0001`) |
| `equipment_number` | String | SAP Equipment Number |
| `fleet_number` | String | Internal Fleet Number |
| `plate_number` | String | Normalized License Plate |
| `vehicle_type` | String | Category (`Sedan`, `SUV`, `Pickup`, `Heavy Truck`, `Bus`, `Utility`) |
| `model` | String | Make / Model / Year |
| `department` | String | Operating department / cost center |
| `operational_status` | Enum | `ACTIVE`, `INACTIVE`, `MAINTENANCE`, `DECOMMISSIONED`, `UNKNOWN` |
| `source_id` | String (FK) | Latest authoritative `SourceRegistry.source_id` |
| `updated_at` | ISO-8601 | Last update timestamp |

### 2.2 `IdentityRegistry`
Prevents assuming identifiers are interchangeable across SAP, WAIE, and GPS.
| Field | Type | Description |
| :--- | :--- | :--- |
| `mapping_id` | String (PK) | Unique mapping identifier |
| `unified_vehicle_id` | String (FK) | Canonical Vehicle ID |
| `identifier_type` | Enum | `EQUIPMENT_NO`, `FLEET_NO`, `PLATE_NO`, `VEHICLE_ID`, `GPS_DEVICE_ID`, `FUEL_CARD_ID` |
| `identifier_value` | String | Normalized key value |
| `raw_value` | String | Original unnormalized value |
| `source_system` | String | Source where observed |
| `confidence` | Float (0..1) | Matching confidence score |
| `effective_from` | ISO-8601 | Effective start date |
| `effective_to` | ISO-8601 | Optional end date (for reassigned cards/devices) |
| `status` | Enum | `VERIFIED`, `PROPOSED`, `CONFLICT`, `REVOKED` |

### 2.3 `FuelTransactions`
| Field | Type | Description |
| :--- | :--- | :--- |
| `transaction_id` | String (PK) | Canonical deduped transaction ID |
| `dedupe_key` | String (Unique) | Deterministic hash (`vehicle_key|date|liters|cost|station`) |
| `unified_vehicle_id` | String (FK) | Resolved canonical vehicle ID |
| `raw_vehicle_ref` | String | Original identifier from WAIE report |
| `transaction_date` | ISO Date | Transaction timestamp |
| `reporting_period` | String | `YYYY-MM` |
| `fuel_quantity` | Number | Liters dispensed |
| `fuel_cost` | Number | Cost in SAR (or source currency) |
| `fuel_station` | String | Station name/code |
| `odometer_reading` | Number / Null | Odometer reading if present |
| `fuel_card_id` | String | Fuel card identifier if present |
| `source_id` | String (FK) | Lineage reference |
| `raw_json` | JSON String | Original source row preserved verbatim |

### 2.4 `TrackingRecords`
| Field | Type | Description |
| :--- | :--- | :--- |
| `record_id` | String (PK) | Unique tracking record ID |
| `dedupe_key` | String (Unique) | Deterministic hash (`vehicle_key|timestamp|distance`) |
| `unified_vehicle_id` | String (FK) | Resolved canonical vehicle ID |
| `raw_vehicle_ref` | String | Original GPS plate / device ID |
| `timestamp` | ISO Date | Record date or summary timestamp |
| `reporting_period` | String | `YYYY-MM` |
| `distance_km` | Number | Distance travelled in km |
| `movement_status` | Enum | `MOVING`, `IDLE`, `STOPPED`, `NO_SIGNAL` |
| `gps_availability` | Number (0..100) | Percentage GPS uptime/availability |
| `last_communication` | ISO Date | Last heartbeat from tracker |
| `location_zone` | String | Authorized zone/region (PII-minimized) |
| `source_id` | String (FK) | Lineage reference |
| `raw_json` | JSON String | Original source row preserved verbatim |

### 2.5 `MaintenanceRecords`
| Field | Type | Description |
| :--- | :--- | :--- |
| `work_order` | String (PK) | Maintenance work order ID |
| `dedupe_key` | String (Unique) | Deterministic hash |
| `unified_vehicle_id` | String (FK) | Resolved vehicle ID |
| `raw_vehicle_ref` | String | Original equipment/plate reference |
| `maintenance_date` | ISO Date | Work order date |
| `reporting_period` | String | `YYYY-MM` |
| `maintenance_type` | Enum | `CORRECTIVE`, `PREVENTIVE`, `EMERGENCY`, `INSPECTION` |
| `failure_category` | String | Normalized failure subsystem (`ENGINE`, `BRAKES`, `TRANSMISSION`, `ELECTRICAL`, `TIRES`, `FUEL_SYSTEM`, `OTHER`) |
| `failure_description` | String | Sanitized description |
| `maintenance_status` | Enum | `OPEN`, `IN_PROGRESS`, `COMPLETED`, `CLOSED` |
| `cost` | Number / Null | Maintenance cost |
| `source_id` | String (FK) | Lineage reference |
| `raw_json` | JSON String | Original source row preserved verbatim |

### 2.6 `AnalyticalFindings`
| Field | Type | Description |
| :--- | :--- | :--- |
| `finding_id` | String (PK) | e.g., `FND-202610-001` |
| `rule_code` | String | `F001`, `F002`, `T001`, `S001`, `M001`, `D001`, `STAT-ZSCORE`, `STAT-IQR`, `STAT-SHIFT`, `STAT-CORR`, `STAT-MAINT`, `CROSS-*` |
| `layer` | Enum | `LAYER_A_RULE`, `LAYER_B_STATISTICAL`, `LAYER_C_CROSS_SOURCE`, `LAYER_D_AI_SYNTHESIS` |
| `unified_vehicle_id` | String (FK) | Affected vehicle |
| `reporting_period` | String | `YYYY-MM` |
| `detection_type` | String | Category (`FUEL`, `TRACKING`, `STATUS`, `MAINTENANCE`, `IDENTITY`, `STATISTICAL`) |
| `detection_date` | ISO-8601 | Detection timestamp |
| `title_ar` / `title_en` | String | Bilingual neutral finding title |
| `evidence_json` | JSON | Exact record IDs, numerical metrics, peer baselines, thresholds |
| `severity` | Enum | `CRITICAL`, `HIGH`, `MEDIUM`, `LOW` |
| `data_confidence` | Number (0..100) | Confidence score reflecting source coverage & identity match quality |
| `possible_explanations_json` | JSON | Balanced list of technical, data, and operational explanations |
| `recommended_action_json` | JSON | Verification steps |
| `analysis_scope` | Enum | `COMPLETE`, `PARTIAL` |
| `verification_status` | Enum | `UNREVIEWED`, `CASE_OPENED`, `VERIFIED`, `DISMISSED` |

### 2.7 `SourceRegistry`
| Field | Type | Description |
| :--- | :--- | :--- |
| `source_id` | String (PK) | Unique upload ID |
| `source_system` | Enum | `SAP_FLEET`, `SAP_MAINTENANCE`, `WAIE_FUEL`, `GPS_TRACKING`, or registered custom adapter |
| `file_name` | String | Sanitized original file name |
| `drive_file_id` | String | Google Drive vault file ID |
| `upload_date` | ISO-8601 | Upload timestamp |
| `uploaded_by` | String | Authenticated user email |
| `reporting_period` | String | Detected `YYYY-MM` (or `MULTI` / `UNKNOWN`) |
| `processing_status` | Enum | `Uploaded`, `Validating`, `Awaiting Related Sources`, `Processing`, `Analyzing`, `Completed`, `Failed`, `Requires Review` |
| `analysis_mode` | Enum | `PENDING`, `PARTIAL`, `COMPLETE` |
| `schema_version` | String | Detected schema signature |
| `file_fingerprint` | String | SHA-256 hex digest for duplicate prevention |
| `row_count` | Number | Total data rows inspected |
| `ingested_count` | Number | Net new records stored |
| `duplicate_count` | Number | Overlapping duplicate rows skipped |
| `quality_score` | Number (0..100) | Data completeness & validity score |
| `schema_report_json` | JSON | Discovered columns, confidence, unmapped fields, warnings |
| `error_message` | String | Explicit diagnostic error if failed/requires review |

### 2.8 Governance & Workflow Tables
- `InvestigationCases`: `case_id`, `finding_id`, `detection_category`, `unified_vehicle_id`, `reporting_period`, `evidence_json`, `severity`, `assigned_owner`, `verification_status` (`Detected`, `Pending Verification`, `Under Investigation`, `Confirmed`, `Dismissed`, `Closed`), `corrective_action`, `created_at`, `updated_at`, `closure_date`.
- `InvestigationNotes`: `note_id`, `case_id`, `author`, `note_type` (`COMMENT`, `STATUS_CHANGE`, `ATTACHMENT`, `CORRECTIVE_ACTION`), `content`, `attachment_meta_json`, `created_at`.
- `SourceAdapters`: Configurable metadata definitions for SAP, WAIE, GPS, Maintenance, plus future sources (Traffic Violations, Accidents, Insurance, Inspections, Facilities).
- `UserRoles`: `email`, `display_name`, `role` (`ADMIN`, `LEAD_ANALYST`, `INVESTIGATOR`, `EXECUTIVE`, `VIEWER`), `department`, `active`, `updated_at`.
- `AuditLog`: Append-only `event_id`, `timestamp`, `actor_email`, `actor_role`, `action`, `target_entity`, `target_id`, `outcome`, `details_json`.
