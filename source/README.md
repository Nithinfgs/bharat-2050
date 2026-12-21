# BHARAT 2050 · Coimbatore, Tamil Nadu

## Running the exhibit

Double-click **Bharat 2050.app** on this Mac. The application includes the complete map, satellite image, terrain, renderer, models, optimizer, icons and font. It uses the built-in WebKit engine and WebGL 2. The app is signed locally for this Apple silicon Mac. You can also open **Bharat 2050.html** directly in Chrome with hardware acceleration enabled. Either copy runs independently, with no connectivity, server, API key or tool installation required.

Start with **Expo tour** for an eight-stop introduction. Use **Reports** to save work before quitting. Reloading resets the plan and removes any attached reference image. Exports go to local files. There is no account or telemetry.

## Exploring the city · Version 3.2.1

The city opens in daylight with the Midnight Azure interface. Blue highlights mark selected controls and positive changes. Warnings, critical conditions and scientific map scales retain their own colours. Choose Golden hour under lighting for a warmer view. Use the top-left button to collapse navigation and the right-edge button to collapse the inspector. On narrow screens, use the inspector button beside Settings to view both maps while keeping Compare active. You can scroll the inspector independently. Place labels adapt to zoom. Click a building to see its footprint, base height source and any modelled additions.

**Compare** opens at 2050 if the timeline is at 2026. It keeps any other chosen year. Both views use the same camera. Drag the divider to resize them. With the divider focused, use left and right arrows, optionally with Shift for larger steps. Press Enter or double-click to centre it. The date shown on each map is the date for that plan. Pinning A holds it at 2026 while B follows the timeline.

Change is B minus A, calculated before rounding. For example, an increase from 20% to 25% is +5 percentage points (pp). The table shows population in millions (M). Hover over a row for more precision. Mint and coral indicate the direction of a change against the model goals. Population differences have no assumed preference. The trajectories show both full plans, even while A is pinned. Hover over a chart for individual years. Additional tree planting, solar roofs and projected building growth come from the scenario state. Use the data layers to see differences in less visible outcomes.

**Timeline shortcuts** include K or Space for playback, left and right arrows to step one year, Shift with arrows for five years, and Home and End for 2026 and 2050. A focused control retains its own keyboard behaviour. Tour exit restores the prior camera and map layer for this session.

## Cinematic view

Press **C** or click the video camera beside the label control to expand the map. In 3D city, choose **Scenes** for golden hour over Valankulam, dusk at Coimbatore Junction, a morning street in Gandhipuram, a night street in Vadavalli or an orbit over Ukkadam Periyakulam. Drag to take control of a flyover. The camera button saves a PNG with the year and attribution. **Esc** or **Exit view** brings back the controls and keeps the current camera and lighting. When comparing plans or viewing data, the scene picker stays hidden to preserve your map settings.

**High** and **Ultra** add a periodically refreshed reflection of nearby geometry in eligible 3D city views. This uses one approximate water elevation per view. It can drift at the edges, especially during movement and across different lakes. Other views use simpler sky reflections. Try **Medium** or **Low** if the camera stutters. Street scale details load as you move closer.

The mapped footprints, roads and elevation data are unchanged. Façades, example Tamil and English shop names, balconies, trees along streets and banks, vehicles, road markings, lamps and lighting are illustrative. Their positions can overlap mapped structures. Traffic animation follows mapped road segments, with density and speed influenced by the scenario. It does not reproduce observed vehicle counts, lane restrictions or collisions. Sky colours, reflections and shadows are artistic approximations. Choosing a scene has no effect on the calculated indicators.

## Decision lab

Choose **Decision lab** in the top bar. To run the example, select Business as Usual, use **Cascades** to set 110 mm/h and choose **Update storm**. The selected year controls the storm and city summaries. The planner and uncertainty experiment always evaluate 2050.

| Tab | Question it answers |
|---|---|
| Validation | Does population growth track held-out estimates? Do the calculations balance? |
| Uncertainty | How do the outcomes vary under the same 200 sets of assumptions? |
| Cascades | How large is the additional loss when services depend on one another? |
| Policy planner | Which affordable schedules improve one objective without unnecessarily sacrificing others? |
| City systems | How do the assumptions affect aquifers, waste, expenditure, carbon, habitat, air and land use? |
| Access & equity | Where are the biggest service gaps? What happens to sampled trips? |

