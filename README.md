# Dive log: setup guide

A personal dive log that works without internet and backs up to your own Google Drive.
Do this once, on a computer. Allow about 30 minutes. You don't need to write any code.

Google and GitHub sometimes rename their buttons. If a label differs, look for the closest match.

## 1. Put the app online (GitHub, free)

1. Create an account at github.com if you don't have one.
2. Press **+**, then **New repository**. Name it `dive-log`, choose **Public**, then **Create repository**.
3. Choose **uploading an existing file**. Unzip the download, open the `dive-log` folder, and drag **everything inside it** onto the page, including the `fonts` and `icons` folders. Press **Commit changes**.
4. Go to **Settings > Pages**. Under **Branch**, choose `main` and `/ (root)`, then **Save**.
5. Wait a few minutes and refresh. Your address appears, such as `https://YOURNAME.github.io/dive-log/`.

Open it. The app already works, but saves only on that device. The files on GitHub are public, but they are only the app. Your dives and photos are never stored there.

### Want the code private?

GitHub's free plan only hosts sites from **public** repositories. Making the repository private takes the site offline unless you pay for GitHub Pro. The free way is to host on Cloudflare Pages instead. Decide before you log dives, because each address keeps its own storage.

1. Unzip the download. If you already have a client ID or key, put it in `config.js` on your computer first.
2. Create an account at cloudflare.com. Go to **Workers & Pages > Create application > Get started > Drag and drop your files**.
3. Enter a project name, drag in the `dive-log` folder, and deploy. Your address is `https://PROJECTNAME.pages.dev/`.
4. Wherever this guide says `https://YOURNAME.github.io/dive-log/`, use that address. Where it says `https://YOURNAME.github.io`, use `https://PROJECTNAME.pages.dev`.
5. To change anything later, including `config.js`, edit the folder on your computer, open the project, press **Create a new deployment**, and upload the **whole folder**. Keep your filled-in `config.js` in it.

You can still keep a copy of the files in a private GitHub repository. Either way the app's address is open to anyone who has it, and a browser can always read the app's files. Your dives and photos are not in them.

## 2. Let it back up to Google Drive (Google, free)

1. Go to console.cloud.google.com and sign in with the Google account whose Drive you want to use. Create a project called `Dive log`.
2. Search for **Google Drive API** and press **Enable**.
3. Search for **Google Auth Platform** and press **Get started**. Enter an app name and your email, and choose **External** as the audience.
4. Under **Branding**, fill in these, then **Save**. Use your own address from step 1:
   - **Authorized domains:** `YOURNAME.github.io`
   - **Application home page:** `https://YOURNAME.github.io/dive-log/`
   - **Privacy policy link:** `https://YOURNAME.github.io/dive-log/privacy.html`
   - **Terms of service link:** `https://YOURNAME.github.io/dive-log/terms.html`
   - Leave the logo empty. Adding one can start a Google review.

   Then under **Audience**, press **Publish app**. It stays grey until Branding is complete. If you leave the app in testing, only people you list can sign in. If this is your own copy, put your name and contact in `privacy.html` and `terms.html` first.
5. Under **Clients**, press **Create client** and choose **Web application**. Under **Authorized redirect URIs**, add your address from step 1, **including the final slash**. Press **Create**.
6. Copy the **Client ID**. It ends in `.apps.googleusercontent.com`. Ignore the client secret: the app doesn't use it, and it should never go on GitHub.

## 3. Connect the two

1. On GitHub, open `config.js` and press the pencil.
2. Paste the client ID between the quotes, then **Commit changes**.
3. After a few minutes, reopen the app. A **Back up** button appears at the top. Press it, sign in, and allow access.

The app asks only for access to files it creates itself. It cannot see the rest of your Drive.

## 4. Add it to your phone or iPad

- **iPhone or iPad:** open the address in Safari, press **Share**, then **Add to Home Screen**.
- **Android:** open it in Chrome, open the menu, then **Add to Home screen** or **Install app**.

**Do this before logging dives.** On an iPhone, the Home Screen app and Safari keep separate storage, so dives logged in one don't show in the other until both have backed up.

Open it once from the icon while you have internet. After that it opens without a connection.

## Using it on a trip

