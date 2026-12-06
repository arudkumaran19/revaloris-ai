# Deterministic Matching Specification

Canonical matching specification owned by **Founder 2** (`backend/app/services/matching_service.py`). AI agents may invoke matching via backend services and explain stored outputs, but must **never** compute scores in prompts or LLMs.

---

## 1. Overall Formula and Weights

$$M = 0.30P + 0.25Q + 0.15V + 0.10L + 0.15E + 0.05S$$

| Dimension | Symbol | Weight | Range |
|---|---|---:|---|
| Process compatibility | `P` | 0.30 (30%) | 0–100 |
| Quality compatibility | `Q` | 0.25 (25%) | 0–100 |
| Quantity compatibility | `V` | 0.15 (15%) | 0–100 |
| Logistics compatibility | `L` | 0.10 (10%) | 0–100 |
| Economics compatibility | `E` | 0.15 (15%) | 0–100 |
| Supply consistency | `S` | 0.05 (5%) | 0–100 |

All weights match `knowledge/compatibility_rules.json` and `contracts/match-response.schema.json`. Weighted score `M` is rounded to 2 decimal places (`0.00` to `100.00`). When `eligibility == "INELIGIBLE"`, `score` is reported as `0.00`.

---

## 2. Hard Eligibility Gates (Evaluated First)

A high weighted score must **never** override a failed mandatory gate. Evaluate gates before ranking:

1. **Listing & Business Status Gate:** Passport must have `listing_status == "PUBLISHED"` and owning supplier business must be `ACTIVE`. (Otherwise excluded / `INELIGIBLE`).
2. **Restricted Material Gate:** Any material flagged as hazardous, medical, radioactive, controlled chemical, or outside active `material_categories` is `INELIGIBLE`.
3. **Category Compatibility Gate:** Passport `category_id` must match the buyer requirement's `category_id` (or an explicitly approved parent/child mapping). Otherwise `INELIGIBLE`.
4. **Unit Compatibility Gate:** Passport `quantity_unit` and requirement `quantity_unit` must be convertible within the same physical family (mass `KG`/`TONNE`, volume `LITER`/`CUBIC_METER`, or discrete `UNIT`). Otherwise `INELIGIBLE`.
5. **Mandatory Specification / Contamination Gate:** If a buyer specifies a hard min/max property bound or contamination constraint and a known attribute fails that bound, the match is `INELIGIBLE`.
6. **Zero/Impossible Supply Gate:** If normalized `available_quantity <= 0` or cannot satisfy minimum viable batch (when specified), `INELIGIBLE`.

### Missing-Data & `PROVISIONAL` Rule
If no mandatory gate **fails**, check every critical required specification (`required_attributes` with `critical = true`, required contamination declaration, or `required_evidence` in `buyer_requirements.specifications`):
- If **any** critical attribute is missing, `UNVERIFIED`, or `AI_EXTRACTED`/`SUPPLIER_DECLARED` where `LAB_VERIFIED` is required by the buyer:
  - Set `eligibility = "PROVISIONAL"`.
  - Append specific human-readable gaps to `missing_information` (e.g., `"Laboratory moisture verification"`).
  - Never treat a missing critical attribute as a passed check.
- Only when all mandatory gates pass AND all required critical attributes/evidence are satisfied is `eligibility = "ELIGIBLE"`.

---

## 3. Unit Normalization

Before computing `V` and `E`, normalize comparable units deterministically:
- Mass: `1 TONNE = 1000 KG` (canonical unit: `KG`).
- Volume: `1 CUBIC_METER = 1000 LITER` (canonical unit: `LITER`).
- Discrete: `UNIT` (no cross-family conversion).
- Cross-family conversions (e.g., `KG` ↔ `LITER`) are not guessed from LLM density assumptions; require explicit density attribute or fail unit gate.

---

## 4. Sub-Dimension Scoring (Proposed MVP Heuristics)

*Note: Individual dimension formulas below are deterministic MVP heuristics calibrated for Sri Lankan B2B circular prototyping and should be tuned with real buyer feedback post-MVP.*

### 4.1 Process Compatibility (`P`, 30%)
Evaluates alignment between material category/source process and the buyer's `intended_application`:
- `100`: Category matches and a curated `application_profiles` record (or explicitly matching category + process rule) supports the intended application.
- `60`: Category matches and intended application is free-text / unprofiled in curated knowledge (adds note to `missing_information`).
- `0`: Incompatible (`INELIGIBLE` gate triggers).

### 4.2 Quality Compatibility (`Q`, 25%)
Evaluates each required attribute in `buyer_requirements.specifications.required_attributes`:
- Attribute within `[min, max]` and `LAB_VERIFIED` or `TRANSACTION_VALIDATED`: `100` for that attribute.
- Attribute within `[min, max]` and `SUPPLIER_DECLARED` or `EVIDENCE_ATTACHED`: `70` for that attribute (provisional penalty reflecting unverified status).
- Attribute missing or `UNVERIFIED` (including unconfirmed `AI_EXTRACTED`): `30` for that attribute (and triggers `PROVISIONAL` if critical).
- Average across required attributes (`100` if no attribute constraints are specified). If any critical attribute violates `[min, max]`, gate returns `INELIGIBLE`.

