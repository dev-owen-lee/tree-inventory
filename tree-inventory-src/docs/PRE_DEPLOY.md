# Pre-deploy owner checklist

Living master list of owner work to finish **once**, right before the next production deploy. Add checks here as later tickets land. Do not treat this as done until every open item below is checked on the live site.

Commands are for cmd.

Related: [AUDIT.md](./AUDIT.md), [prd/prd-backend-admin-login.md](./prd/prd-backend-admin-login.md), [prd/prd-store-checkout-trust.md](./prd/prd-store-checkout-trust.md).

## How to keep this list

- After each ticket, add any new Heroku vars, Vercel vars, CORS origins, or live checks this file does not already cover.
- Leave completed setup notes in place so the next deploy still has the how-to.
- Check items off only after they are true in production, not when the code is merely local.

## Still in code before this deploy

These are leftovers from admin login. Finish them in the repo before the owner deploy steps.

- [ ] Remove the footer **Admin** link in `src/components/Footer.js`. `/admin` should still work if you type the URL.
- [ ] Allow the production Vercel hostname in CORS. Current live production URL: `https://maple-grove-permaculture-owenleedevs-projects.vercel.app`. Either add it to `backend/server.js` or set Heroku `CORS_ORIGINS` (step 4).
- [ ] The old preview origin `https://maple-grove-permaculture-jqm8i27p9-owenlee-dev.vercel.app` is dead. It can stay or be removed; it is not a live site.

## Live addresses used below

- Public site: `https://www.maplegrovepermaculture.com`
- Apex site: `https://maplegrovepermaculture.com` (currently redirects to `www`)
- Production Vercel URL: `https://maple-grove-permaculture-owenleedevs-projects.vercel.app`
- API: `https://backend-tree-inventory-49ff5a1c951a.herokuapp.com`
- Heroku app name: `backend-tree-inventory`
- Vercel project: `maple-grove-permaculture` under `owenleedevs-projects`

A **CORS origin** is the site address in the browser bar, including `https://`, with no path. The Heroku API URL is not an origin. The origin is the page that calls the API.

## 1. Pick a new admin password

The old password lived in the frontend env, so treat it as public.

- [ ] Choose a new password you have not used on this site.
- [ ] Keep the same username if you want. The username is not the secret. The password is.
- [ ] Do not put the new password in `tree-inventory-src/.env`, Vercel, or any `REACT_APP_` variable.

## 2. Set the Heroku backend secrets

These belong only on Heroku app `backend-tree-inventory`. As of this writing they are not set there yet.

Generate a session secret:

