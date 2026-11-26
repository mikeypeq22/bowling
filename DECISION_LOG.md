# v1.12 Design decisions

- The card is ordered as cause and effect: stars (earned) → mastery (bought, capped by stars) → equipment (every 5th level). Each step has a number so the relationship reads at a glance.
- Every reward shown to the player is a real, exact effect. No label-only rewards.
- Equipment pieces get distinct effects that match their names, because the flat +5% made them invisible. The per-level gain dropped from 2% to 1.5% to keep the late game close to v1.11.
- "Price tolerance" pieces only soften the penalty for prices up to 15% above the default; they never raise demand at the default price.
- Star lookups for in-game effects are cached per game hour (WeakMap, not saved) because pieces and stars are checked on every sale.

