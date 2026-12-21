# Creative Advertising website: setup

1. Unzip, then drag the `ezra-project` folder onto the Vercel dashboard (Add New > Project). The site works right away.
2. To save inquiries and use the admin page, connect an Upstash Redis database:
   Vercel project > Storage > Create > Upstash Redis > Connect to this project. Confirm the project has `KV_REST_API_URL` and `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`) set in its Environment Variables.
   Both Redis variables in the selected pair are required. If you use more than one Vercel project/domain, connect each project to the same Redis database and set the same pair of variables in each project; otherwise each deployment has a separate photo library. Redeploy after changing environment variables.
3. In Resend, create a sending API key from **API Keys > Create API Key**. Add these variables in Vercel under **Project > Settings > Environment Variables**:
   - `RESEND_API_KEY`: the secret key Resend shows when you create the API key.
   - `INQUIRY_NOTIFICATION_EMAIL`: the inbox that should receive inquiry notifications.
   - `RESEND_FROM_EMAIL`: the sender address, for example `Creative Advertising <inquiries@your-verified-domain.com>`. Verify the sending domain in Resend first; the sender address must belong to a verified domain.
   - `ADMIN_PASSWORD`: a long password you choose for the admin page.
   Keep `RESEND_API_KEY` server-side; do not add a `NEXT_PUBLIC_` or `VITE_` prefix. Select the environments you deploy to, save, then redeploy for the variables to take effect.
4. Open `your-site.vercel.app/admin.html` and log in. You can read inquiries and edit services and projects.

The quote form submits to `/api/inquiry`. Inquiries are saved to Redis first, then an email notification is sent through Resend. If Resend is not configured or sending fails, the inquiry remains saved and the form reports that the email notification could not be sent.
Replace the placeholder contact details (email, phone, address) in `contact.html`.

## Resend setup

1. Create or sign in to your account at [resend.com](https://resend.com/).
2. Open **API Keys** in the Resend dashboard, choose **Create API Key**, give it a name such as `creative-advertising-vercel`, and choose **Sending access**. Copy the key when it is shown; keep it private.
3. To send notifications to your own inbox from production, add a domain under **Domains** in Resend and publish the DNS records Resend provides. Wait until it shows as verified, then use an address at that domain in `RESEND_FROM_EMAIL`.
4. Add the three Resend variables above in Vercel and redeploy.

Resend's free plan currently includes up to 3,000 emails per month and 100 per day. [See Resend pricing](https://resend.com/pricing).
