# Lewingtons Mastic website

A new website for Lewingtons Mastic Ltd, a mastic and sealant contractor in Wickford, Essex.
It keeps the black and gold and the page order of the current site, with a more modern,
commercial look. It is not live yet: the owner needs to approve it first.

| What the owner asked for | Where it is |
|---|---|
| Click his email to contact him | A full-width section with the address in large type. Clicking it opens a message with prompts for the job. There is also an "Email us" button at the top and an email button in the phone header |
| Customers type their own email to be contacted | "Enquire now": one box and one button. Name, phone and job details are optional |
| Realistic commercial buildings | Real photographs of commercial buildings behind the opening section, the email section and the Services page. The owner's own project photos show his work |
| 100 for SEO on any device | Lighthouse gives 100 for SEO, accessibility and best practices on all three public pages, at seven screen sizes from a small phone to 4K |

## See it on your computer

You need [Node.js](https://nodejs.org) 20 or newer. There is nothing to install.

```
cd 07-lewingtons-mastic-website
npm start
```

Then open <http://localhost:4173>. The form works in this preview, but nothing is sent: it
prints what it receives in the terminal.

## Put it online

Follow [GO-LIVE.md](GO-LIVE.md). It covers the hosting, the web address, a test of the form
and how to go back to the old site if anything goes wrong.

## Change something

The pages are plain HTML in `site/`. There is no build step, so what you edit is what goes live.

| To change | Edit |
|---|---|
| Wording | The page in `site/`: `index.html`, `services.html` or `privacy.html` |
| Phone number | Find and replace `07956 042718` and `+447956042718` in every page in `site/` and in `business.json` |
| Email address | Find and replace `info@lewingtonsmastic.com` in every page in `site/` and in `business.json`. **Then change it in Netlify too**, as in step 2 of [GO-LIVE.md](GO-LIVE.md), or enquiries from the form still go to the old address |
| Address or company details | Every page in `site/` (the two descriptions at the top of `index.html` also name the town), and `business.json` |
| The menu | The top of every page in `site/`. It is written there twice: first for computers, then for phones |
| Colours, sizes and spacing | `site/assets/css/site.css`. The brand colours are at the top |
| A photo | Save a copy about 1,600 pixels along the longer side, or smaller if it is still over 420 KB. Add it to `site/assets/img/` **under a new file name**, then change `src`, `srcset` (browsers choose from this first), `width`, `height` and `alt` in the page, and in Our Projects the link around the photo. Phones keep the old picture for a year if the name stays the same |

The phone number, address, header and footer appear on every page. `npm test` tells you if one
was missed. It cannot see how a page looks, so after any change look down every page as well.

## Checks

```
npm test                                          # every page, in about a second
npm run score                                     # Lighthouse, 3 pages on 7 screens
npm run score -- https://www.lewingtonsmastic.com   # the same, on the live site
```

`npm test` looks for dead links, missing titles and descriptions, a phone number, address, header
or footer that differs between pages, a form Netlify would not recognise, a mistake in the script,
and anything that would hide the site from Google or contact another company's server.

`npm run score` needs Chrome and Node.js 22.19 or newer. Netlify's preview links are hidden from
Google on purpose, so they can never score 100 for SEO: score the real address instead. On a free
Netlify account, best practices can show 92 there instead of 100. The cause is the script for
Netlify's badge, and [GO-LIVE.md](GO-LIVE.md) says how to switch it off.

## How it is built

- **It works without JavaScript.** The menu, photos and form are plain HTML. The one small script
  adds friendlier form messages, the photo viewer and the moving gold lines.
- **No cookies, no tracking and nothing loaded from other companies.** The privacy notice says so,
  so check it again if you ever add analytics, a map or a video.
- **Enquiries go through Netlify Forms.** There is no server or database to look after.

## Photos and fonts

The Our Projects, Services and About photos are the owner's own, from his current site. The
building photos behind the headings are from Pexels, which allows free commercial use:

| Where | Photo |
|---|---|
| Home page, top | [Modern office buildings](https://www.pexels.com/photo/modern-office-buildings-facades-14301470/) by Streets Square |
| Home page, email section | [Building in shadow and sunlight](https://www.pexels.com/photo/building-in-shadow-and-sunlight-10220349/) by Francesco Ungaro |
| Services page, top | [Light in office building](https://www.pexels.com/photo/light-in-office-building-19954875/) by Carsten Ruthemann |

They do not show Lewingtons Mastic's work, and the footer of every page says so.
Do not add stock photos to Our Projects.

The fonts are Saira and a trimmed copy of Raleway, both under the SIL Open Font License. The
licences are beside them in `site/assets/fonts/`.
