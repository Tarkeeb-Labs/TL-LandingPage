# Tarkeeb Labs landing page

The landing page described in [tarkeeb-landing-prompt.md](tarkeeb-landing-prompt.md), with a Use Cases
section and an admin screen for editing the content. It needs Node.js 22.9 or newer and no packages.

## Pages

| Address | What is on it |
|---|---|
| `/` | Hero, slideshow, sector tiles and any extra sections |
| `/use-cases` | All use cases, with sector tabs and search |
| `/use-cases/<name>` | One use case, with Overview and Details tabs |
| `/about` | About and Steps |
| `/team` | The people on the team |
| `/contact` | Contact |

Navigation links written as `#about`, `#use-cases` or `#contact` go to these pages.

## Run it

1. Copy the example settings.

   ```bash
   cp .env.example .env
   ```

2. Open `.env` and set `ADMIN_PASSWORD` to your own password, at least 12 characters.
3. Start the server.

   ```bash
   npm start
   ```

The site is at <http://127.0.0.1:3000/> and the admin screen at <http://127.0.0.1:3000/admin>.
Without a password the site still runs, but nobody can log in.

## Editing content

Pick a section on the left, edit it, then press **Save changes**. The site updates on the next page load.

- Lists (navigation links, words, steps, use cases, extra sections) have **Add**, **Move up**,
  **Move down** and **Delete**. A delete can be undone until you save or change the list again.
- Each of About, Steps, Use Cases, Contact and the slideshow can be switched off.
- **Extra sections** adds new blocks to the home page.
- A link to a section that is switched off or missing (`#something`) is left off the page.
- The logo and icons are files, not editable in admin. To change them, replace `logo.svg`, `favicon.svg`,
  `favicon.ico` and `apple-touch-icon.png` in `public/`. A logo with different proportions also needs
  its width and height updated in `lib/render.js`.

### Use cases

Each one leads to a **Product**, a **Project** or **Tarkeeb**. Without a link, it goes to Contact.

- **Sectors**: comma-separated. The sector tabs, tiles and footer links are built from them.
- **Details**: one `Label: Value` per line, such as `Edge Deployment: Yes`. The Yes/No values that ship
  with the site come from reading each product's code and docs, not from measurements.

`[YOUR EMAIL]` in Contact is a placeholder. Replace it before publishing.

## Where the content lives

| File | What it is |
|---|---|
| `data/content.json` | The live content. Created on first start. |
| `data/backups/` | The 50 versions before each save. |
| `content.default.json` | The starting content. Editing it does not change a site that already has `data/content.json`. |

To restore an earlier version, copy a file from `data/backups/` over `data/content.json`.
Back up the `data/` folder, because it is the only copy of your edits.

## Putting it online

The admin screen needs a running server, so static hosting (GitHub Pages, or Netlify without extra
work) is not enough. Use a host that runs Node and keeps files between restarts.

- Serve it over HTTPS, normally through the host's proxy. The proxy must pass the `Host` header and set
  `X-Forwarded-Proto: https`.
- Set `ADMIN_PASSWORD` to a long, unique password. Set `HOST=0.0.0.0` only if the host requires it.
- Point `DATA_DIR` at the persistent disk.
- Run one copy of the server. Logins are held in memory, so a restart logs you out.
- Five wrong passwords lock login for 15 minutes. Behind a proxy every visitor looks like one client,
  so someone guessing can lock you out for that time. Restarting the server clears it.

## Code

| Path | Job |
|---|---|
| `lib/schema.js` | Every editable field. The server validates with it and the admin forms are built from it. |
| `lib/render.js` | Turns the content into the page. |
| `lib/app.js`, `lib/auth.js` | Web server, API and login. |
| `lib/store.js` | Saving and backups. |
| `public/` | Logo, icons, page styles, slideshow script and admin screen. |

There is no `index.html` file: the server builds the page from the content, so edits appear without a
build step.

Run the tests with:

```bash
npm test
```
