/**
 * SOIP | Smart Operations Intelligence Platform
 * Module 06: Vehicle Identity Mapping & Resolution Registry
 *
 * Strictly distinguishes identifier types (Equipment, Fleet, Plate, Vehicle ID,
 * GPS Device ID, Fuel Card ID), maintains confidence & effective dates,
 * and flags D001 Identity Conflicts when one identifier points to conflicting vehicles.
 */

/**
 * Normalizes an identifier value while preserving Arabic/Latin letters and digits.
 */
function soipNormalizeIdentifier_(rawValue, idType) {
  if (rawValue === null || rawValue === undefined) return '';
  let s = String(rawValue).trim().toUpperCase();
  if (!s || s === '#N/A' || s === 'N/A' || s === 'NULL' || s === 'NONE' || s === '-') return '';
  // Convert Arabic-Indic digits to standard digits
  s = s.replace(/[\u0660-\u0669]/g, function(d) { return String(d.charCodeAt(0) - 0x0660); });
  // Normalize spaces/dashes
  s = s.replace(/[\s\-_]+/g, '');
  // Strip leading zeros on SAP Equipment Numbers (e.g., 000000000640027478 -> 640027478)
  if (idType === 'EQUIPMENT_NO' && /^\d+$/.test(s)) {
    s = s.replace(/^0+/, '') || '0';
  }
  return s;
}

/**
 * Loads current IdentityRegistry and VehicleMaster into fast in-memory lookup maps.
 */
function soipBuildIdentityIndex_() {
  const registry = soipReadTable_(SOIP_CONFIG.SHEETS.IDENTITY_REGISTRY);
  const vehicles = soipReadTable_(SOIP_CONFIG.SHEETS.VEHICLE_MASTER);

  const byKey = {};         // "TYPE::NORM_VAL" -> [{ unified_vehicle_id, status, confidence, mapping_id }]
  const vehicleById = {};   // unified_vehicle_id -> vehicle row

  vehicles.forEach(function(v) {
    vehicleById[v.unified_vehicle_id] = v;
  });

  registry.forEach(function(m) {
    if (m.status === 'REVOKED') return;
    const k = m.identifier_type + '::' + m.identifier_value;
    if (!byKey[k]) byKey[k] = [];
    byKey[k].push(m);
  });

  return {
    byKey: byKey,
    vehicleById: vehicleById,
    newMappings: [],
    newVehicles: [],
    updatedVehicles: {},
    conflicts: []
  };
}

/**
 * Resolves a set of observed identifiers from a record to a Unified Vehicle ID.
 * Detects D001 Identity Conflicts when identifiers point to two different vehicles.
 */
