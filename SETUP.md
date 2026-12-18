# Creative Advertising website: setup

1. Unzip, then drag the `ezra-project` folder onto the Vercel dashboard (Add New > Project). The site works right away.
2. To save inquiries and use the admin page, connect an Upstash Redis database:
   Vercel project > Storage > Create > Upstash Redis > Connect to this project. Confirm the project has `KV_REST_API_URL` and `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`) set in its Environment Variables.
3. Project > Settings > Environment Variables: add `ADMIN_PASSWORD` with a long password you choose. Then redeploy (drag the folder again).
4. Open `your-site.vercel.app/admin.html` and log in. You can read inquiries and edit services and projects.

The quote form submits to `/api/inquiry`. It reports an error if the API or database is unavailable; it does not claim the inquiry was saved unless the database confirms the write.
Replace the placeholder contact details (email, phone, address) in `contact.html`.
