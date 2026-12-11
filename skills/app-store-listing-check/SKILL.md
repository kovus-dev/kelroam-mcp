---
name: app-store-listing-check
description: Check App Store listing text (app name, subtitle, keyword field, promotional text, description, What's New) against Apple's documented length limits, counting characters and UTF-8 bytes, and flag words repeated across the name, subtitle and keywords, singular and plural duplicates, spaces after commas in the keyword field, and unused space. Use when the user writes or reviews App Store metadata, asks whether a name, subtitle or keyword list fits, or wants to tighten a keyword field. Runs a local Node script with no dependencies; it needs no account, app or network access.
---

# App Store listing check

This skill checks App Store listing text against the limits Apple documents, with a small Node script in this folder (`scripts/check-listing.mjs`, Node 18 or later, no packages). It reads text and prints counts and findings. It doesn't look up keyword popularity, search ranks or competitors, and it doesn't send anything anywhere.

## Run it

Put the fields in a JSON file and pass the file:

```json
{
  "name": "Trip Notes: Travel Diary",
  "subtitle": "Plan trips, keep notes",
  "keywords": "itinerary,packing list,journal,road trip",
  "promotional_text": "...",
  "description": "...",
  "whats_new": "...",
  "company": "Example Co"
}
```

```sh
node "${CLAUDE_SKILL_DIR}/scripts/check-listing.mjs" listing.json
```

`${CLAUDE_SKILL_DIR}` is this skill's folder in Claude Code. In other agents, use the path to the folder this file is in.

Any field can be left out. `company` is the seller or developer name, used for the repeated-word check. Other ways to give input:

- Flags: `--name`, `--subtitle`, `--keywords`, `--promotional-text`, `--description`, `--whats-new`, `--company`. Flags override the same field in a file.
- `-` instead of a file name reads the JSON from standard input. Prefer a file or standard input over flags when the text has quotes or line breaks.
- `--locale <tag>` (default `en`) sets how words are split and lower-cased, for example `--locale ja` for Japanese, which has no spaces between words.
- `--json` prints the result as JSON: `fields` (counts per field) and `findings` (each with `severity`, `field`, `message` and `source`).

Exit code: 0 when no field is over its limit, 1 when one is, 2 when the input can't be read.

## Limits it checks

| Field | Limit | Counted as | Apple's page |
| --- | --- | --- | --- |
| Name | 2 to 30 | characters | [App information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information) |
| Subtitle | 30 | characters | [App information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information) |
| Keywords | 100 | bytes (see below) | [Platform version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information) |
| Promotional text | 170 | characters | [Platform version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information) |
| Description | 4,000 | characters | [Platform version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information) |
| What's New | 4,000 | characters | [Platform version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information) |

Apple writes "characters" without saying how they are counted. The script counts Unicode code points, as [Kelroam's limits guide](https://kelroam.com/guides/app-store-character-limits/) does, and also reports visible characters (grapheme clusters) and UTF-8 bytes. The two counts differ for emoji: `✈️` is 2 code points and 1 visible character, and `👩‍💻` is 3 code points.

**The keyword field: bytes or characters.** App Store Connect Help says "You can provide up to 100 bytes of content" ([Platform version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information)). Apple's [App Store search page](https://developer.apple.com/app-store/search/) says "Keywords are limited to 100 characters total". For plain ASCII the two are the same. For accented letters, Cyrillic, Arabic, CJK and emoji, a UTF-8 byte count is higher (`café` is 4 characters and 5 bytes; `旅行日記` is 4 characters and 12 bytes). The script reports both counts and handles the gap this way:

- Over 100 characters: an error, since it is over either limit.
- 100 characters or fewer but over 100 bytes: a warning that quotes both pages. Tell the user to save the field in App Store Connect to see which limit applies, and don't call it an error or a pass.

## What it flags

- **Over the limit** (error): any field above its limit, and a name shorter than 2 characters.
- **Spaces next to commas** in the keyword field (warning), with the bytes they use. Apple's search page: "terms separated by commas and no spaces". Spaces inside a phrase, such as `packing list`, are fine.
- **Repeated words** (warning): a keyword-field word that is already in the name, subtitle or company name, or a word used more than once in the keyword field. Apple's search page says not to repeat words from the app name, subtitle or category, and App Store Connect Help says not to duplicate the app name or company name in the keyword list. The script can't see the category, so check that yourself.
- **Singular and plural** (warning): pairs such as `climb` and `climbs`, `story` and `stories` across the name, subtitle and keywords. Apple's search page counts these as duplicates. The check uses English plural endings, so it misses irregular plurals (`child`, `children`) and plurals in other languages, and can pair unrelated words that happen to fit the pattern (`new`, `news`).
- **Empty terms** (warning) from a leading, trailing or doubled comma.
- **Unused space** (note) in the name, subtitle and keyword field.
- **Short keywords** (note): a keyword of 2 characters or fewer. App Store Connect Help describes each keyword as "greater than two characters".
- **Decomposed accents** (note): when composing the keyword text to Unicode NFC would save bytes.
- A word in both the name and the subtitle (note).

## How to use the results

1. Run the script on the user's text and show the table and findings.
2. Fix errors first. Then offer edits for the warnings: remove repeated and plural words from the keyword field, remove spaces beside commas, and use the space freed for new terms the user chooses.
3. Run the script again on the edited text and show the new counts. Don't report a field as within its limit from your own count; use the script's numbers.
4. Leave judgment calls to the user: which terms to drop, whether a repeated word is intended, and anything about relevance, trademarks or App Review, which this script doesn't check.

## Tests

From this folder: `node --test test/`. The tests cover ASCII, accented Latin, CJK and emoji input.

Kelroam is a desktop app that tracks App Store keyword ranks: https://kelroam.com/
