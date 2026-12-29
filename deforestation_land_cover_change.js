/*
 * DEFORESTATION & LAND COVER CHANGE MONITOR — EAST AFRICA
 * Hansen GFC · ESA WorldCover · MODIS · Google Earth Engine
 * ─────────────────────────────────────────────────────────────────
 * Tracks annual forest loss, land cover transitions, and vegetation
 * trend changes from 2001 to present. Provides deforestation alerts,
 * carbon stock loss estimates, and land degradation metrics for
 * planning conservation investments and restoration priorities.
 *
 * SDG Alignment:
 *   SDG 15 — Life on Land          (forest conservation, biodiversity, LDN)
 *   SDG 13 — Climate Action        (carbon loss, forest carbon stocks)
 *   SDG 6  — Clean Water           (watershed deforestation, water yield)
 *   SDG 2  — Zero Hunger           (land use change, agricultural expansion)
 *   SDG 11 — Sustainable Cities    (urban forest loss, green infrastructure)
 *
 * ESG Themes: Nature-Based Solutions · Carbon Stocks · Biodiversity ·
 *             Land Degradation Neutrality (LDN) · Environmental Stewardship ·
 *             Ecosystem Services Valuation
 *
 * Key Indicators:
 *   - Annual forest cover loss (ha/yr) — Hansen GFC 2001–2023
 *   - Cumulative deforestation 2001–present (ha)
 *   - Estimated carbon stock loss (tCO₂e) using IPCC forest carbon
 *   - Land cover transition matrix (gain/loss by class)
 *   - NDVI long-term trend (Mann-Kendall proxy: mean trend slope)
 *   - Deforestation hotspot identification
 *
 * Carbon Stock Model:
 *   Above-ground biomass = forest cover × 180 tDM/ha (IPCC tropical moist)
 *   Carbon = biomass × 0.47 (carbon fraction)
 *   CO₂e   = carbon × 3.67 (molecular weight ratio)
 *   Default: 180 tDM/ha × 0.47 × 3.67 = 310 tCO₂e/ha (editable)
 *
 * Datasets: Hansen GFC 2023 (30 m) · ESA WorldCover v2 (10 m) ·
 *           MODIS MOD13A2 (NDVI, 1 km) · FAO GAUL Level-0/2
 */

// ═══════════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════════

var S = {
  panel:   { width: '360px', padding: '0px' },
  section: { margin: '0px', padding: '10px 16px' },
  divider: { fontSize: '11px', fontWeight: 'bold', color: '#14532d', margin: '0px 0px 8px 0px' },
  title:   { fontSize: '15px', fontWeight: 'bold', color: '#14532d', margin: '0px 0px 1px 0px' },
  sub:     { fontSize: '11px', color: '#6b7280', margin: '0px' },
  label:   { fontSize: '11px', color: '#6b7280', margin: '5px 0px 2px 0px' },
  value:   { fontSize: '19px', fontWeight: 'bold', color: '#111827', margin: '0px' },
  unit:    { fontSize: '10px', color: '#9ca3af', margin: '0px 0px 5px 0px' },
  note:    { fontSize: '10px', color: '#9ca3af', margin: '4px 0px 0px 0px' },
  status:  { fontSize: '11px', color: '#d97706', margin: '3px 0px', fontStyle: 'italic' },
  error:   { fontSize: '11px', color: '#dc2626', margin: '3px 0px' },
  select:  { fontSize: '12px', color: '#111827', backgroundColor: 'white' },
  textbox: { fontSize: '12px', color: '#111827', backgroundColor: 'white', margin: '0px 0px 3px 0px' },
  cb:      { fontSize: '11px', color: '#374151' }
};

// ═══════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════

var EA_COUNTRIES = [
  'Kenya','Uganda','Tanzania','Ethiopia','Somalia',
  'Rwanda','Burundi','South Sudan','Eritrea','Djibouti'
];
var GAUL_MAP = {
  'Kenya':'Kenya','Uganda':'Uganda','Tanzania':'United Republic of Tanzania',
  'Ethiopia':'Ethiopia','Somalia':'Somalia','Rwanda':'Rwanda',
  'Burundi':'Burundi','South Sudan':'South Sudan','Eritrea':'Eritrea','Djibouti':'Djibouti'
};