- Log as normal with no signal. The button at the top counts what isn't backed up yet.
- On good internet, tap that button. Google asks you to sign in again after about an hour, so expect to do this each time.
- Until it says **Backed up**, this device has the only copy. Don't clear browser data or delete the icon, and keep your original photos.

## Getting a dive out of Suunto

In the Suunto app, open the dive and export both files:

- **JSON** holds the underwater route, tank pressure, depth and temperature.
- **FIT** adds your oxygen mix.

In the app, press **Log**, then **Choose files**, and pick both. You can choose many dives at once. Files from the same dive are combined, and a dive already in your log only gains what was missing.

To record a route, switch on **GPS** and **Dive route** in the watch's dive settings, and wait for the GPS arrow to turn green before you descend.

## Getting a dive out of Garmin or Atmos

- **Garmin:** on the Garmin Connect website, open the dive, press the gear icon, then **Export Original**. You get a zip. Choose the zip as it is, or the FIT file inside it.
- **Atmos:** in the ATMOS app, open the dive log, select your dives, and export them as **UDDF**. You don't need its FIT file as well: that one has no tank pressure and doesn't record the time zone, so dives abroad could show the wrong hour. Atmos files have no GPS, so type the site and location. Check the tank pressures against the ATMOS app.

Both go in the same way: **Log > Choose files**, or in a folder with everything else. These watches don't record an underwater route, so those dives show the depth profile only.

## Adding all your older dives at once

Best done on a computer, where your files already are.

1. Make one folder and put everything in it: Suunto JSON and FIT files, photos and videos. Subfolders are fine.
2. In the app, press **Log**, then **Add a folder of older dives**, and choose or drop the folder.
3. Check the result. Nothing is saved until you press **Add to my log**.

How it sorts:

- **Dives:** JSON and FIT files of the same dive are joined. Dives already in your log are not added twice.
- **Photos:** each goes to the dive it was taken during, give or take 20 minutes, using the time stored in the photo.
- **Wrong camera clock:** if many photos miss by a whole number of hours, the app offers to correct them.
- **No time in the photo:** it is matched only if it sits in a subfolder with exactly one dive.
- **Location and country:** filled in from GPS, using the nearest known dive area or a location you have already used.
- **Dive site:** yours to type, as many are only known locally. If a dive has its own subfolder, that name is suggested.

Use original photos. Copies sent through WhatsApp and similar apps usually lose the time. Camera raw files are skipped, so export those as JPEG first. Then press **Back up**, and the dives appear on your phone after it backs up too.

## Adding dives from a list (CSV)

For dives with no computer file, such as older ones in the PADI app.

1. In the app, press **Log**, then **Add older dives**, then **Get the CSV template**. It opens in Excel or Google Sheets.
2. Fill in one row per dive. Only the date is needed. Leave anything you don't know blank.
3. Save or download it as **CSV**, then choose it on the same page. You can choose it together with your dive computer files and photos.

| Column | What to write |
|---|---|
| Date | `2019-03-04` is safest. `04/03/2019` works too, and the app asks if it can't tell day from month |
| Visibility (1-4) | 1 under 5 m, 2 for 5 to 10 m, 3 for 10 to 20 m, 4 over 20 m |
| Current | None, Mild, Moderate or Strong |
| Species | Separate with semicolons: `Green turtle; Leaf sheep` |

- **Dives in both places** are joined when they are on the same day with nearly the same depth and length. You keep the computer's route and depths, plus your typed buddy, notes and species. This works in either order. They join if the day matches, the depth is within 1.6 m and the time is within 12 minutes. If only the day matches, the review page asks whether it is the same dive.
- **Dive center:** add it for a whole batch on the review page, or in a CSV column called Dive center. **Stats** lists the centers you have used. Tap one to see its dives.
- **Files from other apps** usually work. Feet, psi and Fahrenheit are converted, and columns the app doesn't know are kept in the notes.
- **Map pins:** dives with no GPS are pinned at the middle of their location. For a location the app doesn't know, open one of its dives, press **Edit dive** and tap the map. Every other dive there then uses that pin.
- **Without a time**, a photo is matched only if that was your only dive that day, and it gets no depth.

## Looking up species

Open a dive, press **Add a species**, then **Look it up with photos**. Needs internet.