**Export run** writes a JSON record locally. It contains the annual trajectory, options, benchmarks, checks and any completed ensemble or planner results. Export a comparison before applying a plan. Applying it starts a new experiment. The map outlines a selected study cell when you click an intervention area or hotspot. The outline is a screening aid. It does not indicate parcel ownership, zoning or engineering feasibility.

### Historical benchmark

For each year, the same polygon and fractional-area method were applied to the [WorldPop R2025A archive](https://data.worldpop.org/GIS/Population/Global_2015_2030/R2025A/), India, constrained UN-adjusted population counts, v1, nominal 1 km. The source archive records the six raster URLs, file checksums and extracted totals in `history.json`. Population counts are rounded for display.

| Year | People in the study square | Role |
|---|---:|---|
| 2015 | 1,834,390 | Anchor |
| 2017 | 1,856,617 | Fit |
| 2019 | 1,876,797 | Fit |
| 2021 | 1,893,882 | Holdout |
| 2023 | 1,907,697 | Holdout |
| 2025 | 1,923,055 | Holdout |

The fitted slope is Σ[t × log(P/P₀)] / Σt², with t measured from 2015. Annual growth is exp(slope) − 1. The model fits no intercept and uses no holdout values during training. Errors equal simulated minus reference population. MAE averages absolute errors. RMSE takes the square root of mean squared error. Bias is mean signed error.

| Annual growth | Holdout MAE | Holdout RMSE | Mean bias |
|---|---:|---:|---:|
| Default 1.8% | 208,483 | 214,335 | +208,483 |
| Fitted 0.5792% | 13,006 | 14,416 | +13,006 |

The fitted curve overshoots all three holdout estimates. These are related modelled grids from a single release, with potential shared assumptions across years. This is a temporal backtest, not an independent census or a real-time forecasting trial. Only population growth is fitted. Using the rate changes the selected plan from 2027 onward and keeps the 2026 population fixed. Restoring a preset resets this choice.

### Reproducible comparison

The bundled `lab-export.json` is a browser export. It uses Business as Usual with a two-hour 110 mm/h storm, a 100-credit cap, the balanced objective, seed 205026 and cascades enabled. The test selected the second ranked schedule to exercise alternative selection. Its six investments begin in 2031 and cost 98 credits. They cover forestry, solar, hospitals, water conservation, rainwater harvesting and drainage.

The same 2050 storm without investment closes 3,328 model links in both configurations. Switching on indirect service losses lowers the simulated electricity fraction from 75.9% to 62.5% and resilience from 36.6 to 33.4. This illustrates how the chosen dependency weights affect the result.

| Paired change in 2050 versus no investment | P05 | Median | P95 |
|---|---:|---:|---:|
| Resilience points | +11.93 | +27.85 | +38.48 |
| Heat in °C | −1.93 | −1.62 | −0.29 |
| Water service in percentage points | +0.13 | +42.25 | +91.64 |
| Care access in percentage points | +29.11 | +32.06 | +35.25 |

Each pair shares five independently sampled uniform inputs. The ranges are ±0.4 percentage points of annual growth, ±0.03°C of annual warming, ±18% of annual inflow, ±15% of solar yield and ±25% of storm intensity. One draw represents a full trajectory. A seeded 32-bit linear congruential generator produces the draws. Values are sorted and linearly interpolated for percentiles. Reported changes are quantiles of paired differences. These assumed ranges omit parameter correlations, changing weather sequences, observation error and model-form uncertainty. They are scenario intervals, not confidence intervals or event probabilities. Sensitivity is Pearson correlation with the selected score. It can miss nonlinear effects and interactions.

### How recommendations are made

The local planner exhaustively tests all affordable subsets at five common start years, counting the empty plan once. At 100 credits this gives 2,286 schedules. Plans are compared on resilience, water service and care access to maximise, and heat, partial annual emissions and upfront cost to minimise. A plan is dominated when another is at least as good in every objective and strictly better in one, within a 10⁻⁸ tolerance. The graph projects six objectives onto two axes.

The planner normalises each measure over affordable candidates, reverses minimisation measures and applies the displayed preference weights. Constant objectives contribute zero. The optional care constraint rejects candidates below the current plan’s 2050 access score. Ties favour lower cost, then earlier rollout. Click **Test uncertainty** for a paired comparison against the active plan. A regular uncertainty run instead compares the active plan with no investment. The planner uses deterministic multi-objective search. No generative AI service is involved, and search rankings do not optimise the uncertainty intervals.

The suggested area maximises a policy-specific need score multiplied by the square root of baseline population among land cells with road links. Signals include heat and sparse trees, development and power deficit, congestion and low bus access, care and service gaps, water stress, non-water built share, flood exposure and rural isolation. These locations are illustrative. The simulation evaluates citywide policies, so it cannot establish the benefit of constructing a facility on a selected plot.

### Added equations and limitations

- **Direct and cascading losses.** Let W be the population-weighted average of local flood depth above 0.08 m scaled by 0.42 m and clipped to 0–1. B is the closed link fraction, S the solar policy rollout. Electricity loss E = (0.48W + 0.22B)(1 − 0.32S). Transit loss T = B + (1 − B)0.30E. Pump loss P = 0.63E + 0.14T. Care loss = 0.25E + 0.20P. All are bounded fractions applied to service indicators. Water service is stored fraction × (1 − P). The score uses this adjusted value and adjusted power. Switching cascades off retains flooded roads. Utility topology, recovery times and backup generators are unknown. Direct and indirect effects can overlap.
- **Balance checks.** Each storm includes rainfall, drainage, infiltration, lake outflow and residual volume. The annual reserve accounts for overflow and unmet withdrawals at the 1.5% floor. Electricity compares generation plus opening battery with served load, closing battery and curtailment on a representative day before temporary storm losses. Numerical tests also check plume mass, rounded population totals and replay. See Validation for residuals and tolerances. These checks test implementation consistency.
- **Urban land use.** The annual fractional cellular automaton uses a synchronous four-neighbour update. Growth equals available share × population growth rate × 1.7 × (0.58 local built share + 0.42 neighbour mean) × a road factor from 0.45 to 1 × (1 − 0.36 transit rollout). Growth cannot exceed available area after subtracting existing development, initial tree cover and water. The model has no parcel market, migration or planning restrictions. Thermal colours on buildings inherit the cell estimate.
- **Air.** Wind starts at 3.2 m/s east and 0.95 m/s north. Each component is divided by one plus twice projected obstacle area per cell area, 0.45 times canopy and simulated built growth. Projected areas use bounding rectangles, reported heights, floors or assumed 5.5 m and 6.4 m industrial heights. This is directional drag without CFD, turbulence or street-canyon recirculation. Road endpoints contribute an assumed 0.045 kg/day each scaled by congestion, transit and growth, suppressed in flooded cells. Mapped industrial polygons add 0.19 kg/day each. The 65 m mixing layer uses 60 donor-cell steps of 20 seconds, 10 m²/s diffusion, open edges and a per-step removal fraction of 0.004 × (1 + tree share). Results are PM₂.₅ increments over a zero background. There is no AQI conversion or local emissions inventory.
- **Resource accounts.** Aquifer stock begins at 120 million m³ and clips to 0–200. Annual recharge potential in million m³ is (11 + 5 harvesting + 2 forestry) × the inflow factor. Pumping demand is 14% of household demand plus 20% of the reserve shortfall. This separate tank is diagnostic and does not feed water back into the reserve. Waste generation assumes 0.48 kg/person/day with 65% landfilled into an initial 6 million tonnes of capacity. Unplaced material accumulates after exhaustion. Stock changes start in 2027.
- **Emissions and expenditure.** Illustrative electricity emissions use 0.65 t CO₂e/MWh on grid energy after solar, ignoring battery provenance. Travel uses 7 km/person/day, 0.105 kg/km and up to 42% transit reduction. Construction uses 17 m² per added resident at 0.32 t/m², with no pre-baseline construction estimate. These are partial scenario accounts without verified local factors. Upkeep accrues annually at 3.5% of rolled-out investment credits. The budget covers capital only and has no rupee conversion.
- **Mobility and access.** Demand-responsive signals adjust a link’s green fraction at model junctions between 40% and 68% using demand relative to capacity. This changes annual congestion and travel costs. It is a proxy without coordinated signal phases. Network time bands use nearest mapped care and exclude waiting. A separate 30-minute sample draws 1,200 household origins by population. Travellers choose a bus with probability 0.7 × bus score, otherwise road travel, and move in one-minute steps toward a lower travel time. Bus waiting, link occupancy and delays influence routes. The sample does not represent observed trips or feed back into the annual model. Service differences between catchments cannot establish demographic discrimination.
- **Ecology and clusters.** Tree-class cells at or above 30% form patches via four-neighbour connectivity. The largest patch share measures continuity without species data. Hotspots use connected cells at or above 55/100. Components are bounded to 0–1 and weighted by heat above 30°C over 10°C (28%), depth over 0.3 m (24%), excess PM₂.₅ over 2 µg/m³ (23%) and service gap (25%). These thresholds illustrate screening choices, not regulatory limits.


## Three ways to explore

1. **Locate a familiar place.** The first view looks across Valankulam toward Coimbatore Junction. The location menu includes 15 neighbourhood centres and nine geographic landmarks. Try Race Course, Peelamedu, the airport or Singanallur Lake. Change 3D city to Satellite or Street map to compare the same location. Use the tag button for labels and the panel-edge button for a wider map.
2. **Compare 2026 with a future.** Select Planning, Compare and Pin A to 2026. Move the timeline to 2050 and choose Sustainable Development for B. The views share a camera. In Planning, mint lines mark historical wards and amber marks hypothetical growth on mapped footprints. Return to 3D city to see solar roofs and street planting. In Data, choose Urban expansion for the estimated change in built-up share in percentage points.
3. **Test one decision.** Choose Business as Usual, move to 2050, set the base storm to 110 mm/h in Scenarios and select Show flood depth. This example closes 3,328 model links. Enable Drainage upgrades with a 2027 start in Policies. The same storm closes 2,118 links. These are counts in a simplified network, not predictions of individual street closures. Select a preset again to reset custom policies and storm intensity.

Drag to orbit, right-drag to pan and scroll or pinch to zoom. The lower-left camera menu includes overhead map, orbit, flyover and street modes. Street view starts near a mapped main road. W, A, S and D move the camera. It can pass through objects. The north arrow resets orientation. The frame button returns to the opening view. Select a visible building to see its footprint area, height source and hypothetical addition. Hover over a layer to read a cell. For a clear overhead result, select the Map camera and raise layer opacity.

The year slider supports arrow keys. Space toggles playback with the page body focused. Graphics settings include quality, speed and device performance. Lower quality reduces loading distances. Lighting presets change the appearance of the scene. Storm intensity is controlled separately.

## Interpreting the map

The 2026 reference area is a 20 × 20 km square centred at 11.020° N, 76.980° E. The underlying data spans several years. A local approximation converts WGS84 longitude and latitude differences to east and south metres using 109,280 and 110,620 m per degree respectively. The display subtracts 400 m from elevations internally. The background terrain extends to 45 km on each side of the centre. Model outputs cover the central square only.

The 80 × 80 model grid has 250 m cells. The 15 place summaries assign each cell to the nearest named centre. These catchments differ from administrative wards. Aggregation and texture interpolation cannot increase the underlying measurement resolution. Map colours clip at the legend limits. The reading under the pointer gives the cell value. Dates, units and uncertainty appear in Layers and Sources.

### Data inventory and credits

- **Roads, rail, waterways, airport surfaces, labels and services** come from © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/). The local extract uses 99 zoom-14 vector tiles from the 14 December 2026 build. It includes 67,556 line parts, 148 water polygon parts and 157 road labels. Tile boundaries split features. Small features may be absent. Road and stream widths are approximations. This package uses the tile extract without querying Overpass at runtime.
- **Buildings** come from [Overture Maps Foundation, 16 December 2026](https://stac.overturemaps.org/2026-12-16.0/buildings/building/collection.json), partitions 00280 and 00281. See [Overture attribution](https://docs.overturemaps.org/attribution/) for contributing sources including OpenStreetMap, Microsoft and Google Open Buildings. The extract contains 386,118 polygons. Coordinates were rounded to 0.2 m for packing. This precision does not establish survey accuracy. Coverage is incomplete, especially along the northern edge. Parts can represent the same building. Of these polygons, 560 have a height attribute and 90 additional polygons have floor counts. Attributes may themselves be estimates. Other heights use area, class and local population, with 3.2 m per floor. Façades, roof details, lamps, individual trees and vehicle positions are illustrative.
- **Satellite and land cover** use [ESA WorldCover 2021 v200](https://doi.org/10.5281/zenodo.7254221) and the [Sentinel-2 RGB and near-infrared composite](https://esa-worldcover.org/en/data-access), both about 10 m per pixel. © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). RGB has been resampled, contrast adjusted and JPEG compressed. NDVI averages the ratio of near-infrared minus red to their sum. Classes 10, 50 and 80 supply tree, built and permanent-water fractions. Tree-class area is a canopy proxy. Mapped shorelines and older raster pixels can differ.
- **Elevation** uses [Copernicus GLO-30](https://doi.org/10.5270/ESA-c5d3d65), a roughly 30 m surface model from the 2010–2015 acquisition period. It includes roofs and trees. The core has been smoothed and sampled every 25 m, with 150 m sampling outside it. Terrain view uses 20 m contour spacing. The elevation data layer samples cell centres. Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
- **Population** uses [WorldPop, University of Southampton, India R2025A v1](https://data.worldpop.org/GIS/Population/Global_2015_2030/R2025A/2026/IND/v1/1km_ua/constrained/), 2026 UN-adjusted constrained estimates, posted August 2025, nominal 1 km, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Fractional pixel overlap distributes about 19.3 lakh people among cells. Missing pixels contribute zero. GHSL is not included. For historical context, the [Coimbatore Corporation Citizen’s Charter, p. 15](https://www.ccmc.gov.in/img/upload/CitizensCharterEnglish1.pdf#page=15) lists 1,584,719 people in 257.04 km² in 2011. Those boundaries differ from the model square. Direct growth comparisons would be misleading.
- **Planning** shows the 100 historical ward outlines in [DataMeet Municipal Spatial Data, Cbe2011Wards](https://github.com/datameet/Municipal_Spatial_Data/tree/master/Coimbatore), reprojected and rounded to metres under [CC BY-SA 2.5 India](https://creativecommons.org/licenses/by-sa/2.5/in/). Current legal boundaries are unverified. The [December 2024 CMRL Metro Digest](https://chennaimetrorail.org/wp-content/uploads/2023/12/December-2024-Newsletter-1.pdf) documents two proposed corridors. The exhibit records the proposal as historical context. It draws no unverified alignment and makes no claim about current approval or construction.

The processed OSM and Overture databases are available in the source archive under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Maintain attribution and the applicable share-alike terms when redistributing. Separate raster and ward sources retain the notices above.

## What the scenarios calculate

These are deterministic teaching experiments with high uncertainty. There is no independent local calibration, statistical confidence interval or operational validation. Do not use the model to decide flood safety, utility supply, medical capacity or building approvals. **AQI is unavailable** because no verified air-quality observations are installed. Traffic does not determine AQI.

- **Growth and housing** use 1.8% annual population growth, or 2.2% in Resource Stress. Population retains the source distribution. The model converts the growth fraction to construction pressure, with an additional transit-related densification term. Built share increases most in partly developed cells, with less expansion into tree and water classes. The 3D view illustrates infill as added height on eligible existing footprints. It does not invent future lots, road alignments or approved projects.
- **Water** starts at 74% storage. Daily household demand starts at 115 litres per resident. Conservation can reduce demand by 16%. Rainfall, harvesting and losses change an assumed regional reserve. Capacity scales at 15 million m³ per 184,000 baseline residents. The displayed depth is 12 m times the square root of the stored fraction. Actual lake outlines stay fixed because basin surveys are unavailable.
- **Heat and energy** combine a 31.8°C reference, annual warming of 0.052°C or 0.115°C under stress, built share, trees, surface water and regional storage. Heat is a proxy without thermal observations. The summary weights cells by population and tree cover by area. Daily household electricity starts at 3.25 kWh per person plus 0.245 kWh per degree above 31°C. A background load is added. Solar output assumes 20.5% efficiency and daily sunlight of 5.2 kWh/m². Battery accounting uses representative days.
- **Storm and roads** use 24 five-minute steps on 6,400 cells. A cell loses rainfall to infiltration and drainage, then sends water to each lower neighbour up to 22% of available depth or 9% of the surface difference, whichever is smaller. Water reaching lake cells leaves the model. A depth of 0.24 m at either end closes a model link. Red blocks mark exposed road cells. The overlay shows simulated metres above the terrain. It cannot resolve a particular building, underpass or drain.
- **Access and traffic** use a simplified graph of 9,793 links between cells crossed by mapped roads and 364 care, 196 school and 228 bus point records. Coverage and duplicates affect the results. Least-time paths respond to flooding and demand. Access percentages are scores, not observed shares of residents served. Traffic uses assumed capacities and speeds. Vehicles follow selected road segments for illustration. The separate 120-day fictional outbreak exercise uses no patient records.
- **Resilience** weights storage 22%, power supply 20%, heat margin 18%, service access 20%, tree cover 10% and open links 10%. A cell score also reflects local access and canopy. Under Policies, Find a plan checks 458 combinations within 100 fictional credits and compares the selected 2050 outcome. Replacing the plan applies a shared start date and a four-year rollout. Presets can change several assumptions together.

## Source archive

The application already contains its runtime dependencies. These steps are only for editing and rebuilding. With a current Node.js installation, run the following from the extracted `source` directory. Installing development dependencies may require internet access. The build reuses the included data without fetching maps.

```sh
npm ci
npm run build
npm test
npm run browser
npm run graphics
npm run layout
node geo-test.mjs
npm run replay
npm run lab
bash mac-test.sh
bash build-mac.sh
```

Builds write to the sibling `outputs` folder. Browser tests use an installed Chrome with Playwright in offline mode. The Mac build needs the Swift toolchain and macOS SDK. Three.js, fflate, Inter and Lucide notices are embedded in the HTML and included in `licenses`.

`world.js` handles WebGL rendering, tile selection, picking, cameras, lighting and data overlays. The renderer progressively decodes 500 m tiles across four detail levels, batches geometry, instances repeated objects and adapts resolution. `look.js` contains the sky, water, building and terrain shaders and the bilingual sign texture. `streets.js` builds instanced vehicles, trees, street lights and road materials. `engine.mjs` computes annual states, storm flow and transport. `optimizer.js` runs in a local Web Worker. `app.js` connects the interface, comparisons and exports. `notes.js` supplies the in-app source notes.

The Decision lab uses `research.mjs` for statistics and policy search, `research-worker.js` for background jobs, `spatial.mjs` for diagnostics and `lab.js` for controls. Run `node replay.mjs path/to/research.json` with a recent Node.js release (22.12+ or 24) from the source directory to check another export. The replay requires no npm installation. It recomputes annual outcomes, the benchmark, spatial summary, schedules and paired outcomes with small numerical tolerances. The browser lab test replaces its local `lab-export.json` example with a new test run.

The processed inputs are `history.json`, `form.json`, `footprints.json`, `lines.json`, `roadlabels.json`, `terrain.json`, `stats.json` and `wards.json`. The optional `geo` folder documents how the source extracts were transformed. Its Python scripts expect original raster, vector and clipped GeoParquet files that are not required for the build and are not bundled. Run `node make-form.mjs` in the extracted source folder to regenerate the projected obstacle summaries. The historical extraction script `geo/history.py` downloads the WorldPop reference grids only if you explicitly run it from the geo folder with Python, NumPy and Rasterio available. For the binary layout and coordinate conversion see `pack.py` and `prep.py`. The archive includes SHA-256 checksums for the processed data.
