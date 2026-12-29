# Deforestation & Land Cover Change Monitor — East Africa

**File:** `deforestation_land_cover_change.js`  
**Region:** East Africa countries or Kenya counties  
**Method:** Hansen GFC 2023 + ESA WorldCover + MODIS NDVI trend

---

## Overview

Tracks annual forest loss, carbon stock implications and long-term vegetation trends from 2001 to 2023. Provides deforestation hotspot identification, carbon stock loss estimates and land degradation metrics for conservation planning, restoration investment screening and climate reporting.

## SDG Alignment

| SDG | Relevance |
|-----|-----------|
| SDG 15 Life on Land | Forest conservation, biodiversity, Land Degradation Neutrality |
| SDG 13 Climate Action | Carbon loss from deforestation, forest carbon stocks |
| SDG 6 Clean Water | Watershed deforestation, water yield impacts |
| SDG 2 Zero Hunger | Land use change, agricultural expansion |
| SDG 11 Sustainable Cities | Urban forest loss, green infrastructure |

**ESG Themes:** Nature-Based Solutions · Carbon Stocks · Biodiversity · Land Degradation Neutrality · Ecosystem Services

---

## Carbon Stock Model

```
Above-ground biomass = forest area × 180 tDM/ha   (IPCC Tier 1, tropical moist forest)
Carbon fraction      = biomass × 0.47
CO₂e                 = carbon × 3.67              (molecular weight ratio C → CO₂)

Default stock: 310 tCO₂e/ha  (editable by user)

Note: Below-ground biomass, deadwood and soil organic carbon not included.
Actual stocks vary by forest type and degradation level.
```

---

## Parameters

| Parameter | Default | Options |
|-----------|---------|---------|
| Analysis level | Country | Country or Kenya county |
| Country | Kenya | 10 East African countries |
| County | Meru | All 47 Kenya counties |
| Year from | 2015 | 2001, 2005, 2010, 2015, 2020 |
| Year to | 2022 | 2010–2023 |
| Carbon stock (tCO₂e/ha) | 310 | User-editable |

---

## Outputs

| Output | Description |
|--------|-------------|
| Forest loss map | Red = deforested in period |
| Tree cover 2000 | Green = original forest (> 30% canopy) |
| Forest loss (ha) | Period total |
| Forest cover 2000 (ha) | Baseline |
| Carbon stock lost (tCO₂e) | Estimated from loss × stock/ha |
| % forest loss vs 2000 | Proportional decline |

## Charts

1. Forest cover lost vs remaining (bar)
2. Annual forest loss 2001–2023 (bar — time series)
3. Carbon stock: lost vs remaining (bar)

## Exports

- Forest loss raster (GeoTIFF, 30 m)
- Deforestation statistics CSV (8 fields)

---

## Datasets

| Dataset | ID | Resolution |
|---------|----|-----------|
| Hansen GFC 2023 | `UMD/hansen/global_forest_change_2023_v1_11` | 30 m |
| ESA WorldCover v2 | `ESA/WorldCover/v200` | 10 m |
| MODIS NDVI | `MODIS/061/MOD13A2` | 1 km |
| FAO GAUL | `FAO/GAUL/2015/level0/2` | Vector |

---

## Technical Notes

- Tree cover threshold: 10% canopy cover minimum for loss detection
- Loss year encoded as years since 2000 (e.g. lossyear = 20 → 2020)
- Annual time series uses `frequencyHistogram` reducer for speed

---

## How to run

1. Sign in at [code.earthengine.google.com](https://code.earthengine.google.com). A Google Earth Engine account is required.
2. Create a new script, paste in the contents of [`deforestation_land_cover_change.js`](deforestation_land_cover_change.js) and click **Run**.
3. Set the area, dates and parameters in the side panel, then run the analysis.
4. Start any exports from the **Tasks** tab. They are saved to your Google Drive.

## License

[MIT](LICENSE)

## Author

**Kevin Ng'eno Kipyegon** · [Portfolio](https://kngeno.github.io/#earth-engine) · [LinkedIn](https://www.linkedin.com/in/ngenokipyegon/)
