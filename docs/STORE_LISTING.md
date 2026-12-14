# Chrome Web Store listing

**Name:** Save to Sheet — Product Clipper

**Summary (132 chars max):**
Save product name, price, SKU, image and link from any store to Google Sheets or Supabase in one click.

**Category:** Workflow & Planning (or Productivity → Tools)

**Description:**

Stop copying product cards by hand.

Save to Sheet reads the product on the page you are looking at and adds it to your own Google Sheet in one click.

What it saves:
- Product name, price and currency
- SKU and brand
- Image (shown as a thumbnail in Google Sheets)
- Availability, page URL, date

How it works:
1. Press Connect Google once: the extension creates a spreadsheet for you
2. Open any product page
3. Click the icon and check the pre-filled fields
4. Press Save, or use right-click → Save product to sheet, or Alt+Shift+S

Reads data from schema.org markup, Open Graph tags and the page itself, so it works on most online stores, including Shopify and WooCommerce.

Private by design: the extension reads only the page you click on, and sends data only to the destination you choose. With Google it can open only the spreadsheet it created, not your other Drive files. No tracking, no developer server.

Advanced: send products to your own Apps Script web app or Supabase table instead.

Instructions and source code: https://github.com/mateoko-dev/save-to-sheet

**Single purpose (for review):**
Save product information from the current web page to a spreadsheet or database chosen by the user.

**Permission justifications:**
- activeTab: read product data from the current tab only when the user clicks the extension, menu item or shortcut.
- scripting: inject the product reader into the current tab after the user action.
- storage: keep the user's destination settings and selected fields.
- identity: sign in with Google when the user presses Connect Google, to create a spreadsheet and add rows. Only scope: drive.file.
- contextMenus: "Save product to sheet" item on right-click.
- Host permissions (script.google.com, script.googleusercontent.com, *.supabase.co): only for the advanced destinations: send the saved product to the user's own Google Apps Script web app or Supabase project.

**Data usage disclosures:** Website content (product data) — collected only on user action, sent to the user's own destination. Not sold, not used for unrelated purposes. Authentication information: a Google access token issued and kept by Chrome, sent only to Google.

**Assets to prepare:**
- Icon 128×128: `icons/icon128.png`
- Screenshots 1280×800: popup on a real product page, the resulting Google Sheet, settings page
- Privacy policy URL: https://mateoko-dev.github.io/save-to-sheet/privacy.html