function soipResolveVehicleIdentity_(index, identifiers, sourceSystem, sourceId, vehicleMeta) {
  // identifiers: { EQUIPMENT_NO, FLEET_NO, PLATE_NO, GPS_DEVICE_ID, FUEL_CARD_ID }
  const observed = [];
  Object.keys(identifiers || {}).forEach(function(idType) {
    const raw = identifiers[idType];
    const norm = soipNormalizeIdentifier_(raw, idType);
    if (norm) {
      observed.push({ type: idType, norm: norm, raw: String(raw).trim() });
    }
  });

  if (observed.length === 0) {
    return { unifiedVehicleId: 'UNMAPPED', confidence: 0, conflict: null };
  }

  // Check existing matches for each observed identifier
  const matchedVehicleIds = {};
  observed.forEach(function(obs) {
    const key = obs.type + '::' + obs.norm;
    const entries = index.byKey[key] || [];
    entries.forEach(function(e) {
      if (!matchedVehicleIds[e.unified_vehicle_id]) {
        matchedVehicleIds[e.unified_vehicle_id] = [];
      }
      matchedVehicleIds[e.unified_vehicle_id].push(obs);
    });
  });

  const candidateIds = Object.keys(matchedVehicleIds);
  let chosenId = null;
  let confidence = 0.95;
  let conflict = null;

  if (candidateIds.length === 1) {
    chosenId = candidateIds[0];
    confidence = 0.98;
  } else if (candidateIds.length > 1) {
    // D001 IDENTITY CONFLICT: Two different vehicles share identifiers in this record!
    chosenId = candidateIds[0];
    confidence = 0.45;
    conflict = {
      conflictingVehicleIds: candidateIds,
      observedIdentifiers: observed,
      sourceSystem: sourceSystem
    };
    index.conflicts.push(conflict);
  } else {
    // Create new canonical VehicleMaster entity
    const nextNum = Object.keys(index.vehicleById).length + 1;
    chosenId = 'VEH-' + String(nextNum).padStart(4, '0');
    confidence = sourceSystem === 'SAP_FLEET' ? 0.96 : 0.80;

    const newVeh = {
      unified_vehicle_id: chosenId,
      equipment_number: String(identifiers.EQUIPMENT_NO || '').trim(),
      fleet_number: String(identifiers.FLEET_NO || '').trim(),
      plate_number: String(identifiers.PLATE_NO || '').trim(),
      plate_number_ar: (vehicleMeta && vehicleMeta.plate_number_ar) || '',
      vehicle_type: (vehicleMeta && vehicleMeta.vehicle_type) || 'Unspecified',
      model: (vehicleMeta && vehicleMeta.model) || '',
      department: (vehicleMeta && vehicleMeta.department) || 'Unassigned',
      location_name: (vehicleMeta && vehicleMeta.location_name) || '',
      operational_status: (vehicleMeta && vehicleMeta.operational_status) || 'UNKNOWN',
      assignment_mode: (vehicleMeta && vehicleMeta.assignment_mode) || '',
      waie_enrolled: (vehicleMeta && vehicleMeta.waie_enrolled) || '',
      fuel_type: (vehicleMeta && vehicleMeta.fuel_type) || '',
      fuel_capacity: (vehicleMeta && vehicleMeta.fuel_capacity) || '',
      source_id: sourceId,
      updated_at: new Date().toISOString()
    };
    index.vehicleById[chosenId] = newVeh;
    index.newVehicles.push(newVeh);
  }

  // Enrich existing vehicle metadata if authoritative SAP Fleet report arrives later (or fill missing metadata)
  if (vehicleMeta && index.vehicleById[chosenId]) {
    const v = index.vehicleById[chosenId];
    let dirty = false;
    [
      'equipment_number', 'fleet_number', 'plate_number', 'plate_number_ar',
      'vehicle_type', 'model', 'department', 'location_name',
      'operational_status', 'assignment_mode', 'waie_enrolled', 'fuel_type', 'fuel_capacity'
    ].forEach(function(f) {
      if (vehicleMeta[f] && (sourceSystem === 'SAP_FLEET' || !v[f] || v[f] === 'UNKNOWN' || v[f] === 'Unspecified' || v[f] === 'Unassigned')) {
        if (v[f] !== vehicleMeta[f]) {
          v[f] = vehicleMeta[f];
          dirty = true;
        }
      }
    });
    if (dirty && !index.newVehicles.some(function(nv) { return nv.unified_vehicle_id === chosenId; })) {
      v.updated_at = new Date().toISOString();
      index.updatedVehicles[chosenId] = v;
    }
  }

  // Register any newly observed identifier mappings
  const nowIso = new Date().toISOString();
  observed.forEach(function(obs) {
    const key = obs.type + '::' + obs.norm;
    const entries = index.byKey[key] || [];
    const alreadyMapped = entries.some(function(e) { return e.unified_vehicle_id === chosenId; });
    if (!alreadyMapped) {
      const mapping = {
        mapping_id: soipGenId_('MAP'),
        unified_vehicle_id: chosenId,
        identifier_type: obs.type,
        identifier_value: obs.norm,
        raw_value: obs.raw,
        source_system: sourceSystem,
        confidence: conflict ? 0.45 : confidence,
        effective_from: nowIso,
        effective_to: '',
        status: conflict ? 'CONFLICT' : (sourceSystem === 'SAP_FLEET' ? 'VERIFIED' : 'PROPOSED')
      };
      if (!index.byKey[key]) index.byKey[key] = [];
      index.byKey[key].push(mapping);
      index.newMappings.push(mapping);
    }
  });

  return {
    unifiedVehicleId: chosenId,
    confidence: confidence,
    conflict: conflict
  };
}

/**
 * Flushes newly discovered vehicles, batch updates, and identity mappings to Google Sheets.
 * Uses single-pass batch replacement for updates so 1,800+ vehicle cross-enrichment stays fast.
 */
function soipCommitIdentityIndex_(index) {
  const updatedIds = Object.keys(index.updatedVehicles);
  if (updatedIds.length > 0) {
    const allCurrent = soipReadTable_(SOIP_CONFIG.SHEETS.VEHICLE_MASTER);
    const merged = allCurrent.map(function(row) {
      return index.updatedVehicles[row.unified_vehicle_id] || row;
    }).concat(index.newVehicles);
    soipReplaceMatchingRows_(SOIP_CONFIG.SHEETS.VEHICLE_MASTER, function() { return true; }, merged);
  } else if (index.newVehicles.length > 0) {
    soipAppendRows_(SOIP_CONFIG.SHEETS.VEHICLE_MASTER, index.newVehicles);
  }
  if (index.newMappings.length > 0) {
    soipAppendRows_(SOIP_CONFIG.SHEETS.IDENTITY_REGISTRY, index.newMappings);
  }
}

/**
 * Resolves a D001 identity conflict manually by an authorized analyst.
 */
function soipResolveIdentityConflict_(user, payload) {
  if (!payload || !payload.mapping_id || !payload.status) {
    throw soipSecurityError_('ERR_VALIDATION', 'mapping_id and status (VERIFIED or REVOKED) are required.');
  }
  const patch = {
    status: payload.status,
    confidence: payload.status === 'VERIFIED' ? 1.0 : 0.0
  };
  if (payload.unified_vehicle_id) {
    patch.unified_vehicle_id = payload.unified_vehicle_id;
  }
  if (payload.status === 'REVOKED') {
    patch.effective_to = new Date().toISOString();
  }
  const ok = soipUpdateRowByKey_(SOIP_CONFIG.SHEETS.IDENTITY_REGISTRY, 'mapping_id', payload.mapping_id, patch);
  if (!ok) {
    throw soipSecurityError_('ERR_VALIDATION', 'Identity mapping not found: ' + payload.mapping_id);
  }
  soipWriteAuditLog_(user, 'IDENTITY_CONFLICT_RESOLVED', 'IdentityRegistry', payload.mapping_id, 'SUCCESS', patch);
  return { resolved: true, mapping_id: payload.mapping_id, patch: patch };
}
