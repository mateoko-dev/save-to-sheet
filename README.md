# Save to Sheet — Product Clipper (Chrome extension, Manifest V3)

Save a product from any online store to Google Sheets or a Supabase table in one click.

**The problem it solves:** buyers and managers copy product cards from supplier sites into a spreadsheet by hand: name, price, SKU, image, link. That is 5 copy-paste actions per product and a steady stream of typos.
**With the extension:** open the product page, click the icon, check the pre-filled fields, press *Save*. Or skip the popup: right-click → *Save product to sheet*, or `Alt+Shift+S`.

![Popup](docs/popup.png)

## Features

- Reads product data in four layers, from most to least reliable:
  1. schema.org JSON-LD (`Product`, `ProductGroup`, `@graph`, `AggregateOffer`)
  2. Microdata (`itemtype=schema.org/Product`)
  3. Open Graph / `product:price:*` meta tags
  4. DOM heuristics (`h1`, price elements, currency symbol)
- Normalises prices in any format: `$1,299.00`, `1.299,00 €`, `₫ 2.500.000`.
- Editable preview before saving.
- Google Sheets with one sign-in: the extension creates the spreadsheet and adds rows. No scripts, no keys to copy.
- Narrow Google access: scope `drive.file`, so it opens only the spreadsheet it created.
- Advanced destinations: your own Apps Script web app, or Supabase (REST, insert-only RLS).
- Choose which fields to save.
- Quick save from the context menu or a keyboard shortcut, with a badge `OK` / `ERR`.
- Minimal permissions: `activeTab` (page is read only when you click), no access to all sites.

## Stack

Manifest V3 · service worker (ES module) · `chrome.scripting` · `chrome.storage.sync` · `chrome.identity` (OAuth) · Google Sheets API · Google Apps Script · Supabase (Postgres + RLS)

## Structure

```
manifest.json
src/
  extractor.js    injected into the tab, returns the product object
  lib.js          settings, extraction call, choice of destination
  google.js       Google sign-in, creating the spreadsheet, adding rows
  background.js   context menu, shortcut, badge
  popup.*         preview + save
  options.*       Google connection, fields, advanced destinations
apps-script/Code.gs   receiver for the Apps Script destination
supabase/schema.sql   table + insert-only policy
tools/build_zip.py    package for the Chrome Web Store
```

## Setup

### Google Sheets
1. Extension → *Settings* → *Connect Google* and choose an account.
2. The extension creates the spreadsheet *Save to Sheet — Products*. Press *Send test row* to check it.

Rows go to the `Products` tab. You can rename the file and the tab and move columns. Keep the header names: new rows are matched by them.

### Advanced: Apps Script
Use it to write to a spreadsheet you already have.
1. Create a sheet → *Extensions → Apps Script* → paste `apps-script/Code.gs`.
2. Replace `TOKEN` with a long random string.
3. *Deploy → New deployment → Web app*, execute as *Me*, access *Anyone*. Copy the `/exec` URL.
4. Extension → *Settings* → *Advanced* → Apps Script → paste the URL and the token → *Send test row*.

Rows go to the `Products` tab. The header is created automatically; the image column shows a thumbnail.

### Advanced: Supabase
1. Run `supabase/schema.sql` in the SQL editor.
2. Extension → *Settings* → *Advanced* → Supabase → project URL, anon key, table `saved_products`.

The anon key can only insert. Reading is done in the Supabase dashboard or with the service role key.

### Load the extension
`chrome://extensions` → *Developer mode* → *Load unpacked* → select this folder.

Google sign-in is tied to the extension ID. The `key` field in `manifest.json` gives an unpacked copy the same ID as the store version. For a fork, create your own OAuth client (type *Chrome Extension*) and replace `key` and `oauth2.client_id`.

## Limits

- Chrome blocks extensions on `chrome://` pages and the Chrome Web Store.
- The Google connection writes only to the spreadsheet the extension created. For an existing one, use Apps Script.
- Google sign-in uses `chrome.identity.getAuthToken`, which is made for Google Chrome. In other Chromium browsers use Apps Script or Supabase.
- Sites without structured data fall back to DOM heuristics. Check the preview before saving.
- Prices are read as shown on the page, in the currency the site chose for your location.

## Privacy

The extension reads only the page you click on, and only product fields. Data goes only to the destination you choose: your own Google spreadsheet by default. See [PRIVACY.md](PRIVACY.md).
