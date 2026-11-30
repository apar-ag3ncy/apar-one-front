# Careers applications

Edit `lib/careers.json` to update the listings, detail pages and accepted role IDs. The cPanel build packages the public pages and their PHP endpoint together. Published Next builds on the main Vercel domain submit to the same endpoint on apar.agency, so publish the cPanel release before using that form on Vercel.

The endpoint requires PHP 8.1+ with PDO SQLite and a writable private storage directory. It saves the application before handing two plain-text messages to the hosting relay. The default sender and recruiting inbox are info@apar.agency. Set the server environment variable `APAR_CAREERS_INBOX` to route studio notifications and applicant replies to another approved mailbox. Keep the From address on the agency domain.

Applications and the pending email timestamps live in `/home/fm44mg4nvhpo/apar-private/careers/applications.sqlite`, outside public_html. `APAR_CAREERS_STORAGE_DIR` can point to another private directory. An identical submission within 24 hours returns the existing reference.

Delivery is attempted immediately after saving. Each new submission also checks for an older pending delivery. For retries during quiet periods, add this cPanel cron command every ten minutes, using the host’s PHP CLI with PDO SQLite enabled.

```sh
php /home/fm44mg4nvhpo/public_html/api/careers/retry.php
```

A successful mail handoff means that the hosting relay accepted the message. Confirm an applicant receipt and the studio message in controlled inboxes after release. Verify the sender mailbox and the domain’s mail authentication if receipts are filtered. [GoDaddy form mail](https://www.godaddy.com/help/send-form-mail-using-an-smtp-relay-server-953)

With `npm run dev`, the Next development route calls the same PHP application code locally. It requires the PHP CLI and PDO SQLite. The SQLite database and the two captured JSON mail messages are written under the system temporary directory in `apar-careers-preview-<uid>`. Override with `APAR_CAREERS_PREVIEW_DIR` if needed. Preview submissions do not send external email.
