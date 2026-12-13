# Sight correction worked examples

These compact examples document the full correction ledger from sextant altitude (Hs) through apparent altitude (Ha) to observed altitude (Ho). Values are fixed analytic examples for regression testing, not copied reference tables.

All angular corrections are in arcminutes. Pressure and temperature are 1010 hPa and 10°C unless otherwise stated. The refraction value is the application's explicitly labelled empirical approximation.

## Example 1 — Moon, lower limb, US convention

### Inputs

| Input | Value |
|---|---:|
| Hs | 35° 00.0′ |
| Index correction | +1.200′ |
| Height of eye | 9 m |
| Horizontal parallax | 57.500′ |
| Geocentric semidiameter | 15.700′ |
| Limb | Lower |
| Convention | US |

### Reduction

| Step | Correction |
|---|---:|
| Index correction | +1.200000′ |
| Dip | −5.280000′ |
| **Ha** | **34.932000°** |
| Refraction | −1.421914′ |
| Parallax in altitude | +47.139631′ |
| Lower-limb semidiameter | +15.700000′ |
| Lunar semidiameter augmentation | +0.153318′ |
| **Total correction** | **+57.491035′** |
| **Ho** | **35.958183917°** |

The US path includes geometric lunar augmentation as a separate signed component. The augmentation is not folded into the supplied geocentric semidiameter.

## Example 2 — Same Moon observation, UK convention

Use the same Hs, index correction, eye height, HP and atmosphere. The UK lunar semidiameter input is 15.663′, derived from the selected HP using the application's UK relation.

| Step | Correction |
|---|---:|
| Index correction | +1.200000′ |
| Dip | −5.280000′ |
| **Ha** | **34.932000°** |
| Refraction | −1.421914′ |
| Parallax in altitude | +47.139631′ |
| UK lower-limb semidiameter | +15.663000′ |
| US lunar augmentation | Not applied |
| **Total correction** | **+57.300717′** |
| **Ho** | **35.955011947°** |

The two convention paths are deliberately separate. Do not add the US geometric augmentation to the UK lunar semidiameter workflow.

## Example 3 — Venus, centre, UK convention

### Inputs

| Input | Value |
|---|---:|
| Hs | 42° 00.0′ |
| Index correction | −0.800′ |
| Height of eye | 8 m |
| Horizontal parallax | 0.500′ |
| Limb | Centre |
| Planet parallax applicability | Yes |
| Convention | UK |

### Reduction

| Step | Correction |
|---|---:|
| Index correction | −0.800000′ |
| Dip | −4.978032′ |
| **Ha** | **41.903699471°** |
| Refraction | −1.108215′ |
| Parallax in altitude | +0.372134′ |
| Semidiameter | 0.000000′ |
| **Main correction (Ha → Ho)** | **−0.736081′** |
| **Total correction** | **−6.514113′** |
| **Ho** | **41.891431453°** |

Planet observations use the centre of light in this workflow. No planetary semidiameter or phase correction is inferred here; any applicable correction must be supplied explicitly as an additional correction.

## Validation boundary

These examples validate the arithmetic and correction-ledger integration for the stated inputs. They do not certify every ephemeris epoch, atmospheric condition, limb observation, or operational navigation result. Computed refraction remains an approximation and should be checked against the applicable operational reference before use.
