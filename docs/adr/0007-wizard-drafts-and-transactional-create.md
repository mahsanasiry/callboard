# 0007. Wizard drafts stay in the browser, creation is one database call

Status: accepted

## Context

Creating a production takes six steps and touches four tables: the production and its links to locations, crew and equipment. People refresh, go back, lose signal and leave to look something up. Neither a half-finished form nor a half-created production should be possible.

## Decision

The wizard keeps one form state for all steps and validates only the step the person is on, with the schema for that step (`schemaForStep`). Moving on is blocked by that step's errors, going back never discards anything, and the last step validates everything again.

The draft is written to `localStorage` a moment after the person stops typing and is read back through `useSyncExternalStore` with a server snapshot of "no draft". That keeps the first browser render identical to the server's, and restores the draft straight after. A stored draft is untrusted: it is parsed with a schema that repairs bad fields instead of failing. It is cleared only when the server confirms the production exists, so a failed submit keeps everything the person typed.

The server does not insert rows one by one. `create_production` is a database function that runs with the caller's rights (security invoker), so row level security decides who may call it, and it inserts the production and every link in one transaction. If any link is refused, for instance because it points at another organisation's location, nothing is created. The server action validates the same schema again, because the browser is not trusted.

## Consequences

A draft lives in one browser only and is not shared between devices; that is the honest limit of the approach, and it is stated in the interface only by what it does (it restores). Editing a production's links after creation is not built yet; the detail page shows them and the basics and dates can be edited.