### 4.3 Quantity Compatibility (`V`, 15%)
For normalized supplier available quantity $A$ and buyer required quantity $R$ ($R > 0$) over the aligned period:
$$V = \min\left(100,\ \frac{A}{R} \times 100\right)$$

### 4.4 Logistics Compatibility (`L`, 10%) — Sri Lanka District Heuristic
Because MVP records store `district` text without geocoded coordinates:
- `100`: Same Sri Lankan `district` (`passport.district == requirement.preferred_district`).
- `75`: Different district within the same Sri Lankan province (deterministic province lookup map).
- `45`: Adjacent province.
- `25`: Non-adjacent province (cross-island transport).
- `50`: Buyer did not specify `preferred_district` (`NULL`).

### 4.5 Economics Compatibility (`E`, 15%)
When both supplier `unit_price` ($C_m$, normalized to buyer's unit and same currency) and buyer `budget_per_unit` ($B > 0$) are present:
- If $C_m \le B$: $E = 100$ (or scaled $80$–$100$ based on headroom, e.g., $\min(100, 80 + 20 \cdot (1 - C_m / B))$).
- If $B < C_m \le 1.25 B$: $E = \max(0, 80 \cdot (1 - (C_m - B) / (0.25 B)))$.
- If $C_m > 1.25 B$: $E = 0$.
- If either `unit_price` or `budget_per_unit` is `NULL` (or currencies differ without configured rate): $E = 50$ (neutral) and add `"Pricing or budget details incomplete"` to `missing_information`.

### 4.6 Supply Consistency (`S`, 5%)
Maps `material_passports.availability_frequency` against `buyer_requirements.availability_frequency`:
- `100`: Exact match or supplier frequency is more continuous than buyer requirement (e.g., `CONTINUOUS`/`DAILY` for `WEEKLY`/`MONTHLY`).
- `75`: Slightly less frequent but batch-compatible (e.g., `WEEKLY` for `DAILY` with storage buffer, or `SEASONAL` when buyer allows `ONE_OFF`).
- `40`: `ONE_OFF` supply for recurring (`DAILY`/`WEEKLY`/`MONTHLY`) requirement.
- `70`: Buyer `availability_frequency` is `NULL`.

---

## 5. Ranking, Thresholds, and Explanations
- Return `ELIGIBLE` matches ordered by `score` descending, followed by `PROVISIONAL` matches ordered by `score` descending (optionally include `INELIGIBLE` only when caller requests diagnostic view, with `score = 0.00` and failed gate reason in `missing_information`).
- No arbitrary score threshold hides an `ELIGIBLE` match; UI displays `ELIGIBLE` vs `PROVISIONAL` badges clearly.
- `POST /api/v1/matches/{id}/explain` may use Gemini to summarize the deterministic `breakdown` and `missing_information` in plain language, without altering `score` or `eligibility`.

## 6. Proposed Implementation Assumptions (Founder/Team Approval Pending)

The following implementation choices are proposals, not approved business rules. They must remain isolated in testable functions and must not be described as established product policy until reviewed:

- **Economics:** `E = 100` when supplier price is at or below buyer budget; otherwise `E = max(0, min(100, budget / supplier_price * 100))`. Use no conventional-cost fallback because this specification does not define one. Missing price, missing budget, or unconfigured currency conversion uses the documented neutral `50` and records the missing input; any of these missing inputs makes the match provisional.
- **Unavailable dimensions:** Preserve the six documented weights. A dimension with no documented fallback uses neutral `50`, records its missing input, and is provisional when that input materially affects compatibility. A neutral score is not evidence of compatibility or verification.
- **Frequency comparison:** Convert daily and weekly recurring amounts to a 30-day window (`×30` and `×30/7`); monthly amounts are already per window. One-off quantities remain a single delivery. Continuous or seasonal quantities are unavailable unless their applicable 30-day capacity/season can be established; current passport/requirement models do not carry that period/calendar detail, so such cases remain provisional. Free-text `storage_conditions` does not prove a storage buffer; the weekly-supply/daily-demand fallback remains unavailable without structured buffer evidence.
- **Application profiles:** Exact normalized category/material/application matches only. `ESTABLISHED_REFERENCE` with source IDs resolving to curated sources may score `100`; candidate, pending, rejected, unresolved-source, and absent profiles are not established compatibility and use the documented unprofiled score (`60`) with missing information and provisional eligibility.
- **Profile completeness/source precedence:** Database application profiles override the JSON profile with the same normalized key. Multiple profiles with one normalized key are treated as unresolved (`60`, provisional). A single established profile scores `100` only when its required properties have non-AI evidence and its processing requirements and limitations need no manual confirmation; otherwise it uses `60` and remains provisional.
- **Hazard classification:** No approved hazard reference is currently present. The engine does not infer a material is safe; absent an approved classification source, it records that dependency and returns provisional eligibility. No external classification source is introduced.
- **District logistics:** The implementation uses a deterministic Sri Lankan district-to-province and province-adjacency lookup. Its coverage and adjacency data require founder review.
- **History:** Each matching execution gets an internal `matching_run_id`; the value is not added to the public response. A later execution inserts new snapshots instead of updating earlier rows.
