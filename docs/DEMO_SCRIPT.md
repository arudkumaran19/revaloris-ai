# REVALORIS Judging Demo

Use synthetic demo data and clearly label it as simulated.

To populate the idempotent synthetic database fixture matching this walkthrough after running migrations:

```bash
cd backend && uv run python scripts/seed_demo.py
```

## Scenario
Supplier: fictional rice mill in Anuradhapura.
Material: rice husk, 500 kg/week, supplier-declared properties.
Buyer: fictional biomass processor.
Laboratory: fictional testing provider with demo test results.

## 3-minute sequence
0:00–0:25 Problem: by-products and procurement needs are disconnected.
0:25–0:45 Introduce REVALORIS.
0:45–1:15 Supplier enters natural language; Gemini creates a draft passport.
1:15–1:45 Application knowledge and deterministic match with score breakdown.
1:45–2:10 Lab workspace records a demo test result and evidence status.
2:10–2:35 Value calculator shows assumptions and equivalent unit.
2:35–2:50 Show organisation access controls and provenance.
2:50–3:00 Close: discover, qualify, match and create value.

Never claim demo lab results are real, that a potential match guarantees process suitability, or that estimated diversion equals verified environmental impact.
