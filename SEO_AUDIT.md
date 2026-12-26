# CSAS Website SEO Baseline

Audit date: 26 December 2026  
Primary market assumption: Caloocan and Metro Manila, Philippines, based on the address currently shown on the Contact page. Confirm the service area before creating location pages or making stronger local claims.

## Initial keyword map

This is a qualitative starting map based on the current site and a manual search-result review. It does not include search-volume or ranking-difficulty estimates; those need a keyword platform or Search Console data.

| Page | Primary intent and phrase ideas | Notes |
| --- | --- | --- |
| Home | exhibition booth design and fabrication; custom booth design; booth fabrication Metro Manila | Lead with the service the site actually describes. Keep the main title and H1 aligned. |
| About | Creative Advertising; Creative Advertising Metro Manila | Brand and company information. Add verified experience, workshop, and service-area details when available. |
| CA | CA business unit; Creative Advertising CA | Current page does not explain what CA means or its actual services. Keep targeting branded terms until approved service details are supplied. |
| CW | CW business unit; Creative Advertising CW | Same information gap as CA. |
| CM | CM business unit; Creative Advertising CM | Same information gap as CA. |
| PTERS | PTERS business unit; Creative Advertising PTERS | Same information gap as CA. |
| Services | exhibition booth fabrication; booth design and installation; branded event displays; signage and retail displays | The service page supports these topics; separate service pages can be considered after the offerings are confirmed. |
| Portfolio | exhibition booth portfolio; custom booth projects; branded display projects | Add project names, client approval, location, brief, and outcome to individual case studies where available. |
| Contact | booth design company Caloocan; exhibition booth fabrication Metro Manila contact | Local targeting depends on accurate public contact details and service coverage. |

## Competitor review

Reviewed public pages in the Philippine exhibition and display market:

- [Brand Me MNL](https://www.brandmemnl.com/booths) groups booth design, fabrication, printing, signage, lighting, and installation on one focused page and explains its proposal process.
- [Workhaus Advertising](https://www.workhausph.com/) foregrounds booth fabrication, its Manila location, portfolio, and company experience.
- [Benew Designs](https://benewdesigns.com.ph/) combines exhibition design and fabrication with project proof, venue experience, and clear delivery steps.

Useful patterns for CSAS: name the service in plain language, show real finished work, explain what is included from concept to installation, state the service area and contact details, and support claims with approved project evidence. These observations describe the reviewed pages; they are not a claim about competitor rankings.

## On-site changes made

- Rewrote unique page titles and meta descriptions for Home, About, the four unit pages, Services, Portfolio, and Contact around the existing content and Metro Manila location.
- Added canonical URLs for those public pages using `https://creativeadvertising.vercel.app` as the production origin.
- Added `sitemap.xml` for the main public pages and linked it from `robots.txt`.
- Marked the query-driven `project.html` shell `noindex, follow` because its project content is injected client-side and its source title and description are generic.
- Existing pages have a mobile viewport declaration, one main H1, responsive styles, descriptive alt text on content images, and site navigation links. Dynamic project images receive alt text from the project title in `project-view.js`.

## Findings and next steps

1. The four business-unit pages still contain generic copy such as “Core service” and “The main service provided by the [unit]”. Replace that with approved descriptions before targeting non-branded unit keywords.
2. The Contact page source contains placeholder email and phone values (`ez@example.com` and `+63 000 000 0000`). Verify and replace them before relying on local SEO or publishing structured business contact data.
3. Keep the existing `.html` URL paths for now. They are readable and linked throughout the site; changing them would need redirects and a URL migration plan.
4. Use real project case studies and specific image descriptions as materials are approved. Avoid adding client names, locations, performance claims, or service claims without confirmation.
5. The root contains `google930578d7a6fd7585.html`, a Google verification file. Its ownership and status cannot be confirmed from the repository. A company-authorized account owner should verify the correct Search Console property and submit `https://creativeadvertising.vercel.app/sitemap.xml`.
6. This was a source-level technical review, not a live Lighthouse/Core Web Vitals run. Check mobile performance, crawl/index status, and search queries in the authorized Search Console property after deployment.

## Research sources

- [Brand Me MNL — Exhibit Booth Design & Fabrication](https://www.brandmemnl.com/booths)
- [Workhaus Advertising](https://www.workhausph.com/)
- [Benew Designs](https://benewdesigns.com.ph/)
