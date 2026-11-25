# REVALORIS
## Product Requirements Document (PRD) and Engineering Blueprint

**Version:** 1.0  
**Product status:** Final proposed MVP specification  
**Competition:** DevFest AI Kasthiram 2026  
**Recommended track:** Track 2 – Sustainability  
**Brand:** REVALORIS  
**Tagline:** Turn Resources Into Opportunities.  
**Development period:** 15 days  
**Team:** Three founders  
**Initial geography:** Sri Lanka  
**Business model:** B2B circular economy marketplace

---

# 1. Executive Summary

REVALORIS is an AI-powered circular economy marketplace that connects businesses generating agricultural and industrial by-products with businesses that can potentially reuse those materials.

The platform enables suppliers to publish structured material listings, buyers to discover alternative raw materials, laboratories to provide technical evidence, and administrators to maintain marketplace integrity.

Its central innovation is a material intelligence and matching system that evaluates potential applications and supplier-buyer compatibility using structured material properties, documented processing requirements, commercial constraints and verification evidence.

REVALORIS combines:

1. Digital Material Passports.
2. AI-powered Material Intelligence.
3. Industrial Application Discovery.
4. Intelligent Supplier-Buyer Matching.
5. Circular Value and Cost Analysis.
6. Laboratory Verification.
7. Material Exchange Workflows.
8. Sustainability and Resource Recovery Analytics.

## 1.1 Problem statement

Agricultural and industrial businesses generate by-products that may have economic value to other organisations.

However, suppliers and buyers frequently lack a common system to:

- Identify available materials.
- Describe material characteristics.
- Discover potential industrial applications.
- Find compatible business partners.
- Compare technical requirements.
- Verify material quality.
- Evaluate transportation and processing costs.
- Record material exchanges and resource recovery.

This can result in avoidable disposal, inefficient procurement and missed opportunities for industrial collaboration.

## 1.2 Proposed solution

REVALORIS creates a structured marketplace supported by AI.

Suppliers publish material passports. Buyers register input requirements. The platform evaluates potential compatibility and produces explainable recommendations. Laboratories attach independent test evidence. Businesses communicate, evaluate samples and record exchanges.

## 1.3 Product vision

Become a trusted circular materials intelligence network connecting agricultural, industrial and manufacturing ecosystems.

## 1.4 Product objectives

| Objective | MVP success indicator |
|---|---|
| Simplify material registration | Draft passport created in under five minutes |
| Enable material discovery | Buyers can search by material, category and properties |
| Improve matching | Ranked matches with explanations |
| Improve trust | Attribute-level evidence and verification status |
| Enable exchange | Complete supplier-buyer enquiry workflow |
| Support circularity | Record confirmed material exchange quantities |
| Demonstrate AI innovation | Gemini-powered material extraction and application discovery |

Targets are prototype goals, not measured performance claims.

---

# 2. Target Users and Roles

## 2.1 Supplier

Businesses that generate agricultural or industrial by-products.

Examples:
- Rice mills.
- Coconut processors.
- Food manufacturers.
- Fruit processing businesses.
- Textile manufacturers.
- Wood processing businesses.
- Industrial manufacturing facilities.

Capabilities:
- Register business.
- Create material passports.
- Publish listings.
- Attach material evidence.
- Review matches.
- Receive buyer enquiries.
- Manage sample requests.
- Record completed exchanges.

## 2.2 Buyer

Businesses looking for alternative production materials.

Examples:
- Biomass operators.
- Compost manufacturers.
- Packaging manufacturers.
- Fertilizer producers.
- Construction material manufacturers.
- Industrial raw material processors.

Capabilities:
- Register business.
- Publish buyer requirements.
- Search material listings.
- Compare suppliers.
- Review technical evidence.
- Submit enquiries.
- Request samples.
- Record material exchanges.

## 2.3 Laboratory or Technical Verifier

Organisations that provide relevant testing and technical verification.

Capabilities:
- Register laboratory profile.
- Define testing capabilities.
- Receive verification requests.
- Record test results.
- Attach original reports.
- Identify methods, units and dates.
- Update verification status.

Laboratory verification must be limited to the laboratory's actual competence and applicable accreditation scope.

## 2.4 Administrator

Capabilities:
- Verify businesses.
- Manage users.
- Manage material categories.
- Approve laboratory profiles.
- Review reports.
- Suspend misleading listings.
- Monitor audit events.
- Manage knowledge-base records.
- Review platform analytics.

---

# 3. Product Scope

## 3.1 Material coverage

The long-term platform supports agricultural and industrial by-products.

### Agricultural and agro-food materials

- Rice husk.
- Rice bran.
- Coconut husk and coir residues.
- Coconut shells.
- Fruit peels.
- Vegetable processing residues.
- Sugarcane bagasse.
- Banana pseudostems.
- Tea processing residues.
- Coffee processing residues.
- Other eligible crop-processing by-products.

