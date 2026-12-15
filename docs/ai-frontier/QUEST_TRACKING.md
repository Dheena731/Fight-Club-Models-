# Following a quest

The Journal can keep one chosen quest on your route. Its destination and HUD objective move to the next step when you finish the current one. You can follow a story chapter, personal promise, Almanac fieldwork or transport repair.

Choose **Track next step**, **Track this promise** or a region stamp in the Journal. The selected quest shows **Tracking**. For Edda’s map, choose the sketch you want to visit first; that selection stays in place while you record other sketches. Once it is recorded, the route follows another outstanding sketch and eventually returns to Edda.

A pinned personal promise takes priority when the same resident also has a story conversation. Finish that promise, then interact again to continue the story.

The pin belongs to the Journey. It survives reloads, save backups and a visit to Practice or Circuit. Completing the chosen quest clears its pin. A chapter pin finishes at that chapter’s homecoming; the following chapter can be chosen in the Journal.

A manual map destination replaces the quest pin and lasts for the current session. **Clear** removes the current route. Choosing or clearing a route grants no progress, XP or rewards.

## Save compatibility

The existing version 3 save accepts an optional `trackedQuest` field containing a stable quest ID and optional preferred stage flag. Older saves default to no pin. Unknown quests, invalid stage IDs and locked chapter selections are rejected. Completed selections are normalized to no pin so completing a quest cannot make a valid Journey unsaveable. Nested Journey snapshots and portable backups use the same validation.

This adds no new quest completion flags, inventory entries, regions, dependencies or artwork.

## Verification

The complete project suite passes 231 tests. Lint and production build pass. Browser checks cover Pip’s delivery and return, reload persistence, completion clearing, Edda’s preferred sketch and manual map replacement. At 1440, 390 and 320 px, the selected objective is readable and the long orchard button wraps within the dialog. The shared Veya interaction was tested with a validated integration fixture: the pinned letter completes while the Stars choice remains pending, and the next conversation opens that choice.

The independent design review returned ship for the reviewed story and tracking surfaces. Physical devices and screen readers remain outside this verification.
