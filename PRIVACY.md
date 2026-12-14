# Privacy Policy — Save to Sheet

Last updated: December 13, 2026

**What the extension reads.** Only when you click the extension icon, use the context menu item or the keyboard shortcut, it reads product information from the current page: product name, price, currency, SKU, brand, image URL, availability, page URL and domain.

**What it does not read.** It does not read pages in the background, browsing history, form inputs, passwords, cookies or any personal information.

**Where data goes.** Product data is sent only to the destination you choose: a spreadsheet in your own Google Drive (through the Google Sheets API), your own Google Apps Script web app, or your own Supabase project. The developer has no server and receives no data.

**Google account access.** If you press Connect Google, the extension asks for one permission, `drive.file`. It lets the extension create a spreadsheet and work with files it created itself. It cannot see or open your other Drive files. The extension uses this access only to create the spreadsheet, read its header row and tab names, and add the products you save. It does not request your name or email address. The Google access token is issued and kept by Chrome. The extension does not store it and sends it only to Google.

Disconnect in Settings withdraws the permission and signs the extension out. You can also remove Save to Sheet at https://myaccount.google.com/connections. The spreadsheet stays in your Drive until you delete it.

The use of information received from Google APIs adheres to the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including the Limited Use requirements.

**What is stored locally.** Your settings (spreadsheet ID, destination URL, token or key for the advanced destinations, selected fields) and a counter of saved items are kept in `chrome.storage.sync`, under your Google account.

**Sharing and sale.** No data is sold, shared with third parties, or used for advertising or creditworthiness.

**Contact.** Open an issue: https://github.com/mateoko-dev/save-to-sheet/issues
