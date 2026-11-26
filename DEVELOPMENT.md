# v1.12 Development Notes

**engine.js** — `DEPARTMENT_REWARDS` now lists exact star effects; `PIECE_EFFECTS[dept][0..4]` the equipment effects; `MASTERY_LEVEL_TEXT` the per-level effect. Helpers: `piece(s,id,n)` (level ≥ 5n), `star(s,id,n)` via `starsOf` (ratings cached per game hour in a WeakMap), `trafficBoost` (multiplies `chanceOfArrival`), `comfortHappiness`, `orderBoost`, `priceTolerance`, `laneFareBonus`, `arcadeCap`, `fittingCost`, `competitionBonus`. `departmentBenefit` = per-sale $ adds, lane wear reduction, patience. `masteryMult` = 1 + 1.5% × level (lanes 1%). `starGuide(s,id)` returns what earns a department's stars (`mode:'any'` one star per item, `mode:'count'` for Comfort/Style).

**app.js** — `deptCard` (three steps), `HOW_STARS`, `masteryNow`, `nextStarHint`; Goals → Ratings tiles show the next star and its reward. **theme.css** — "v1.12 Department card" section.

---

