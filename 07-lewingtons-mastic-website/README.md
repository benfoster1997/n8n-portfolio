# Lewingtons Mastic website

A new website for Lewingtons Mastic Ltd, a mastic and sealant contractor in Wickford, Essex.
It keeps the black and gold and the page order of the current site, with a more modern,
commercial look. It is not live yet: the owner needs to approve it first.

| What the owner asked for | Where it is |
|---|---|
| A specialist contractor | The wording is about specifications, programmes and sealant packages. The Services page has the typical scope of each package, the steps from tender to handover, and technical questions |
| "Commercial Refurbishment & Fit-Out" and "Residential Developments" | The names of the second and third services, on every page |
| St Peter's Street, St Albans, and Red Lodge, Suffolk | First in Our Projects, each with his photos, the contractor or developer and the work |
| Dolphin Square and Sloane Street | Next in Our Projects, and named under About us. Each stands on a drawing until his photo arrives |
| A prominent "Request a quotation" button | At the top of both main pages, and in sight as you scroll: in the header on computers and tablets, and at the bottom of the screen on phones until you reach the form. The form has optional boxes for the project, the package and the tender return date |
| Click his email to contact him | A full-width section with the address in large type. Clicking it opens a message with prompts for a tender enquiry. There is also an "Email us" button at the top and an email button in the phone header |
| Customers type their own email to be contacted | "Request a quotation": one box and one button. Everything else is optional |
| Realistic commercial buildings | A detailed 3D model of a commercial building at the top of every main page, a photograph of one behind the email section, and his own project photos |
| A 3D interactive website | On the home page the camera flies over the building as you scroll. Its joints light up in gold under the mouse, and the lights come on inside. Below it, a joint between two brick walls is prepared, filled and tooled as you scroll. At the end you can turn it, change the sealant colour and open and close the joint. The bricks are cut out of his own photo of the St Albans job |
| 100 for SEO on any device | Lighthouse gives 100 for SEO, accessibility and best practices on all three public pages, at seven screen sizes from a small phone to 4K |

## See it on your computer

