---
name: Postman local authoring
description: Postman CLI behavior when authoring local API specifications without a connected workspace.
---

When the Postman CLI is signed out, local collection generation, collection lint, and local collection runs can still work. Governance lint and workspace operations need authentication and a real, non-empty workspace ID. Use syntax-only specification lint for local validation when signed out; do not fabricate a workspace ID or claim a cloud publish.

Quote YAML plain-scalar descriptions that begin with backticks. The CLI may report an invalid OpenAPI root instead of pointing to the scalar.

**Why:** YookPay’s cloud workspace could not be authenticated in the hosted shell, while local artifacts remained testable; a backtick-led description also produced a misleading root-file error during spec validation.

**How to apply:** Keep the OpenAPI spec and generated collection in the repository, run local syntax/collection checks, and defer cloud linting or public publication until a browser-enabled Postman session is connected.
