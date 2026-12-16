# Creative Advertising website: setup

1. Unzip, then drag the `ezra-project` folder onto the Vercel dashboard (Add New > Project). The site works right away.
2. To save inquiries and use the admin page, add a free database:
   Vercel project > Storage > Create > Upstash Redis (free) > Connect to this project.
3. Project > Settings > Environment Variables: add `ADMIN_PASSWORD` with a long password you choose. Then redeploy (drag the folder again).
4. Open `your-site.vercel.app/admin.html` and log in. You can read inquiries and edit services and projects.

Without the database, the quote form opens the visitor's email app instead.
Replace the placeholder contact details (hello@example.com, phone, address) in `contact.html` and `script.js`.