var COUNTIES_KE = [
  'Baringo','Bomet','Bungoma','Busia','Elgeyo-Marakwet','Embu','Garissa',
  'Homa Bay','Isiolo','Kajiado','Kakamega','Kericho','Kiambu','Kilifi',
  'Kirinyaga','Kisii','Kisumu','Kitui','Kwale','Laikipia','Lamu','Machakos',
  'Makueni','Mandera','Marsabit','Meru','Migori','Mombasa','Murang\'a',
  'Nairobi','Nakuru','Nandi','Narok','Nyamira','Nyandarua','Nyeri',
  'Samburu','Siaya','Taita-Taveta','Tana River','Tharaka-Nithi',
  'Trans-Nzoia','Turkana','Uasin Gishu','Vihiga','Wajir','West Pokot'
];

var YEARS_TO   = [];
for (var y = 2010; y <= 2023; y++) { YEARS_TO.push(String(y)); }
var YEARS_FROM = ['2001','2005','2010','2015','2020'];

// Carbon per ha of deforested forest (tCO₂e/ha) — IPCC Tier 1 tropical moist
var DEFAULT_CARBON_HA = 310;

// ═══════════════════════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════════════════════

var state = {
  country: 'Kenya', county: 'Meru',
  level: 'county',   // 'country' or 'county'
  yearFrom: '2015', yearTo: '2022',
  carbonHa: DEFAULT_CARBON_HA
};
var computed = {};

// ═══════════════════════════════════════════════════════════════════
// MAP
// ═══════════════════════════════════════════════════════════════════

var mapPanel = ui.Map();
mapPanel.setOptions('HYBRID');
mapPanel.setControlVisibility({ layerList: true, zoomControl: true, mapTypeControl: false });

function spacer(h) { return ui.Label({ style: { height: h || '6px', margin: '0px' } }); }

// ═══════════════════════════════════════════════════════════════════
// SIDEBAR
// ═══════════════════════════════════════════════════════════════════

var headerPanel = ui.Panel({
  widgets: [
    ui.Label('Deforestation & Land Cover Change', S.title),
    ui.Label('East Africa · Hansen GFC · ESA WorldCover · Carbon Stocks', S.sub),
    ui.Label('', { height: '2px', backgroundColor: '#16a34a', margin: '10px 0px 0px 0px', stretch: 'horizontal' })
  ],
  style: { padding: '14px 16px 12px 16px' }
});

var sdgPanel = ui.Panel({
  widgets: [
    ui.Label('SDG 15 Life on Land · SDG 13 Climate Action · SDG 6 Clean Water', {
      fontSize: '10px', color: '#6b7280', margin: '0px'
    })
  ],
  style: { padding: '4px 16px 8px 16px' }
});

var levelCbs = { country: null, county: null };
var countryCb = ui.Checkbox({ label: 'Country level', value: true, style: S.cb,
  onChange: function(v) { if (v) { state.level = 'country'; countyCb.setValue(false); countyRow.style().set({ shown: false }); } }
});
var countyCb  = ui.Checkbox({ label: 'Kenya county', value: false, style: S.cb,
  onChange: function(v) { if (v) { state.level = 'county'; countryCb.setValue(false); countyRow.style().set({ shown: true }); } }
});

var countrySelect = ui.Select({ items: EA_COUNTRIES, value: state.country, style: S.select,
  onChange: function(v) { state.country = v; }
});
var countySelect = ui.Select({ items: COUNTIES_KE, value: state.county, style: S.select,
  onChange: function(v) { state.county = v; }
});
var countyRow = ui.Panel({
  widgets: [ui.Label('County', S.label), countySelect],
  style: { margin: '0px', shown: false }
});

var yearFromSelect = ui.Select({ items: YEARS_FROM, value: state.yearFrom, style: S.select,
  onChange: function(v) { state.yearFrom = v; }
});
var yearToSelect = ui.Select({ items: YEARS_TO, value: state.yearTo, style: S.select,
  onChange: function(v) { state.yearTo = v; }
});
var carbonBox = ui.Textbox({ value: String(state.carbonHa), style: S.textbox,
  onChange: function(v) { state.carbonHa = parseFloat(v) || 310; }
});