You need [Node.js](https://nodejs.org) 20.10 or newer. There is nothing to install.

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
| Phone number | Find and replace `07956 042178` and `+447956042178` in every page in `site/` and in `business.json` |
| Email address | Find and replace `info@lewingtonsmastic.com` in every page in `site/` and in `business.json`. **Then change it in Netlify too**, as in step 2 of [GO-LIVE.md](GO-LIVE.md), or enquiries from the form still go to the old address. The automatic email to customers is sent from this address too. If the new one does not end in `@lewingtonsmastic.com`, first add its domain in Resend and make a new key, as in step 5 there, or customers stop getting that email. It cannot be sent from a Gmail or Outlook address. If the new address is longer, make the type smaller under `.address` in `site.css`: for 28 letters, change 12.9 to 14.6 and 13 to 14.7 |
| The automatic email to customers | The words near the top of `netlify/functions/confirm-request.mjs`. The phone number, email address and company line in it come from `business.json`. The list of what to send is on the home page and the Services page too, so change it there as well. Never put in anything the customer typed, not even their name, or strangers could use the form to send their own messages |
| Address or company details | Every page in `site/` (in `index.html`, the two descriptions at the top and "About us" also name the town), and `business.json`. If the company is VAT registered, add "VAT number GB ..." at the end of the company line in the footer of every page |
| The work he does | The "Typical scope" lists in `services.html`. The sentences above those lists and the three service boxes on `index.html` name some of the same work, so change those too |
| The areas he covers | Add `<p class="lead">We work in ...</p>` straight after the "Contact details" heading in `index.html` and `services.html`. The titles Google shows for both pages say "Essex & London" |
| The menu | The top of every page in `site/`. It is written there twice: first for computers, then for phones |
| Colours, sizes and spacing | `site/assets/css/site.css`. The brand colours are at the top |
| A photo | Save a **JPG** copy about 1,600 pixels along the longer side, or smaller if it is still over 420 KB. Most browsers cannot show the HEIC photos that iPhones take. Add it to `site/assets/img/` **under a new file name without spaces**, then change `src`, every name in `srcset` (browsers choose from this first), `width`, `height` and `alt` in the page, and in Our Projects the link around the photo. The pictures at the top of the pages are taken from the 3D model, so to change those see [3d/README.md](3d/README.md). Phones can keep the old picture for a day if the name stays the same |
| Dolphin Square and Sloane Street, once the photos arrive | In Our Projects, copy a whole `<figure class="tile two">` and paste it in place of the `<article>` with the project's name. Change its photo as in the row above, the link too, and its `alt` and caption, for example "Dolphin Square, Pimlico". Wide photos fit best. For a tall one, write `class="tile two high"` to keep the top of the building |
| A project he may not show | St Albans and Red Lodge: delete the whole `<article class="case ...">` from Our Projects, and take the 41 apartments out of "About us". The bricks in the 3D joint come from the same St Albans photo, so ask about that too. If the answer is no, either make the joint from another brick photo of his ([3d/README.md](3d/README.md) says how) and take its picture again, or take all of the 3D out, the moving building too: do what "To remove it" says under "How it is built" and delete everything named there, above all `assets/3d`. Then delete the whole `<section class="joint" ...>` from `index.html` and the `sealed-joint-...` files from `site/assets/img/`, and at the foot of every page write "The building at the top of our pages is a 3D model". Any other: do not just delete it, because that leaves a hole. Put another of his photos in its place. Do the same beside the services on `index.html` and `services.html` (landmark building, staircase, apartments) and beside "About us" (office). Then delete the old files (`project-...`, and `service-...` or `about-...`) from `site/assets/img/`, because anyone can still open them: `npm test` names any page that still uses one. If it is Dolphin Square or Sloane Street, take its name out of "About us" too. If the wide photo then shows mostly sky, take the word `high` out of its `class` |

The phone number, address, header and footer appear on every page. `npm test` tells you if one
was missed, or if a photo is in a format that most browsers cannot show. It cannot see how a page
looks, so after any change look down every page as well.

## Checks

```
npm test                                          # every page, in about a second
npm run score                                     # Lighthouse, 3 pages on 7 screens
npm run score -- https://www.lewingtonsmastic.com   # the same, on the live site
```

`npm test` looks for dead links, missing titles and descriptions, a phone number, address, header
or footer that differs between pages, a photo most browsers cannot show, a form Netlify would not
recognise, a mistake in the script, and anything that would hide the site from Google or contact
another company's server. It also tries out the automatic email, without sending one.

`npm run score` needs Chrome and Node.js 22.19 or newer. Netlify's preview links are hidden from
Google on purpose, so they can never score 100 for SEO: score the real address instead. On a free
Netlify account, best practices can show 92 there instead of 100. The cause is the script for
Netlify's badge, and [GO-LIVE.md](GO-LIVE.md) says how to switch it off.

## How it is built

- **It works without JavaScript.** The menu, photos and form are plain HTML. One small script, `site.js`,
  adds friendlier form messages, the photo viewer and the moving gold lines, and fetches the 3D.
- **The 3D comes after the page is ready,** so it does not slow it down, and only on devices with a graphics
  chip. `stage.js` runs it, `tower.js` draws the building, `joint.js` draws the joint, and `film.js` says what
  happens when. They use the browser's own 3D drawing (WebGL). Three free scripts by others, in
  `assets/js/lib/`, tie it to the scrolling: GSAP, its ScrollTrigger, and Lenis, which smooths a mouse wheel.
  All of it together is about half a megabyte. If the device is slow, the picture gets a little less sharp
  instead of jerky.
- **Without it, nothing is missing.** If a file does not arrive or is damaged, the device cannot show 3D or the
  visitor saves data, the same places show still pictures of the same model. A visitor who has asked for less
  movement gets those too, and a joint that moves only when they move it.
- **How the 3D was made,** and how to change it, is in [3d/README.md](3d/README.md). **To remove it,** delete the
  part of `site.js` that starts "3D:", up to the line that starts "Menu underline". The still pictures and all the
  words stay. Then `tower.js`, `joint.js`, `film.js`, `stage.js`, `assets/js/lib` and `assets/3d` can go too.
- **No cookies, no tracking and nothing loaded from other companies.** The privacy notice says so,
  so check it again if you ever add analytics, a map or a video.
- **Enquiries go through Netlify Forms.** There is no server or database to look after. Its spam filter
  cannot be turned off, and it dislikes wording that is the same in every request: with a hidden subject
  line in the form it set aside 14 of 15 tests, and without one 4 of 10. So the subject line is set in
  Netlify, not in the form. A customer is not told when a request is set aside, so look at the Spam list
  as [GO-LIVE.md](GO-LIVE.md) says.
- **The automatic email to customers** says that their request has arrived. It is one small program,
  `netlify/functions/confirm-request.mjs`. Netlify runs it when a request has passed the spam filter, and a
  company called Resend delivers the email. Everyone gets the same words, and each address at most one email
  a day. Nothing is sent until step 5 of [GO-LIVE.md](GO-LIVE.md) is done. To remove it for good, delete that
  file and take Resend out of `site/privacy.html`.

## Photos and fonts

The photos in Our Projects, Services and About are the owner's own: some from his current site, and those of
St Albans, Red Lodge and the bathroom from him directly. The building at the top of the pages is our own 3D
model. One photo is from Pexels, which allows free commercial use: behind the email section on the home page is
[Building in shadow and sunlight](https://www.pexels.com/photo/building-in-shadow-and-sunlight-10220349/) by
Francesco Ungaro.

The model and that photo do not show Lewingtons Mastic's work, and the footer of every page says so.
Do not add stock photos to Our Projects.

The fonts are Saira and a trimmed copy of Raleway, both under the SIL Open Font License. The
licences are beside them in `site/assets/fonts/`.