### Industrial materials

- Sawdust and wood residues.
- Textile offcuts.
- Paper and cardboard production residues.
- Selected non-hazardous manufacturing residues.
- Suitable mineral or construction processing by-products.
- Reusable production offcuts.

All materials require category-specific acceptance criteria.

Hazardous waste, controlled chemicals, medical waste, radioactive materials and other restricted materials are outside the initial marketplace scope.

## 3.2 MVP material examples

Demonstrate four material profiles:

1. Rice husk.
2. Coconut husk/coir residue.
3. Pineapple peels.
4. Sawdust.

These represent different material properties, industries and potential applications.

The platform must allow new categories to be added without changing the database schema.

## 3.3 In-scope MVP features

- Authentication and role-based access.
- Business registration and verification.
- Supplier material listings.
- Buyer material requirements.
- Digital material passports.
- AI-assisted attribute extraction.
- Curated application knowledge.
- Deterministic compatibility matching.
- Match explanations.
- Circular value calculator.
- Laboratory verification workflow.
- Enquiry and sample workflow.
- Admin dashboard.
- Basic sustainability analytics.

## 3.4 Out-of-scope MVP features

- Live financial settlement.
- Escrow.
- Vehicle dispatch.
- Nationwide logistics optimisation.
- Automatic laboratory certification.
- Carbon-credit issuance.
- Blockchain.
- Autonomous regulatory approval.
- Full ERP integrations.
- Hazardous-material trading.
- AI-based chemical safety certification.

---

# 4. Core Functional Requirements

## FR-01: Authentication and authorisation

Support four roles:

- SUPPLIER
- BUYER
- LABORATORY
- ADMIN

Requirements:
- Secure authentication.
- Organisation membership.
- Role-based access.
- Business-level resource isolation.
- Account suspension.
- Server-side permission validation.

## FR-02: Business registration

Capture:
- Legal business name.
- Business registration identifier, where applicable.
- Industry category.
- Business address.
- District.
- Contact email.
- Contact number.
- Responsible representative.
- Business roles (`SUPPLIER`, `BUYER`, `LABORATORY`).
- Supporting registration documents.

Unverified (`PENDING_VERIFICATION`) businesses may create private drafts (`DRAFT` passports or `DRAFT` requirements) but cannot publish public commercial listings, publish active buyer requirements, or submit commercial enquiries until approved (`ACTIVE`) by an Administrator.

## FR-03: Digital Material Passport

Each material passport must include:

- Material identity.
- Material category.
- Source process.
- Description.
- Quantity.
- Unit.
- Availability frequency.
- Location.
- Storage conditions.
- Physical characteristics.
- Quality attributes.
- Contamination information.
- Evidence.
- Verification status.

Each measured attribute must preserve its value, unit, source, date, method and verification status.

## FR-04: AI Material Intelligence

Gemini assists users by:

- Extracting attributes from descriptions.
- Suggesting material classifications.
- Normalising terminology.
- Identifying missing information.
- Producing editable draft passports.
- Discovering documented potential applications.
- Explaining processing requirements.

AI output must be validated before database publication.

## FR-05: Buyer Requirements

Buyers can specify:

- Material category.
- Intended application.
- Quantity.
- Required unit.
- Minimum and maximum acceptable properties.
- Contamination constraints.
- Required availability frequency.
- Preferred geographic area.
- Maximum procurement cost.
- Required evidence.

Requirements must support category-specific attributes.

## FR-06: Application Discovery

The system retrieves potential applications from a curated knowledge base (`knowledge/application_profiles.json` and `application_profiles`).

Every application record contains:
- `id` and `category_code` (matching `knowledge/material_categories.json`).
- `material` and `application` (potential use).
- `required_properties`.
- `processing_requirements`.
- `limitations`.
- `source_ids` (resolving to `knowledge/sources.json`).
- `source_date`.
- `validation_status` (`PENDING_SOURCE_VERIFICATION`, `CANDIDATE_WITH_SOURCES`, `ESTABLISHED_REFERENCE`, `REJECTED`).

The AI may explain documented applications that have verified `source_ids`, but must not surface unverified profiles as grounded recommendations or invent scientific evidence.

## FR-07: Intelligent Matching

The engine must:

1. Identify candidate material listings.
2. Apply hard eligibility conditions.
3. Compare required properties.
4. Evaluate quantity compatibility.
5. Estimate geographic and logistics compatibility.
6. Evaluate commercial compatibility.
7. Calculate a weighted score.
8. Generate an explanation.
9. Highlight missing evidence.

## FR-08: Laboratory Verification

Laboratories can:
- Define their testing capabilities.
- Receive assigned verification requests.
- Record sample receipt.
- Enter measurements.
- Attach reports.
- Specify testing methods.
- Submit results.

Verification is attribute-specific. One successful laboratory test does not automatically certify an entire material for every application.