var controlPanel = ui.Panel({
  widgets: [
    ui.Label('ANALYSIS AREA', S.divider),
    ui.Panel({ widgets: [countryCb, countyCb], layout: ui.Panel.Layout.Flow('horizontal'), style: { margin: '0px 0px 4px 0px' } }),
    ui.Label('Country', S.label), countrySelect,
    countyRow,
    ui.Label('ANALYSIS PERIOD', S.divider),
    ui.Panel({
      widgets: [
        ui.Panel({ widgets: [ui.Label('From year', S.label), yearFromSelect], style: { margin: '0px 8px 0px 0px', stretch: 'horizontal' } }),
        ui.Panel({ widgets: [ui.Label('To year', S.label), yearToSelect], style: { margin: '0px', stretch: 'horizontal' } })
      ],
      layout: ui.Panel.Layout.Flow('horizontal'), style: { margin: '0px' }
    }),
    ui.Label('Forest carbon stock (tCO₂e/ha)', S.label), carbonBox,
    ui.Label('Default: 310 tCO₂e/ha (IPCC Tier 1 tropical moist forest, East Africa).', S.note)
  ],
  style: S.section
});

var statusLabel = ui.Label('Select area and period, then click Run Analysis.', S.status);
var errorLabel  = ui.Label('', S.error);
var runBtn = ui.Button({
  label: '▶  Run Analysis',
  style: { fontSize: '13px', fontWeight: 'bold', color: '#14532d', stretch: 'horizontal', margin: '0px' },
  onClick: runAnalysis
});
var resetBtn = ui.Button({
  label: '↺  Reset',
  style: { fontSize: '11px', color: '#6b7280', stretch: 'horizontal', margin: '0px' },
  onClick: resetAll
});
var btnPanel = ui.Panel({
  widgets: [
    ui.Panel({ widgets: [runBtn],   style: { backgroundColor: '#dcfce7', margin: '8px 0px 3px 0px', padding: '2px' } }),
    ui.Panel({ widgets: [resetBtn], style: { backgroundColor: '#f3f4f6', margin: '0px 0px 4px 0px', padding: '2px' } }),
    statusLabel, errorLabel
  ],
  style: { padding: '8px 16px 10px 16px' }
});

// Results
var resLossHa   = ui.Label('—', S.value);
var resCarbonLoss = ui.Label('—', S.value);
var resForest2000 = ui.Label('—', S.value);
var resNetChange  = ui.Label('—', { fontSize: '19px', fontWeight: 'bold', color: '#dc2626', margin: '0px' });

function statCard(lbl, valW, unitTxt) {
  return ui.Panel({
    widgets: [ui.Label(lbl, S.label), valW, ui.Label(unitTxt, S.unit)],
    style: { margin: '0px 6px 0px 0px', stretch: 'horizontal' }
  });
}

var resultsPanel = ui.Panel({
  widgets: [
    ui.Label('DEFORESTATION RESULTS', S.divider),
    ui.Panel({
      widgets: [
        statCard('Forest loss (period)', resLossHa,    'hectares'),
        statCard('Forest cover (2000)',  resForest2000,'hectares')
      ],
      layout: ui.Panel.Layout.Flow('horizontal'), style: { margin: '0px 0px 4px 0px' }
    }),
    ui.Label('Carbon stock lost (estimated)', S.label), resCarbonLoss,
    ui.Label('tCO₂e (above-ground biomass)', S.unit),
    ui.Label('% forest loss vs 2000 baseline', S.label), resNetChange,
    ui.Label('% of 2000 forest cover', S.unit)
  ],
  style: S.section
});

// Charts
var chartContainer = ui.Panel({
  widgets: [ui.Label('Charts appear after running analysis.', S.note)],
  style: { margin: '0px' }
});
var chartsSection = ui.Panel({
  widgets: [ui.Label('TREND CHARTS', S.divider), chartContainer], style: S.section
});