- **Search** by common or scientific name, or **browse a group** to see what people have recorded within 100 km of that dive.
- Press **Use this** to fill in the name, group and a reference photo. Reference photos are labelled, credited, and replaced by your own photo if you add one.
- On the **Species** page, **Find reference photos** fills in every species you have no photo of. It only uses exact name matches, so you choose the rest.
- Photos you've chosen stay on the device and show without internet.

No key or account is needed. Names and photos come from iNaturalist. Browsing sends it the dive's location, rounded to about 10 km.

## Share pictures for social media

- **One dive:** open it and press **Share as a picture**.
- **A year, a trip, or everything:** open **Stats** and press **Share as a picture**.

Choose Story (tall) or Post, pick the photos, and hide the location or species if you like. On a phone, **Share** opens your apps. On a computer, save the picture. It's made on your device and needs no setup or internet.

## Share links for friends (optional, free)

A share link shows one dive, view only. Friends don't need to sign in. To switch it on:

1. In your project at console.cloud.google.com, go to **APIs & Services > Credentials**. Press **Create credentials**, then **API key**.
2. Open the key and restrict it in both ways. This matters, because the key is public:
   - **Application restrictions:** Websites. Add `https://YOURNAME.github.io/*`
   - **API restrictions:** only **Google Drive API**
3. Paste it into `config.js` as `googleApiKey`, then commit.

Then open a dive and press **Share a link**. You choose whether to include photos, the exact location, and your notes. Location is ticked at first and notes are not.

- The link is a separate copy in **Dive Log > Shared dives** in your Drive. Your log itself is never shared.
- Anyone who gets the link can open it, including people it is forwarded to.
- **Stop sharing** deletes the copy. It can't remove screenshots or anything someone already saved.

## Satellite pictures on the map (optional, free tier)

1. Create a free ArcGIS Location Platform account at location.arcgis.com. Leave pay-as-you-go off, so you can't be charged.
2. In the dashboard, create **API key credentials**. Under privileges, tick **Basemaps**. Under referrers, add `https://YOURNAME.github.io` (your own name, and without `/dive-log`), so the key only works there.
3. Copy the key. In the app, press **Look** and paste it into **Satellite map key**.

The key is saved with your log in your own Drive, not in the public files on GitHub. Don't put it in `config.js`. Keys last up to a year, so you'll need to make a new one when it expires. Satellite pictures need internet; without it you see the coastline map.

## Sharing it with a buddy

**Easy way:** send them your address. They sign in with their own Google account and their log goes to their own Drive. You can't see each other's dives.

**Their own copy:** in your repository, open **Settings** and tick **Template repository**. They press **Use this template** and follow this guide from step 1.4, emptying the client ID in `config.js` first and adding their own.

## Changing the look

Press **Look** in the app to change the title, colours, rating icon, map pin and header picture. This is saved with your log and appears on your other devices.

The Home Screen icon is different: replace the four files in `icons`, keeping their names and sizes, then remove the icon from your phone and add it again. Back up first.

## Updating the app later

Upload the new files to the same GitHub repository. They replace the old ones. **Leave out `config.js`**, or your client ID and key will be wiped. If your `config.js` is from an older version without a `googleApiKey` line, add that line by hand, as shown in the new file. Your dives aren't affected. Then close every window of the app and open it again.

## If something goes wrong

| You see | Do this |
|---|---|
| `redirect_uri_mismatch` | The address in step 2.5 must match exactly, including `https://` and the final slash. Changes can take a while to apply. |
| "Drive API is not switched on" | Repeat step 2.2, then wait a few minutes. |
| No **Back up** button | The client ID in `config.js` is missing, or the change hasn't gone live yet. |
| A share link says the dive is no longer shared | Check `googleApiKey` and its two restrictions. Changes can take a few minutes. |
| An update doesn't show | Close every window of the app and open it again. |
| Something deleted by mistake | Deleted pictures go to Drive's trash. Earlier versions of `dive-log.json` are under **Manage versions** in Drive for a limited time. |

## License

Free for personal and other noncommercial use under the PolyForm Noncommercial License 1.0.0. See `LICENSE.md`. To change the name on it, edit the first line of that file.

Not covered by that license: the fonts Figtree and Familjen Grotesk (SIL Open Font License, texts in `fonts`) and the map outlines from Natural Earth (public domain).