## FR-09: Marketplace Enquiries

Support:
- Buyer enquiry.
- Supplier response.
- Proposed quantity.
- Proposed price.
- Sample request.
- Sample receipt.
- Technical review.
- Agreement.
- Exchange completion.
- Cancellation.

The MVP records exchange information but does not transfer money.

## FR-10: Circular Value Calculator

Calculate on an equivalent functional-unit basis (with $0 < Y \le 1$ as usable yield ratio):

$$\text{Alternative cost per functional unit } C_a = \frac{C_m + C_t + C_p + C_q + C_h + C_s}{Y}$$

Where:
- $C_m$ = Material acquisition cost per input unit
- $C_t$ = Transportation cost per input unit
- $C_p$ = Processing cost per input unit
- $C_q$ = Testing cost per input unit
- $C_h$ = Handling cost per input unit
- $C_s$ = Storage cost per input unit
- $Y$ = Usable yield ratio (functional output units per input unit)

$$\text{Estimated net savings per functional unit} = C_{\text{conventional}} - C_a$$

All comparisons must use an equivalent functional unit and explicit currency, and be clearly labelled `ESTIMATE`.

## FR-11: Sustainability Analytics

Track:
- Material listings.
- Potential matches.
- Accepted enquiries.
- Confirmed exchange quantities.
- Documented material diversion.
- Estimated procurement savings.
- Verified resource recovery.

Do not count an AI recommendation as an environmental outcome.

Only supported exchanges contribute to verified impact totals.

---

# 5. User Stories and Acceptance Criteria

## Supplier

**US-01: Business registration**

As a supplier, I want to register my business so I can access the marketplace.

Acceptance:
- Required details are validated.
- Business receives a pending status.
- Publishing requires approval.

**US-02: Create material passport**

As a supplier, I want to register a by-product so buyers can discover it.

Acceptance:
- Required attributes are validated.
- Units are standardised.
- Missing information remains explicitly unknown.
- AI drafts require supplier approval.

**US-03: Discover buyers**

As a supplier, I want to find potentially compatible buyers.

Acceptance:
- Only eligible buyer requirements are considered.
- Matches contain score explanations.
- Missing information is highlighted.

## Buyer

**US-04: Register requirements**

As a buyer, I want to describe my required inputs.

Acceptance:
- Material category is selected.
- Quantity and units are validated.
- Critical specifications are saved.

**US-05: Compare suppliers**

As a buyer, I want to compare available materials.

Acceptance:
- Material characteristics are displayed.
- Evidence status is visible.
- Supplier identity follows visibility permissions.
- Provisional matches are labelled.

## Laboratory

**US-06: Verify a sample**

As a laboratory user, I want to submit test results.

Acceptance:
- Only assigned requests are accessible.
- Test methods and units are mandatory where applicable.
- Original reports are preserved.
- Submission is recorded in the audit log.

## Administrator

**US-07: Verify a business**

As an administrator, I want to approve legitimate businesses.

Acceptance:
- Approve, reject and request-information actions are available.
- Each action has a reason.
- Every decision is auditable.

**US-08: Manage marketplace integrity**

As an administrator, I want to review suspicious listings.

Acceptance:
- Users can report listings.
- Admin can suspend listings.
- Suspended listings cannot receive new enquiries.

## Shared

**US-09: Application discovery**

As a supplier, I want to discover possible uses for my material.

Acceptance:
- Recommendations have knowledge-source references.
- Required processing is explained.
- Technical limitations are displayed.

**US-10: Value comparison**

As a buyer, I want to estimate the economics of alternative inputs.

Acceptance:
- Cost components are visible.
- Units are consistent.
- Yield losses are considered.
- Estimates are clearly labelled.

---

# 6. Non-Functional Requirements

## Performance

- Normal API responses should target under 500 ms at the 95th percentile, excluding external AI calls.
- AI requests should be asynchronous where necessary.
- Search should support pagination.
- Large reports must not block normal marketplace requests.

## Security

- HTTPS.
- Managed authentication.
- Organisation-level access control.
- Private file storage.
- Secure secrets.
- Rate limiting.
- Input validation.
- Audit logging.
- AI tool restrictions.

## Reliability

- Database backups.
- Transactional writes.
- Error handling.
- Retry controls for external AI calls.
- No duplicate exchange completion events.
- Idempotency for important write operations.

## Usability

- Responsive desktop and mobile interfaces.
- Clear material terminology.
- Accessible forms.
- Explicit units.
- Clear distinction between declared and verified information.

---

# 7. Success Metrics

MVP demonstration targets:

- Four representative material profiles.
- At least ten buyer requirements.
- At least ten supplier-buyer match scenarios.
- At least three working application-discovery examples.
- At least one laboratory verification workflow.
- At least one completed simulated exchange.
- Zero unauthorised cross-organisation data access in security tests.
- Complete evidence and source traceability for the demonstrated recommendations.