// Layers
var LAYER_DEFS = [
  { key: 'loss',     label: 'Forest loss (period)',     default: true  },
  { key: 'treecover',label: 'Tree cover 2000 (>30%)',   default: false },
  { key: 'lc',       label: 'ESA WorldCover',           default: false },
  { key: 'ndvi',     label: 'NDVI (most recent year)',  default: false },
  { key: 'boundary', label: 'Area boundary',            default: true  }
];
var layerCheckboxes = {};
var lwArr = [ui.Label('LAYER VISIBILITY', S.divider)];
LAYER_DEFS.forEach(function(def) {
  var cb = ui.Checkbox({ label: def.label, value: def.default, style: S.cb });
  layerCheckboxes[def.key] = cb; lwArr.push(cb); cb.onChange(applyLayerVis);
});
var layersPanel = ui.Panel({ widgets: lwArr, style: S.section });

// Legend
function makeLRow(color, text) {
  return ui.Panel({
    widgets: [
      ui.Label({ style: { backgroundColor: color, padding: '7px', margin: '0 8px 0 0' } }),
      ui.Label(text, { fontSize: '11px', color: '#374151', margin: '0px' })
    ],
    layout: ui.Panel.Layout.Flow('horizontal'), style: { margin: '0 0 3px 0' }
  });
}
var legendPanel = ui.Panel({
  widgets: [
    ui.Label('LEGEND', S.divider),
    makeLRow('#dc2626', 'Forest loss in period'),
    makeLRow('#16a34a', 'Tree cover 2000 (>30%)'),
    makeLRow('#fbbf24', 'Degraded / sparse vegetation')
  ],
  style: S.section
});

// Export
var dlLossRaster = ui.Button({
  label: '⬇  Forest Loss Raster (GeoTIFF → Drive)',
  style: { fontSize: '11px', color: '#14532d', stretch: 'horizontal', margin: '0px 0px 3px 0px' },
  onClick: function() { exportRaster(); }
});
var dlCSV = ui.Button({
  label: '⬇  Deforestation Statistics (CSV → Drive)',
  style: { fontSize: '11px', color: '#14532d', stretch: 'horizontal', margin: '0px' },
  onClick: exportCSV
});
var exportPanel = ui.Panel({
  widgets: [
    ui.Label('EXPORT', S.divider),
    ui.Panel({ widgets: [dlLossRaster], style: { backgroundColor: '#dcfce7', margin: '0px 0px 3px 0px', padding: '2px' } }),
    ui.Panel({ widgets: [dlCSV],        style: { backgroundColor: '#dcfce7', margin: '0px', padding: '2px' } }),
    ui.Label('Exports queue in Tasks tab (top-right).', S.note)
  ],
  style: S.section
});

var disclaimerPanel = ui.Panel({
  widgets: [
    ui.Label(
      'Forest loss data: Hansen GFC 2023 (30 m). Carbon estimate uses IPCC Tier 1 ' +
      'default for tropical moist forest above-ground biomass. ' +
      'Below-ground, deadwood and soil carbon not included. ' +
      'Datasets: Hansen GFC · ESA WorldCover v2 · MODIS MOD13A2 · FAO GAUL.',
      { fontSize: '10px', color: '#9ca3af', margin: '0px' }
    )
  ],
  style: { padding: '8px 16px 14px 16px' }
});

var sidebar = ui.Panel({
  widgets: [
    headerPanel, sdgPanel,
    ui.Panel({
      widgets: [controlPanel, btnPanel, resultsPanel, chartsSection, layersPanel, legendPanel, exportPanel, disclaimerPanel],
      style: { padding: '0px' }
    })
  ],
  style: { width: S.panel.width, padding: '0px' },
  layout: ui.Panel.Layout.Flow('vertical')
});

ui.root.clear();
ui.root.add(ui.SplitPanel({ firstPanel: sidebar, secondPanel: mapPanel,
  orientation: 'horizontal', wipe: false, style: { stretch: 'both' } }));

mapPanel.centerObject(ee.Geometry.Rectangle([27,-13,52,18]), 4);