```text
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy the hex string. Then set the three vars. Replace the placeholders. If the password has spaces or `&`, wrap that value in double quotes.

```text
heroku config:set ADMIN_USERNAME=your-username ADMIN_PASSWORD=your-new-password SESSION_SECRET=paste-the-hex-here -a backend-tree-inventory
```

Confirm the names exist:

```text
heroku config -a backend-tree-inventory
```

- [ ] `ADMIN_USERNAME` is listed.
- [ ] `ADMIN_PASSWORD` is listed.
- [ ] `SESSION_SECRET` is listed.

If any of those three is missing, live login will fail. Heroku restarts the app when config changes. You still need to deploy the new backend code after that.

Add later tickets' Heroku vars here when they appear.

## 3. Remove the old frontend admin vars

On this project, Vercel currently has **no** environment variables. The old admin username and password were baked in from the local frontend `.env` at the last `vercel --prod`.

Check both places anyway.

Vercel dashboard: [https://vercel.com/owenleedevs-projects/maple-grove-permaculture/settings/environment-variables](https://vercel.com/owenleedevs-projects/maple-grove-permaculture/settings/environment-variables)

- [ ] If `REACT_APP_ADMIN_USERNAME` or `REACT_APP_ADMIN_PASSWORD` is listed, delete both.
- [ ] Open `tree-inventory-src/.env` and confirm those two names are gone. The live build uses this file when you run `vercel --prod` from your machine.
- [ ] Those old values leave the public JS only after a new frontend deploy (step 6).

Add later tickets' Vercel or frontend env cleanup here when they appear.

## 4. Confirm the live CORS origins

Do this in the browser and in Vercel, then compare the result to the backend allowlist.

**Where to look**

1. Open Chrome and go to [https://www.maplegrovepermaculture.com](https://www.maplegrovepermaculture.com). The address bar should stay on `https://www.maplegrovepermaculture.com`. That origin is `https://www.maplegrovepermaculture.com`.
2. Go to [https://maplegrovepermaculture.com](https://maplegrovepermaculture.com). It currently redirects to `www`. After the redirect, the origin is still `https://www.maplegrovepermaculture.com`. Keep the apex origin on the allowlist anyway.
3. Open [https://maple-grove-permaculture-owenleedevs-projects.vercel.app](https://maple-grove-permaculture-owenleedevs-projects.vercel.app). If the Maple Grove site loads, that origin is `https://maple-grove-permaculture-owenleedevs-projects.vercel.app`.
4. Open Vercel Domains: [https://vercel.com/owenleedevs-projects/maple-grove-permaculture/settings/domains](https://vercel.com/owenleedevs-projects/maple-grove-permaculture/settings/domains). Every domain listed there is a possible live origin. Copy each one with `https://` and no trailing slash.

**What the backend currently allows**

In `tree-inventory-src/backend/server.js`:

- `https://maplegrovepermaculture.com`
- `https://www.maplegrovepermaculture.com`
- `https://maple-grove-permaculture-jqm8i27p9-owenlee-dev.vercel.app`
- `http://localhost:3000`
- anything extra in Heroku `CORS_ORIGINS`

**How to decide**

- [ ] Every origin you actually use for the live site is on that allowlist, or is listed in Heroku `CORS_ORIGINS`.
- [ ] If you open admin on the `.vercel.app` production URL, that origin is allowed.

Until the production Vercel hostname is added in code, set it on Heroku:

```text
heroku config:set CORS_ORIGINS=https://maple-grove-permaculture-owenleedevs-projects.vercel.app -a backend-tree-inventory
```

If Vercel Domains shows any extra hostname, add it to `CORS_ORIGINS` as a comma-separated list with no spaces, or add it in `server.js`.

Add later tickets' new origins here when they appear.

## 5. Deploy backend, then frontend

Deploy both close together. After the new backend is live, the old frontend admin page can still show a local login, but the API will reject it.

Store checkout also depends on both deploys. The new backend closes the old public write routes. The old storefront still calls those routes, so checkout will fail until the new frontend is live. The new storefront calls the new complete and e-transfer routes, so it will fail until the new backend is live.

Backend, from repo root `c:\Users\BrainBlast\Documents\GitHub\tree-inventory`:

```text
heroku login
git push https://git.heroku.com/backend-tree-inventory.git main
```

If that remote is already named `heroku`:

```text
git push heroku main
```

Wait until the push finishes and the app is up.

Frontend, from `c:\Users\BrainBlast\Documents\GitHub\tree-inventory\tree-inventory-src`:

```text
npm run build
vercel --prod
```

- [ ] Heroku deploy finished.
- [ ] Vercel production deploy finished.
- [ ] Hard-refresh the live site with Ctrl+F5.

## 6. Verify admin login on the live site

Use a private Chrome window.

- [ ] Open [https://www.maplegrovepermaculture.com/admin](https://www.maplegrovepermaculture.com/admin).
- [ ] Sign in with the old password. You should stay on the Sign in card and see `Invalid username or password`.
- [ ] Sign in with the new username and password. Pending e-transfers, coupons, and event tools should load.
- [ ] Click **Log out**. The Sign in card should come back.
- [ ] Refresh `/admin`. Admin data should stay hidden.
- [ ] If you use the Vercel production URL, repeat the successful login on [https://maple-grove-permaculture-owenleedevs-projects.vercel.app/admin](https://maple-grove-permaculture-owenleedevs-projects.vercel.app/admin).

## 7. Confirm CORS and the session cookie in the browser

Do this on the live `/admin` page after a successful login.

1. Press F12.
2. Open the **Network** tab.
3. Check **Preserve log**.
4. Sign in again if needed.
5. Click the request whose URL ends in `/admin/login`.
6. Under **Request Headers**, find `Origin`. It should be exactly the site you are on, for example `https://www.maplegrovepermaculture.com`.
7. Under **Response Headers**, confirm `Access-Control-Allow-Origin` is that same origin, and `Access-Control-Allow-Credentials` is `true`.
8. Open the **Application** tab, then **Cookies**.
9. Select `https://backend-tree-inventory-49ff5a1c951a.herokuapp.com`.
10. You should see `mg_admin_session` with HttpOnly and Secure checked. SameSite should be `None`.

- [ ] Login request `Origin` matches the live site.
- [ ] Response allows that origin and credentials.
- [ ] `mg_admin_session` is present with HttpOnly, Secure, and SameSite `None`.

If login succeeds locally but fails live, start here. A missing origin, missing credentials header, or a cookie that is not `SameSite=None` will block the live session.

## 8. Confirm CORS from cmd after deploy

Allowed origin should echo back:

```text
curl -sI -H "Origin: https://www.maplegrovepermaculture.com" https://backend-tree-inventory-49ff5a1c951a.herokuapp.com/admin/session
```

Look for:

```text
Access-Control-Allow-Origin: https://www.maplegrovepermaculture.com
Access-Control-Allow-Credentials: true
```

A random other site should not be allowed:

```text
curl -sI -H "Origin: https://example.com" https://backend-tree-inventory-49ff5a1c951a.herokuapp.com/admin/session
```

`Access-Control-Allow-Origin` should not be `https://example.com`, and it should not be `*`.

If you also use the Vercel production URL, repeat the first curl with that origin.

- [ ] Live `www` origin is echoed back with credentials.
- [ ] `https://example.com` is not allowed.
- [ ] Production Vercel origin is echoed back if you use that URL.

Before this backend is deployed, the live API still returns `Access-Control-Allow-Origin: *`. After deploy, that star should be gone.

## 9. Confirm a signed-out caller cannot read admin data

In a private window:

- [ ] Open [https://backend-tree-inventory-49ff5a1c951a.herokuapp.com/google-sheets/pending-etransfers](https://backend-tree-inventory-49ff5a1c951a.herokuapp.com/google-sheets/pending-etransfers). You should see `{"error":"Unauthorized"}`. You should not see names, emails, or order rows.
- [ ] Open [https://backend-tree-inventory-49ff5a1c951a.herokuapp.com/google-sheets/coupons](https://backend-tree-inventory-49ff5a1c951a.herokuapp.com/google-sheets/coupons). That should be unauthorized too.
- [ ] Open [https://backend-tree-inventory-49ff5a1c951a.herokuapp.com/google-sheets/valid-coupons](https://backend-tree-inventory-49ff5a1c951a.herokuapp.com/google-sheets/valid-coupons). The public advertised list can stay open.

## 10. Confirm the public store still works

Use the live `www` site, still signed out of admin.

- [ ] Open [https://www.maplegrovepermaculture.com/store](https://www.maplegrovepermaculture.com/store). The catalog should load from the sheet.
- [ ] If you currently have advertised coupons, the Current Sales section should still show those codes.
- [ ] Add an item, open Cart, and apply a known private coupon code. It should still apply.
- [ ] Open checkout with an item in the cart. The e-transfer form should appear without waiting on a card payment form.
- [ ] Switch checkout to credit card. The card form should load.
- [ ] Checkout should still reach the thank-you page. Use a real small order only if you are willing to refund it. Prefer e-transfer for that check so you can cancel it in admin afterward.
- [ ] If you placed a pending e-transfer, sign in to `/admin`, cancel that order, and confirm the Store sheet inventory went back up for that item and size.
- [ ] Open Events and confirm a public event still loads and signup still starts.
- [ ] Open Services, pick a rental, and confirm availability still loads.
- [ ] If you complete a paid rental booking, Order-Reports should still get a row. An e-transfer rental should also land in Pending-E-Transfers.

## 11. Footer check

- [ ] After the frontend deploy, scroll to the bottom of the live homepage. The Admin link should be gone.
- [ ] `/admin` should still work if you type the URL.

## 12. Confirm the old public store write routes are closed

After the backend deploy, these live API calls should fail. Use cmd.

```text
curl -s -o NUL -w %{http_code} -X POST https://backend-tree-inventory-49ff5a1c951a.herokuapp.com/google-sheets/add-report
curl -s -o NUL -w %{http_code} -X POST https://backend-tree-inventory-49ff5a1c951a.herokuapp.com/google-sheets/update-inventory
curl -s -o NUL -w %{http_code} -X POST https://backend-tree-inventory-49ff5a1c951a.herokuapp.com/google-sheets/add-pending-etransfer
curl -s -o NUL -w %{http_code} -X POST https://backend-tree-inventory-49ff5a1c951a.herokuapp.com/google-sheets/admin/restock-inventory
```

- [ ] `add-report` returns `403`.
- [ ] `update-inventory` returns `403`.
- [ ] `add-pending-etransfer` returns `403`.
- [ ] Signed-out `admin/restock-inventory` returns `401`.

## Checks added by later tickets

Add new live checks here as tickets land. Keep the how-to with each check.

- [ ] _(none beyond steps 5, 10, and 12)_

## If something fails

- **Sign in says invalid password:** Heroku is missing `ADMIN_USERNAME`, `ADMIN_PASSWORD`, or `SESSION_SECRET`, or the values do not match what you typed.
- **Sign in looks successful, then admin data does not load:** check step 7. The live origin is missing from CORS, or the cookie was not stored.
- **Works on `www`, fails on the `.vercel.app` URL:** that Vercel origin is not on the allowlist yet.
- **Store catalog fails after backend deploy:** hard-refresh, then check the Network tab for the `store-data` request. The public store routes should still return 200 without a cookie.
- **Checkout fails after backend deploy:** confirm the new frontend is live too. The old storefront still posts to `add-report` and `update-inventory`, and those routes now return 403.
- **Admin cancel does not restore stock:** confirm you are signed in, then check the Network tab for `admin/restock-inventory`. A 401 means the session cookie did not go with the request.
