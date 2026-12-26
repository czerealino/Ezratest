# Creative Advertising website: setup

1. Unzip, then drag the `ezra-project` folder onto the Vercel dashboard (Add New > Project). The site works right away.
2. To save inquiries and use the admin page, connect an Upstash Redis database:
   Vercel project > Storage > Create > Upstash Redis > Connect to this project. Confirm the project has `KV_REST_API_URL` and `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`) set in its Environment Variables.
   Both Redis variables in the selected pair are required. If you use more than one Vercel project/domain, connect each project to the same Redis database and set the same pair of variables in each project; otherwise each deployment has a separate photo library. Redeploy after changing environment variables.
3. Add `ADMIN_PASSWORD` in Vercel under **Project > Settings > Environment Variables**. Choose the environments you deploy to, then redeploy for the variable to take effect.
4. Open `your-site.vercel.app/admin.html` and log in. You can read inquiries and edit services and projects.

The quote form submits to `/api/inquiry`. Inquiries are saved to Redis and can be reviewed in the admin page.
Replace the placeholder contact details (email, phone, address) in `contact.html`.