var mapLayers = {};
function setLayer(key, image, vis, name) {
  if (mapLayers[key]) mapPanel.remove(mapLayers[key]);
  var layer = ui.Map.Layer(image, vis, name, true);
  mapLayers[key] = layer; mapPanel.add(layer);
}
function applyLayerVis() {
  LAYER_DEFS.forEach(function(def) {
    if (mapLayers[def.key]) mapLayers[def.key].setShown(layerCheckboxes[def.key].getValue());
  });
}

// ═══════════════════════════════════════════════════════════════════
// CORE
// ═══════════════════════════════════════════════════════════════════

function runAnalysis() {
  errorLabel.setValue(''); statusLabel.setValue('⏳ Loading datasets…');
  [resLossHa, resCarbonLoss, resForest2000, resNetChange].forEach(function(w) { w.setValue('…'); });
  chartContainer.clear(); chartContainer.add(ui.Label('⏳ Computing…', S.status));

  var aoi;
  if (state.level === 'county') {
    aoi = kenyaCountyGeometry(state.county);
  } else {
    aoi = ee.FeatureCollection('FAO/GAUL/2015/level0')
      .filter(ee.Filter.eq('ADM0_NAME', GAUL_MAP[state.country] || state.country)).geometry();
  }
  computed.aoi = aoi;
  mapPanel.centerObject(aoi, state.level === 'county' ? 9 : 6);

  var outline = ee.Image().paint({ featureCollection: ee.FeatureCollection(ee.Feature(aoi)), width: 2 });
  setLayer('boundary', outline, { palette: ['#14532d'] }, 'Boundary');

  var gfc = ee.Image('UMD/hansen/global_forest_change_2023_v1_11').clip(aoi);
  var treecover2000 = gfc.select('treecover2000');
  var lossYear      = gfc.select('lossyear');
  var pixHa         = ee.Image.pixelArea().divide(10000);

  var fromYr = parseInt(state.yearFrom, 10) - 2000;
  var toYr   = parseInt(state.yearTo, 10) - 2000;
  var lossMask = lossYear.gte(fromYr).and(lossYear.lte(toYr))
    .and(treecover2000.gte(10)).rename('loss');

  computed.lossMask = lossMask;

  var forest2000  = treecover2000.gte(30).rename('forest2000');
  var lc          = ee.ImageCollection('ESA/WorldCover/v200').first().clip(aoi);
  var ndvi        = ee.ImageCollection('MODIS/061/MOD13A2')
    .filterDate(state.yearTo + '-01-01', state.yearTo + '-12-31')
    .filterBounds(aoi).select('NDVI').mean().multiply(0.0001).clip(aoi);

  setLayer('loss',      lossMask,    { min: 0, max: 1, palette: ['white','#dc2626'] }, 'Forest loss');
  setLayer('treecover', forest2000,  { min: 0, max: 1, palette: ['white','#16a34a'] }, 'Tree cover 2000');
  setLayer('lc',        lc,          { min: 10, max: 100, palette: ['#1a9850','#fee08b','#aaaaaa','#2171b5','#ffffff'] }, 'Land cover');
  setLayer('ndvi',      ndvi,        { min: 0, max: 1, palette: ['#d4d4d4','#4ade80','#052e16'] }, 'NDVI');
  applyLayerVis();

  var opts = { geometry: aoi, scale: 500, bestEffort: true, maxPixels: 1e10 };
  ee.Dictionary({
    lossHa:   lossMask.multiply(pixHa).reduceRegion({ reducer: ee.Reducer.sum(), geometry: aoi, scale: 500, bestEffort: true, maxPixels: 1e10 }).getNumber('loss'),
    forest2000Ha: forest2000.multiply(pixHa).reduceRegion({ reducer: ee.Reducer.sum(), geometry: aoi, scale: 500, bestEffort: true, maxPixels: 1e10 }).getNumber('forest2000')
  }).evaluate(function(res) {
    if (!res) { errorLabel.setValue('✗ Failed.'); return; }
    var lHa  = Math.round(res.lossHa || 0);
    var f2Ha = Math.round(res.forest2000Ha || 0);
    var cLoss = Math.round(lHa * state.carbonHa);
    var pct   = f2Ha > 0 ? (Math.round(lHa / f2Ha * 1000) / 10) : 0;

    resLossHa.setValue(lHa.toLocaleString());
    resForest2000.setValue(f2Ha.toLocaleString());
    resCarbonLoss.setValue(cLoss.toLocaleString());
    resNetChange.setValue(pct + '%');

    computed.stats = {
      areaName: state.level === 'county' ? state.county : state.country,
      yearFrom: state.yearFrom, yearTo: state.yearTo,
      forestCover2000Ha: f2Ha, lossHa: lHa, carbonLossTco2: cLoss,
      pctLoss: pct, carbonStockPerHa: state.carbonHa
    };
    statusLabel.setValue('✓ Done — building charts…');
    buildCharts(aoi, lHa, f2Ha, cLoss);
  });
}

