/**
 * SOIP | Clearly Labeled SYNTHETIC Test Datasets (NO REAL COMPANY DATA)
 * Embedded for 1-click evaluation inside the Data Intelligence Center.
 * Identical copies are stored as standalone CSV files in /synthetic-data/.
 */
window.SOIP_SYNTHETIC_BUNDLES = {
  sap_fleet: {
    fileName: 'SAP_Fleet_Master_2026-10_SYNTHETIC.csv',
    csv: [
      'Equipment Number,Fleet Number,Plate Number,Vehicle Type,Model,Department,Operational Status',
      'EQ-1001,FLT-01,SYN-1001,Sedan,Toyota Camry 2024,Logistics,ACTIVE',
      'EQ-1002,FLT-02,SYN-1002,Sedan,Toyota Camry 2024,Logistics,ACTIVE',
      'EQ-1003,FLT-03,SYN-1003,Sedan,Hyundai Sonata 2023,Facilities,ACTIVE',
      'EQ-1004,FLT-04,SYN-1004,Sedan,Toyota Camry 2024,Facilities,ACTIVE',
      'EQ-1005,FLT-05,SYN-1005,SUV,Toyota Prado 2024,Field Ops,ACTIVE',
      'EQ-1006,FLT-06,SYN-1006,SUV,Toyota Prado 2024,Field Ops,ACTIVE',
      'EQ-1007,FLT-07,SYN-1007,SUV,Toyota Prado 2023,Field Ops,ACTIVE',
      'EQ-1008,FLT-08,SYN-1008,SUV,Nissan Patrol 2024,Inspection,ACTIVE',
      'EQ-1009,FLT-09,SYN-1009,Pickup,Toyota Hilux 2023,Maintenance,ACTIVE',
      'EQ-1010,FLT-10,SYN-1010,Pickup,Toyota Hilux 2022,Maintenance,INACTIVE',
      'EQ-1011,FLT-11,SYN-1011,Pickup,Ford Ranger 2024,Projects,ACTIVE',
      'EQ-1012,FLT-12,SYN-1012,Pickup,Toyota Hilux 2024,Projects,ACTIVE'
    ].join('\n')
  },
  hist_sep: [
    {
      fileName: 'WAIE_Fuel_Transactions_2026-09_SYNTHETIC.csv',
      csv: [
        'Transaction ID,Plate Number,Fuel Card,Transaction Date,Fuel Quantity,Fuel Cost,Fuel Station,Odometer Reading',
        'FTX-0901,SYN-1001,FC-9001,2026-09-14,180,392.40,Station North A,41200',
        'FTX-0902,SYN-1002,FC-9002,2026-09-15,175,381.50,Station North A,38900',
        'FTX-0903,SYN-1003,FC-9003,2026-09-16,165,359.70,Station Central B,51200',
        'FTX-0904,SYN-1004,FC-9004,2026-09-17,178,388.04,Station Central B,44100',
        'FTX-0905,SYN-1005,FC-9005,2026-09-18,260,566.80,Station East C,62400',
        'FTX-0906,SYN-1006,FC-9006,2026-09-19,250,545.00,Station East C,59100',
        'FTX-0907,SYN-1007,FC-9007,2026-09-20,260,566.80,Station East C,74300',
        'FTX-0908,SYN-1008,FC-9008,2026-09-21,245,534.10,Station West D,48700',
        'FTX-0909,SYN-1009,FC-9009,2026-09-22,295,643.10,Station South E,81200',
        'FTX-0911,SYN-1011,FC-9011,2026-09-24,290,632.20,Station North A,33500',
        'FTX-0912,SYN-1012,FC-9012,2026-09-25,280,610.40,Station West D,29800'
      ].join('\n')
    },
    {
      fileName: 'GPS_Tracking_Summary_2026-09_SYNTHETIC.csv',
      csv: [
        'Plate Number,Device ID,Timestamp,Distance,Movement Status,GPS Availability,Last Communication,Location Zone',
        'SYN-1001,GPS-501,2026-09-30,1850,MOVING,98,2026-09-30,Riyadh North',
        'SYN-1002,GPS-502,2026-09-30,1800,MOVING,97,2026-09-30,Riyadh North',
        'SYN-1003,GPS-503,2026-09-30,1720,MOVING,99,2026-09-30,Riyadh Central',
        'SYN-1004,GPS-504,2026-09-30,1790,MOVING,95,2026-09-30,Riyadh Central',
        'SYN-1005,GPS-505,2026-09-30,2100,MOVING,96,2026-09-30,Eastern Corridor',
        'SYN-1006,GPS-506,2026-09-30,2050,MOVING,97,2026-09-30,Eastern Corridor',
        'SYN-1007,GPS-507,2026-09-30,2080,MOVING,94,2026-09-30,Eastern Corridor',
        'SYN-1008,GPS-508,2026-09-30,1980,MOVING,98,2026-09-30,Western Sector',
        'SYN-1009,GPS-509,2026-09-30,2210,MOVING,92,2026-09-30,Southern Hub',
        'SYN-1011,GPS-511,2026-09-30,2200,MOVING,99,2026-09-30,Riyadh North',
        'SYN-1012,GPS-512,2026-09-30,2150,MOVING,97,2026-09-30,Western Sector'
      ].join('\n')
    }
  ],
  waie_fuel_oct: {
    fileName: 'WAIE_Fuel_Transactions_2026-10_SYNTHETIC.csv',
    csv: [
      'Transaction ID,Plate Number,Fuel Card,Transaction Date,Fuel Quantity,Fuel Cost,Fuel Station,Odometer Reading',
      'FTX-1001,SYN-1001,FC-9001,2026-10-06,95,207.10,Station North A,42150',
      'FTX-1002,SYN-1001,FC-9001,2026-10-20,95,207.10,Station North A,43120',
      'FTX-1003,SYN-1002,FC-9002,2026-10-08,90,196.20,Station North A,39800',
      'FTX-1004,SYN-1002,FC-9002,2026-10-22,92,200.56,Station North A,40740',
      'FTX-1005,SYN-1003,FC-9003,2026-10-09,85,185.30,Station Central B,52050',
      'FTX-1006,SYN-1003,FC-9003,2026-10-24,85,185.30,Station Central B,52960',
      'FTX-1007,SYN-1004,FC-9004,2026-10-05,70,152.60,Station Central B,44100',
      'FTX-1008,SYN-1004,FC-9004,2026-10-14,75,163.50,Station Central B,44100',
      'FTX-1009,SYN-1004,FC-9004,2026-10-25,65,141.70,Station Central B,44100',
      'FTX-1010,SYN-1005,FC-9005,2026-10-07,135,294.30,Station East C,63450',
      'FTX-1011,SYN-1005,FC-9005,2026-10-21,135,294.30,Station East C,64550',
      'FTX-1012,SYN-1006,FC-9006,2026-10-08,130,283.40,Station East C,60120',
      'FTX-1013,SYN-1006,FC-9006,2026-10-22,135,294.30,Station East C,61200',
      'FTX-1014,SYN-1007,FC-9007,2026-10-03,180,392.40,Station East C,74650',
      'FTX-1015,SYN-1007,FC-9007,2026-10-11,175,381.50,Station East C,75020',
      'FTX-1016,SYN-1007,FC-9007,2026-10-19,170,370.60,Station East C,75390',
      'FTX-1017,SYN-1007,FC-9007,2026-10-27,165,359.70,Station East C,75750',
      'FTX-1018,SYN-1008,FC-9008,2026-10-10,125,272.50,Station West D,49700',
      'FTX-1019,SYN-1008,FC-9008,2026-10-24,130,283.40,Station West D,50720',
      'FTX-1020,SYN-1009,FC-9009,2026-10-09,155,337.90,Station South E,82400',
      'FTX-1021,SYN-1009,FC-9009,2026-10-23,155,337.90,Station South E,83500',
      'FTX-1022,SYN-1010,FC-9010,2026-10-12,95,207.10,Station South E,91420',
      'FTX-1023,SYN-1010,FC-9010,2026-10-26,90,196.20,Station South E,92260',
      'FTX-1024,SYN-1011,FC-9011,2026-10-11,150,327.00,Station North A,34620',
      'FTX-1025,SYN-1011,FC-9011,2026-10-25,150,327.00,Station North A,35780',
      'FTX-1026,SYN-1012,FC-9012,2026-10-12,144,313.92,Station West D,30900',
      'FTX-1027,SYN-1012,FC-9012,2026-10-26,144,313.92,Station West D,31990',
      'FTX-1027-DUP,SYN-1012,FC-9012,2026-10-26,144,313.92,Station West D,31990'
    ].join('\n')
  },
  gps_oct: {
    fileName: 'GPS_Tracking_Summary_2026-10_SYNTHETIC.csv',
    csv: [
      'Plate Number,Device ID,Timestamp,Distance,Movement Status,GPS Availability,Last Communication,Location Zone',
      'SYN-1001,GPS-501,2026-10-31,1920,MOVING,99,2026-10-31,Riyadh North',
      'SYN-1002,GPS-502,2026-10-31,1840,MOVING,98,2026-10-31,Riyadh North',
      'SYN-1003,GPS-503,2026-10-31,1760,MOVING,97,2026-10-31,Riyadh Central',
      'SYN-1004,GPS-504,2026-10-31,0,STOPPED,92,2026-10-31,Riyadh Central',
      'SYN-1005,GPS-505,2026-10-31,2150,MOVING,96,2026-10-31,Eastern Corridor',
      'SYN-1006,GPS-506,2026-10-31,2100,MOVING,98,2026-10-31,Eastern Corridor',
      'SYN-1007,GPS-507,2026-10-31,1450,MOVING,95,2026-10-31,Eastern Corridor',
      'SYN-1008,GPS-508,2026-10-31,2020,MOVING,99,2026-10-31,Western Sector',
      'SYN-1009,GPS-509,2026-10-31,310,NO_SIGNAL,18,2026-10-04,Southern Hub',
      'SYN-1010,GPS-510,2026-10-31,840,MOVING,94,2026-10-31,Southern Hub',
      'SYN-1011,GPS-511,2026-10-31,2280,MOVING,99,2026-10-31,Riyadh North',
      'SYN-1012,GPS-512,2026-10-31,2190,MOVING,97,2026-10-31,Western Sector'
    ].join('\n')
  },
  sap_maint_oct: {
    fileName: 'SAP_Maintenance_2026-10_SYNTHETIC.csv',
    csv: [
      'Work Order,Equipment Number,Plate Number,Maintenance Date,Maintenance Type,Failure Category,Failure Description,Maintenance Status,Cost',
      'WO-2026-401,EQ-1007,SYN-1007,2026-10-02,CORRECTIVE,FUEL_SYSTEM,Fuel injector pressure drop and rough idle,COMPLETED,1850',
      'WO-2026-402,EQ-1007,SYN-1007,2026-10-14,CORRECTIVE,FUEL_SYSTEM,Recurring fuel pump delivery fault,COMPLETED,2400',
      'WO-2026-403,EQ-1007,SYN-1007,2026-10-26,EMERGENCY,FUEL_SYSTEM,Fuel injector and regulator failure repeat,OPEN,3100',
      'WO-2026-404,EQ-1003,SYN-1003,2026-10-10,PREVENTIVE,BRAKES,Scheduled 50k brake pad service,COMPLETED,650',
      'WO-2026-405,EQ-1009,SYN-1009,2026-10-18,CORRECTIVE,ELECTRICAL,Battery voltage drop affecting telemetry unit,IN_PROGRESS,920',
      'WO-2026-406,EQ-1011,SYN-1011,2026-10-20,PREVENTIVE,TIRES,Routine tire rotation and balancing,COMPLETED,420'
    ].join('\n')
  }
};
