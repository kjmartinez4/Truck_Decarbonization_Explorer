# Website check against the Python results (rev12)

Data file: data/results.json built 2026-12-29 from run rev12 (batchY_runs_fixt3co_rev12; prices fuel_prices_2024usd_h2us_bnh3_cng_nomarkup{,_2025}_nh3fix_efuel.csv), 2025-2050 (111936 records).

## TA-TCO bars vs Python, method "rows"

Paper aggregation (cheapest range per powertrain, component medians over pathways and program cases, low/high price bars) applied to the run's stored rows.

1008 bars x 12 numbers (12096 values) for scenarios S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S3, S4, S1, S2; weight-out and cube-out; combined, No Program and Program Success.
Largest difference: 5.1e-8 $/ton-mi; of a total, 0.00000%. Same design range in 1008 of 1008 bars. Tolerance 0.000001 $/ton-mi or 0.00001 of the value (the data file is rounded). **PASS**

| Scenario | values | max rel. diff beyond rounding |
|---|---|---|
| S1 | 1008 | 0.00e+0 |
| S2 | 1008 | 0.00e+0 |
| S3 | 1008 | 0.00e+0 |
| S4 | 1008 | 0.00e+0 |
| S5 | 1008 | 0.00e+0 |
| S6 | 1008 | 0.00e+0 |
| S7 | 1008 | 0.00e+0 |
| S8 | 1008 | 0.00e+0 |
| S9 | 1008 | 0.00e+0 |
| S10 | 1008 | 0.00e+0 |
| S11 | 504 | 0.00e+0 |
| S12 | 504 | 0.00e+0 |
| S13 | 504 | 0.00e+0 |
| S14 | 504 | 0.00e+0 |

## Cradle-to-grave GHG vs Python (fig_lifecycle_ghg.py aggregation, full payload, medium price case)

476 powertrain-pathway bars over 14 scenarios (2380 values: WTW, vehicle cycle, total, min, max).
Largest difference: 2.4e-5 g CO2e/ton-mi. **PASS**

## Cradle-to-grave GHG vs Python (fig_lifecycle_ghg.py aggregation, full payload, low price case)

476 powertrain-pathway bars over 14 scenarios (2380 values: WTW, vehicle cycle, total, min, max).
Largest difference: 2.4e-5 g CO2e/ton-mi. **PASS**

## Cradle-to-grave GHG vs Python (fig_lifecycle_ghg.py aggregation, full payload, high price case)

476 powertrain-pathway bars over 14 scenarios (2380 values: WTW, vehicle cycle, total, min, max).
Largest difference: 2.4e-5 g CO2e/ton-mi. **PASS**