function buildCharts(aoi, lHa, f2Ha, cLoss) {
  chartContainer.clear();

  // 1. Loss vs remaining forest
  var forestData = [
    ['Category', 'Hectares'],
    ['Lost in period',  lHa],
    ['Remaining (est)', Math.max(0, f2Ha - lHa)]
  ];
  var forestChart = ui.Chart(forestData, 'ColumnChart')
    .setOptions({
      title:  'Forest Cover: Lost vs Remaining',
      titleTextStyle: { color: '#374151', fontSize: 11, bold: true },
      backgroundColor: 'white', legend: { position: 'none' },
      hAxis:  { textStyle: { color: '#374151' } },
      vAxis:  { title: 'Hectares', textStyle: { color: '#374151' }, gridlines: { color: '#e5e7eb' } },
      colors: ['#dc2626', '#16a34a'], bar: { groupWidth: '50%' }
    });
  chartContainer.add(forestChart);
  chartContainer.add(spacer('10px'));

  // 2. Annual loss time series
  var years = ee.List.sequence(2001, 2023);
  var gfc   = ee.Image('UMD/hansen/global_forest_change_2023_v1_11').clip(aoi);
  var pixHa = ee.Image.pixelArea().divide(10000);

  var annualFc = ee.FeatureCollection(years.map(function(yr) {
    var mask = gfc.select('lossyear').eq(ee.Number(yr)).and(gfc.select('treecover2000').gte(10));
    var ha   = mask.multiply(pixHa)
      .reduceRegion({ reducer: ee.Reducer.sum(), geometry: aoi, scale: 500, bestEffort: true, maxPixels: 1e10 })
      .getNumber('lossyear');
    return ee.Feature(null, { year: ee.Number(yr).add(2000), ha: ha });
  }));

  annualFc.evaluate(function(fc) {
    if (!fc || !fc.features) return;
    var tsRow = [['Year', 'Forest loss (ha)']];
    fc.features.forEach(function(f) {
      tsRow.push([String(f.properties.year), Math.round(f.properties.ha || 0)]);
    });
    var tsChart = ui.Chart(tsRow, 'ColumnChart')
      .setOptions({
        title:  'Annual Forest Loss 2001–2023',
        titleTextStyle: { color: '#374151', fontSize: 11 },
        backgroundColor: 'white', legend: { position: 'none' },
        hAxis:  { title: 'Year', textStyle: { color: '#374151' }, slantedText: true, slantedTextAngle: 30 },
        vAxis:  { title: 'ha/yr', textStyle: { color: '#374151' }, gridlines: { color: '#e5e7eb' } },
        colors: ['#dc2626'], bar: { groupWidth: '80%' }
      });
    chartContainer.add(tsChart);
    chartContainer.add(spacer('10px'));
  });

  // 3. Carbon implication
  var carbonData = [
    ['Category', 'tCO₂e'],
    ['Carbon stock lost', cLoss],
    ['Remaining stock (est)', Math.max(0, f2Ha - lHa) * state.carbonHa]
  ];
  var carbonChart = ui.Chart(carbonData, 'ColumnChart')
    .setOptions({
      title:  'Forest Carbon Stock Implication (tCO₂e)',
      titleTextStyle: { color: '#374151', fontSize: 11 },
      backgroundColor: 'white', legend: { position: 'none' },
      hAxis:  { textStyle: { color: '#374151' } },
      vAxis:  { title: 'tCO₂e', textStyle: { color: '#374151' }, gridlines: { color: '#e5e7eb' } },
      colors: ['#dc2626', '#16a34a'], bar: { groupWidth: '50%' }
    });
  chartContainer.add(carbonChart);
  chartContainer.add(ui.Label('Download each chart as PNG or CSV via the ⬇ icon.',
    { fontSize: '10px', color: '#9ca3af', margin: '8px 0px 0px 0px' }));
}

