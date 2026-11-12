---
name: Maviance test phone fields
description: Distinction between customer scenario numbers and operator service numbers in S3P collection requests.
---

Maviance S3P test data separates the phone that simulates the customer scenario from `serviceNumber`, which identifies the operator's configured service endpoint. The ASHTECH UAT Word sheet labels several scenario numbers as “Service Number,” but its accompanying workbook calls those “Test Number”; the S3P collection also sends `customerPhonenumber` and `serviceNumber` as distinct fields. For Cameroon Orange, the scenario numbers are not the operator service number; the workbook lists the latter separately.

**Why:** Sending the scenario number in both fields can produce a successful-looking collection response that never reaches a final status or never triggers the expected simulated confirmation. The inconsistent UAT field label makes following the Word sheet literally unsafe.

**How to apply:** Keep `customerPhonenumber` as the selected test number (normalized with country code), and use the operator/country service-number mapping for `serviceNumber`. The S3P UAT timing rules are: first status check after 60 seconds for CASHOUT and 20 seconds for CASHIN, then at least 10 seconds between pending `verifytx` checks. Add an explicit mapping when onboarding a new operator; do not derive it from the customer's phone. Until Maviance confirms a new operator's serviceNumber, keep its service out of the active catalogue and reject direct transaction attempts for it.