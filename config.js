// Page 1 of the problem statement: system parameters and ABES Cloud rate card (fictional).
export const PARAMS = {
  targetUtilisation: 0.7,
  minInstances: 1,
  scaleUpDelayHours: 1,
};

export const RATES = {
  vm: {
    small: { pricePerHour: 4, capacity: 100 },
    medium: { pricePerHour: 8, capacity: 200 },
    large: { pricePerHour: 16, capacity: 400 },
  },
  reserved: { discount: 0.4, hoursPerMonth: 720 },
  paas: { pricePerHour: 6, capacity: 150 },
  saas: { pricePerUserPerMonth: 150 },
  onPrem: { purchase: 240000, months: 36, upkeepPerMonth: 3000, capacity: 400 },
  storagePerGbMonth: 2,
  transferPerGb: 5,
};

// Traffic templates: requests per second for hours 0 to 23 (our own sample data).
export const TEMPLATES = {
  'college-erp': [5,5,5,5,5,10,20,60,150,300,350,320,200,250,300,280,200,120,90,100,120,80,30,10],
  'food-delivery': [30,15,10,5,5,10,30,60,90,100,150,300,450,400,200,120,130,180,300,500,550,400,200,80],
};