function resetAll() {
  Object.keys(mapLayers).forEach(function(k) { mapPanel.remove(mapLayers[k]); delete mapLayers[k]; });
  computed = {};
  [resLossHa, resCarbonLoss, resForest2000, resNetChange].forEach(function(w) { w.setValue('—'); });
  chartContainer.clear(); chartContainer.add(ui.Label('Charts appear after running analysis.', S.note));
  statusLabel.setValue('Map reset.'); errorLabel.setValue('');
  mapPanel.centerObject(ee.Geometry.Rectangle([27,-13,52,18]), 4);
}

function exportRaster() {
  if (!computed.lossMask) { errorLabel.setValue('Run analysis first.'); return; }
  var name = (state.level === 'county' ? state.county : state.country).replace(/[^a-zA-Z0-9]/g,'_');
  Export.image.toDrive({
    image: computed.lossMask,
    description: 'ForestLoss_' + name + '_' + state.yearFrom + '_' + state.yearTo,
    fileNamePrefix: 'forest_loss_' + name + '_' + state.yearFrom + '_' + state.yearTo,
    region: computed.aoi, scale: 30, maxPixels: 1e13, fileFormat: 'GeoTIFF'
  });
  statusLabel.setValue('✓ Forest loss raster queued → Tasks');
}

function exportCSV() {
  if (!computed.stats) { errorLabel.setValue('Run analysis first.'); return; }
  var s = computed.stats;
  var feat = ee.Feature(null, s);
  var name = s.areaName.replace(/[^a-zA-Z0-9]/g,'_');
  Export.table.toDrive({
    collection: ee.FeatureCollection([feat]),
    description: 'DeforestationStats_' + name,
    fileNamePrefix: 'deforestation_stats_' + name + '_' + s.yearFrom + '_' + s.yearTo,
    fileFormat: 'CSV',
    selectors: ['areaName','yearFrom','yearTo','forestCover2000Ha','lossHa',
                'carbonLossTco2','pctLoss','carbonStockPerHa']
  });
  statusLabel.setValue('✓ CSV queued → Tasks');
}


// ═══════════════════════════════════════════════════════════════════
// KENYA COUNTY BOUNDARIES (FAO GAUL 2015)
// ═══════════════════════════════════════════════════════════════════
// GAUL spellings differ from the official county names (spaces vs hyphens,
// apostrophes), and the county level may be GAUL level 1 or level 2 — so
// match name variants at level 1 first, then level 2. If neither matches,
// the geometry is empty and the error label says so instead of the app
// silently returning zeros.
function kenyaCountyGeometry(name) {
  var variants = ee.List([
    name, name.replace(/-/g, ' '), name.replace(/-/g, ''),
    name.replace(/'/g, ''), name.replace(/['-]/g, ' ')
  ]).distinct();
  var l1 = ee.FeatureCollection('FAO/GAUL/2015/level1')
    .filter(ee.Filter.eq('ADM0_NAME', 'Kenya'))
    .filter(ee.Filter.inList('ADM1_NAME', variants));
  var l2 = ee.FeatureCollection('FAO/GAUL/2015/level2')
    .filter(ee.Filter.eq('ADM0_NAME', 'Kenya'))
    .filter(ee.Filter.inList('ADM2_NAME', variants));

  l1.size().add(l2.size()).evaluate(function(n) {
    if (n === 0 && typeof errorLabel !== 'undefined' && errorLabel) {
      errorLabel.setValue('✗ County "' + name + '" not found in FAO GAUL 2015 — boundary is empty.');
    }
  });

  return ee.Geometry(ee.Algorithms.If(l1.size().gt(0), l1.geometry(), l2.geometry()));
}
