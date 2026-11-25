# User Experience Flows

## Supplier
Sign up -> create business (`PENDING_VERIFICATION`) -> create material `DRAFT` passport & optional AI extraction (allowed while pending) -> review attributes & attach private evidence -> admin approves business (`ACTIVE`) -> publish listing -> review matches -> respond to enquiry -> dispatch sample / lab testing -> agreement -> record completed exchange.

## Buyer
Sign up -> create business (`PENDING_VERIFICATION`) -> save `DRAFT` requirement (optional while pending) -> admin approves business (`ACTIVE`) -> publish `ACTIVE` requirement -> browse matches -> inspect passport and evidence -> submit enquiry -> request sample -> review lab results -> record agreement -> confirm completed exchange.

## Laboratory
Register lab business & submit lab profile/scope (`PENDING_VERIFICATION`) -> admin approves business (`ACTIVE`) and lab profile (`APPROVED`) -> receive assigned verification request -> acknowledge sample receipt -> enter test values, method, and date -> upload original report -> submit -> audit event recorded.

## Admin
Review pending businesses/labs -> approve, reject, or request information (with mandatory reason) -> manage category taxonomy -> review reported listings/requirements -> suspend/restore listings -> inspect audit dashboard.

## UX Trust Labels
Display these states distinctly (never use a single generic green "verified" badge across states):
- **AI extracted** (draft — needs user confirmation)
- **Supplier declared** (unverified self-reported data)
- **Evidence attached** (supporting document uploaded; not necessarily lab certified)
- **Laboratory verified** (only for specific tested attributes, method, date, and approved lab scope)
- **Exchange recorded** (documented completion)
- **Impact supported** (completed exchange with documented baseline)
- **Provisional match / Estimate** (missing critical evidence or unverified economic assumptions)
