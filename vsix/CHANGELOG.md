# Changelog

## Unreleased

## 0.0.26 - 2026-12-20
- Fixed the welcome README preview showing "README.md cannot be found" on Linux (e.g. the Agentforce Vibes IDE): it now opens the packaged `readme.md`

## 0.0.25 - 2026-12-14
- Added opening a semantic model when launched from Semantic Model Builder's "Agentforce Vibes" button (`TABLEAU_MODEL_ID` launch context): the model is pulled from the org on every launch and revealed in the Explorer with its `model.json` opened; if the local copy was changed since it was last pulled or deployed, the user is asked before it is replaced
- ERD (V2) now reuses the existing panel for a model instead of opening a duplicate tab
- Renamed the ERD (V2) view to Model Canvas, and the "Visualize Local ERD" command to "Visualize Local Model Canvas"
- Added launch source (Agentforce Vibes or local) and a stable PFT event name to telemetry events
- Fixed model search in the model picker: orgs whose models all fit on the first page filter instantly, and larger orgs keep local matches on screen while extra results from the server are added below

## 0.0.23 - 2026-07-21
- Fixed Deploy Model dropping external connections: `externalConnections` is now sent in the payload for PDS models

## 0.0.22 - 2026-06-17
- Removed "(Beta)" from extension display name
- Fixed deploy failing on PDS models: pass `allowExternalDefinitions=true` when model has external connections
- Fixed `putSalesforceApi` silently dropping query parameters
- Fixed search input text color in Test Model panel (was white/invisible in some themes)
- Improved Deploy Model notifications: consistent "Deploy" language, cleaner success message with optional "Show Details" button
- Removed embedded MCP server integration
- Added "Validate Model" command: sends local model to POST /ssot/semantic/models/validate (extended models send only the extended part with baseModels list)
- Added telemetry tracking to Edit Custom SQL and Toggle Optional Fields commands
- Added "Add Data Objects" command: browse and add DMO/DLO/CI objects to an existing local model with per-field selection
- Added "Create New Model" command: create a new semantic model from scratch by entering metadata and selecting data objects, then export locally
- Added server-populated dataspace dropdown to Create Model (replaces text input); changing dataspace resets selected objects and reloads data
- Added lazy loading (infinite scroll) for data objects picker: loads 50 items per page with server-side search
- Documented Create Model, Add Data Objects, and Validate Model commands in README

## 0.0.20 - 2026-04-23
- Added Logical View inner ERD: double-click a logical view to see its internal structure (HardJoin shows mini-ERD with joins, Union shows menorah layout)
- Fixed preview data for inner objects inside logical views (queries now use logical view as table context)
- Added instant tooltips across the entire UI (toolbar buttons, legend items, preview data cells) — replaces slow native browser tooltips
- Fixed preview data table header transparency: column headers no longer show row content when scrolling
- Fixed union logical view drill: double-clicking a union LV after returning from a drilldown now correctly opens the menorah layout instead of an empty drilldown
- Added "(Beta)" to extension display name
- Renamed extension from Salesforce Semantic DX to Salesforce Tableau Semantics
- Updated README: renamed title, fixed license to BSD-3-Clause, added missing commands, updated ERD docs, added new sections
- Restricted Deploy Model command to model.json only (always deploys the full model)
- Added extension icon (icon.png) for Marketplace and Extensions sidebar
- Sanitize semantic model folder names to block path traversal (`..`, separators) when exporting or creating model folders
- Added HTTPS request timeout (120s) and GET status checks for Salesforce REST calls
- Added explicit Content-Security-Policy to all webview panels
- Added HTML escaping for labels, API names, and expressions in all webview templates to prevent XSS

## 0.0.17 - 2026-03-31
- Send telemetry on command invocation (click) instead of after completion

## 0.0.16 - 2026-03-31
- Fixed telemetry delay: success popup no longer blocks command handler return, so sendCommandEvent fires immediately (clone, extend, export, duplicate)

## 0.0.15 - 2026-03-31
- Changed version separator in telemetry command name from @ to __v for PDP schema compatibility

## 0.0.14 - 2026-03-31
- Added extension version to command name in telemetry (componentId shows e.g. semanticLayer.exportToFolder@0.0.14)

## 0.0.13 - 2026-03-31
- Clean revert: telemetry code identical to initial commit (no version injection)

## 0.0.12 - 2026-03-31
- Added extension version to command name in telemetry (e.g. commandName@0.0.12) without modifying event properties

## 0.0.11 - 2026-03-31
- Reverted telemetry to original code (no custom version injection) to isolate tenantId pipeline error

## 0.0.10 - 2026-03-31
- Fixed telemetry missing tenantId caused by extensionVersion overriding event properties; version now only sent via activation event TelemetryData

## 0.0.9 - 2026-03-31
- Fixed context menu commands appearing on "Semantic Models" folder even with compact folders enabled (path-based matching instead of filename-only)

## 0.0.8 - 2026-03-25
- Added "Duplicate Local Model" command to create a server-side copy with a new label and API name
- Added safe folder naming to prevent collisions when models share the same label but have different API names
- Added "Hide Server Fields" CodeLens toggle to dim createdBy/createdDate/lastModifiedBy/lastModifiedDate in entity JSON files
- Added per-model viewConfig.json for persisting display preferences
- Added extensionVersion property to all telemetry events
- Improved text contrast for data object names and field labels in Test Model panel
- Added "Clone and Retrieve Remote Model" command to clone a remote model with a new name/API and retrieve it locally
- Added "Extend and Retrieve Remote Model" command to create a new model extending a remote base model
- Fixed compare ERD: parent objects with only child changes no longer counted as modified in legend
- Fixed compare ERD: drill-down center node no longer shows modified badge when only children changed
- Fixed system-defined calculated fields now appear as regular dimensions/measurements in sidebar and Test Model picker
- Added field-level unmapped handling: ERD sidebar/drilldown respect show/hide unmapped toggle with badge, preview query excludes unmapped fields, Test Model hides unmapped fields
- Added show/hide Base Model toggle in ERD left panel to filter base model objects and relationships

## 0.0.7 - 2026-03-25
- Fixed Windows/VSCode: "unable to determine transport target for pino-pretty" when DEBUG env var is set

## 0.0.6 - 2026-03-25
- Bumped Salesforce API version from v65.0 to v66.0 (adds customSQLV2 support on logical views)
- Centralized API version into a single SF_API_VERSION constant
- Added customSQLV2 and overriddenProperties to LogicalView type
- Fixed watch script to use esbuild (matches dist/ entry point used at runtime)
- Added inline "Edit Custom SQL" CodeLens in logicalViews.json for logical views with customSQLV2
- Fixed Windows: "unable to determine transport target" error caused by path separator mismatch in bundled pino overrides
- Fixed Windows/VSCode: "unable to determine transport target for pino-pretty" when DEBUG env var is set

## 0.0.5 - 2026-03-18
- Fixed drill-down auto-arrange producing tightly clustered nodes (added position normalization + viewport fit)
- Added embedded Tableau Next MCP server (21 tools available to Copilot on activation)
- Added SF CLI auth bridge for MCP server (replaces .env-based credentials)
- Added automatic token refresh (periodic + error-triggered) for MCP server
- Added "Restart MCP Server" command

## 0.0.1 - 2026-03-10
- Initial release
