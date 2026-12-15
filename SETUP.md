# QUADFIT website: setup guide

This folder is the complete website. It is a plain static site (HTML, CSS, JavaScript), so it runs free on GitHub Pages.

## What's in it

| File | What it does |
| --- | --- |
| `index.html` | The website |
| `admin.html` | Admin login for uploading photos and videos (linked as "Admin" in the footer) |
| `config.js` | **All the editable details**: phone, Instagram, address, hours, GitHub repo, admin login |
| `media/media.json` | The list of uploaded photos, videos and Instagram reels (the admin page edits this for you) |
| `media/uploads/` | Uploaded photos and videos |
| `CNAME` | Connects the site to `quadfit.in` |

## 1. Put the site on GitHub Pages

1. Create a free account at github.com.
2. Create a new **public** repository called `quadfit-site`.
3. Upload **everything in this folder** (including `CNAME`, `.nojekyll` and the `media` folder) to the repository. On the repository page: *Add file → Upload files*, then drag in the files.
4. Go to **Settings → Pages**. Under *Source*, choose **Deploy from a branch**, pick `main` and `/ (root)`, then Save.

## 2. Connect quadfit.in (GoDaddy)

1. In **Settings → Pages → Custom domain**, type `quadfit.in` and Save.
2. In GoDaddy: **My Products → quadfit.in → DNS**.
   - Delete any existing `A` records for `@` (and the "Parked" record).
   - Add four `A` records for `@`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - Add a `CNAME` record: name `www`, value `YOUR-GITHUB-USERNAME.github.io`
3. Wait (minutes to 24 hours). Then tick **Enforce HTTPS** in Settings → Pages.

## 3. Tell the site your repository

Open `config.js` (on GitHub, click the file, then the pencil icon) and set:

```js
github: { owner: "YOUR-GITHUB-USERNAME", repo: "quadfit-site", branch: "main" },
```

## 4. Set up the admin login (photo and video uploads)

Uploads are saved straight into the GitHub repository, and the website picks them up automatically. No extra service or monthly fee is needed.

1. **Create a token.** On GitHub: profile picture → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
   - Repository access: **Only select repositories** → `quadfit-site`
   - Permissions → Repository permissions → **Contents: Read and write**
   - Expiration: choose a date (for example 1 year) and set a reminder to renew it.
   - Copy the token (starts with `github_pat_`).
2. **Create the password.** Open `https://quadfit.in/admin.html` → *First-time setup*. Paste the token, choose a strong admin password (12+ characters), and press **Create encrypted login**.
3. Copy the text it shows into `config.js`:
   ```js
   adminLogin: "qf1.xxxxxxxx…",
   ```
4. Commit the change. From now on, anyone you give the password to can log in at `quadfit.in/admin.html` and upload.

**Using the admin page:** choose photos or videos, pick where they appear (Gallery, Home page slideshow, or Open cardio · Treks · Matches), add an optional caption and press Upload. New items appear on the site in about 1–2 minutes and get a "NEW" badge for a week. You can also paste Instagram reel links, and remove anything.

Notes:
- Photos are resized automatically before upload. Videos can be up to 50 MB; for longer videos, post them on Instagram and add the reel link instead.
- The token is stored in `config.js` only in encrypted form, and can only be unlocked with the password. Use a long password. If the password is ever shared with someone who shouldn't have it, delete the token on GitHub and repeat step 4.

## 5. Contact form (WhatsApp) and anonymous messages (email)

- **Contact form:** when a visitor submits their name and phone, WhatsApp opens on their device with the details already typed, addressed to +91 80898 98488. They tap Send. (A website can't send a WhatsApp message by itself without a paid WhatsApp Business API.)
- **Complaints and queries:** these are emailed to the gym, not sent through WhatsApp, so they're fully anonymous. The form asks for no name, phone or email, and the email you receive comes from "QUADFIT website (anonymous)".

**Switch on anonymous email (free, about 2 minutes):**
1. Go to web3forms.com, enter the gym's email address, **quadfitgym@gmail.com**, and press *Create Access Key*.
2. Web3Forms emails the access key to that address. Open the email and copy the key.
3. Paste it into `config.js`: `web3formsAccessKey: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",` and commit.
4. Send a test message from the website and check the inbox (and the spam folder the first time).

Until the key is added, the form shows visitors a polite "not switched on yet" message. The gym's email address never appears in the website code; only the key does. The form also limits each visitor to one message a minute and has a hidden trap field to block spam bots. Web3Forms' free plan is enough for a gym's volume of messages.

## 6. Changing details later

Edit `config.js` for phone, email, Instagram, address and hours. Texts on the page (programs, facilities, the open-cardio/trek/matches section) are in `index.html`.

The street address on the brochure (First floor, Machiyanickal Arcade) isn't on the Google listing, so the site uses the Google plus-code address. To add the street address, edit `addressLines` in `config.js`.
