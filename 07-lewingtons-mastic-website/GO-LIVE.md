# Putting the new site live

The new site will be hosted by Netlify. The web address and the email stay with Wix and Google,
where they are now. Only the signpost that tells browsers where the website lives is changed.

The old site stays untouched until step 3, and it can be brought back afterwards.

## Before you start

- [ ] The owner has approved the wording, the photos, the projects that are named and the phone number.
      His own list of questions is not kept here, because anyone can read this page
- [ ] His answers are in the pages. [README.md](README.md) says where each thing goes: a photo of
      Dolphin Square or Sloane Street, a project he may not show, the work he does not do, the areas he
      covers, a VAT number
- [ ] Ring the phone number on the site once, to be sure that it is his
- [ ] Someone reads `info@lewingtonsmastic.com` every day, because enquiries are emailed there
- [ ] His Nextdoor, Facebook and any other pages match the new wording, phone number and email address.
      Contractors will look him up
- [ ] Check the privacy notice. It says enquiries are deleted after 12 months, and that only Netlify,
      Akismet and Google handle customers' details. Add anyone else who sees them, such as an accountant
- [ ] In Wix, open **Premium Subscriptions** and write down what is there (website plan, domain,
      Google email). Check that automatic renewal is on for the domain and the email

**After any change, type `npm test` in this folder and look at every page with `npm start` before you
publish.** [README.md](README.md) explains both.

Decide whose Netlify account to use. The free plan is enough for a site this size, but it has a
monthly allowance shared by every site on the account, and if that runs out they all go offline.
It is best to give this site its own account, opened with `info@lewingtonsmastic.com`: Netlify then
sends enquiries to that address straight away. Otherwise, share only with quiet sites.

Publishing uses that allowance too. Each time costs 15 of the 300 monthly credits, so 20 times in one
month would take the site offline until the next billing month, unless you pay for a bigger plan. Make
several changes together and publish them once. On GitHub, edit on a branch and merge it into `main`
when everything is done.

Netlify also adds a "Powered by Netlify" badge to new sites on free accounts. This site's security
settings stop it from showing, but its script lowers the "best practices" score from 100 to 92. The SEO
score does not change. To switch the badge off, open **Project configuration > General**. Free accounts
opened since 30 October 2026 need the $9 a month plan to do that.

Netlify is changing its screens, and a new account will probably have the new ones. Some names in this
guide are different there:

| In this guide | On the new screens |
|---|---|
| Project | App |
| Deploy | Version |
| **Project configuration** | **Manage** |
| **Deploys** | **Activity > Deploys** |
| **Make public** | **Manage > Your app > Who can see it** |
| **Domain management** | **Manage > Your app > Name and address** |

For anything else, press Ctrl+K (⌘K on a Mac) and type its name. That includes **Forms**, because
Netlify's help pages do not yet say where it is on the new screens.

## 1. Put the site on Netlify

1. In Netlify, import this GitHub repository. Set **Base directory** to
   `07-lewingtons-mastic-website` and leave the build command empty. Netlify publishes the `main`
   branch, so this folder has to be merged into it first.
   (Or skip GitHub and drag the `site` folder into Netlify's area for dropping files, not into the box
   where you type to its AI. You then repeat that each time you publish changes.)
2. Open **Forms** and select **Enable form detection**.
3. Open **Deploys** and select **Trigger deploy**, or drag the folder in again if you skipped GitHub.
   The form does not work until the site has been published again. It has worked when **Forms** lists
   `contact-request`. If it does not, make any small change to `index.html` and publish that, because
   Netlify may skip a deploy when no file has changed.
4. If the project is marked private, select **Make public**. New accounts start private, and then
   neither customers nor Google can see the site.

The site now has a temporary address ending in `.netlify.app`. Open it on a phone and on a computer and
look down every page, above all if you have edited anything.

## 2. Test the form before anyone else can use it

Until you have done the first point, nobody is emailed about a request. The person who sends one never
gets an email from the website: the page thanks them, and the owner then replies to them himself.

1. Open **Forms**, then **Submission notifications**, and add an email notification to
   `info@lewingtonsmastic.com`. Give it the subject line
   `Quotation request from the website (%{submissionId})`. The code becomes a number, so that every
   enquiry is a separate email.
2. If the account was opened with that address, there is nothing to confirm. Otherwise Netlify sends it
   a message, and the owner must open it and select **Confirm**. **Until he does, no enquiries are
   emailed to him.** If Netlify says the address must belong to a team member, this account cannot
   confirm outside addresses yet. Use an account opened with `info@lewingtonsmastic.com` instead.
3. On a phone, open the temporary address in a private window and send a request. Use a real email
   address and, under **Add project and tender details**, a proper sentence: Netlify's spam filter sets
   made-up tests aside.
4. Check that it arrives by email, that it is not among the junk mail, and that pressing Reply writes to
   the customer. Add `formresponses@netlify.com` to his contacts.

   If no email comes, open **Forms** in Netlify and select `contact-request`. A menu above the list
   switches it from verified submissions to spam. If the request is in the Spam list, tick it and select
   **Mark as verified**. If it is in the main list, the form works but the emails do not: check points
   1 and 2 above. Then send another request a little later. **Do not go on to step 3 until one has arrived
   by email.**
5. Tap the email address and the phone number on a phone, and click them on a computer.

## 3. Point the web address at the new site

Pick a quiet evening. Some people will see the old site and some the new one while the change
spreads. That is often done within hours but can take 48. A security warning is possible for a
short time while the new certificate is made.

1. Send a test email to `info@lewingtonsmastic.com` and reply to it, to prove email works first.
2. In Wix, open **Domains**, select the **...** beside the domain, then **Manage DNS Records**.
   Select **Export**, save the file, and take a screenshot. This is the safety copy.
3. In Netlify, open **Domain management** and add `www.lewingtonsmastic.com` as a domain you already
   own. Choose external DNS and make the **www** address the primary one.
4. In Wix, change only these records. Check the values against what Netlify shows you:

   | Record | Now | Change to |
   |---|---|---|
   | A, host empty | `185.230.63.107`, `185.230.63.171`, `185.230.63.186` | One record: `75.2.60.5`. Delete the other two |
   | CNAME, host `www` | `cdn3.wixdns.net` | Your Netlify address, such as `lewingtonsmastic.netlify.app` |

   Edit the existing `www` record. If Wix will not save the edit, add the new one and then delete the
   old one. If Wix says "Hostname already in use", delete the old one first and add the new one straight
   away. If it still refuses, put the old value back.
5. **Leave the existing MX and TXT records alone. They run the email.** Do not change the nameservers, do not
   transfer or disconnect the domain, and do not cancel anything.

## 4. Check it

- [ ] `www.lewingtonsmastic.com` and `lewingtonsmastic.com` both show the new site with a padlock
- [ ] `www.lewingtonsmastic.com/book-online` goes to the contact section
- [ ] Email still arrives and still sends
- [ ] One more test through the form arrives
- [ ] `npm run score -- https://www.lewingtonsmastic.com` shows 100 for SEO on every line. Type it in this
      folder, on a computer with Chrome and Node.js 22.19 or newer. [README.md](README.md) explains how
- [ ] In [Google Search Console](https://search.google.com/search-console), select **Add property**, choose
      **Domain** and enter `lewingtonsmastic.com`. Google shows a TXT record that proves he owns the site.
      In Wix, open **Manage DNS Records** and add it as a **new** TXT record: leave **Host Name** empty and
      paste Google's text into **Value**. One record there already starts with `google-site-verification`.
      Do not edit the ones already there, and leave the new one in place for good. If Google cannot find it
      yet, try **Verify** again the next day. Then submit `https://www.lewingtonsmastic.com/sitemap.xml`
- [ ] Set up a free Google Business Profile with the same Google account. It decides much of what people
      see when they search for a local trade. Google sometimes verifies it at once, and otherwise can take
      up to five working days. It asks for the address to be hidden there if customers do not visit it.
      The address must stay on the website, because company law requires it
- [ ] Once the real site works, delete the test copy the owner was shown (the Netlify project with
      "preview" in its address), so that nobody sends an enquiry through it. Do not delete the project that
      `www.lewingtonsmastic.com` points to

## If something goes wrong

- **The website:** in Wix, open **Manage DNS Records** and type the old A and CNAME values back in.
  They are in the "Now" column of the table in step 3, and in the file you exported. The old site comes
  back, usually within a couple of hours. This only works while the Wix website plan is still running.
- **No padlock, or a security warning, after a few hours:** check in Wix that the A and CNAME records are
  exactly as in step 3, with no other A record left. If only one of the two addresses has the padlock, open
  **Domain management** in Netlify, go to **HTTPS** and select **Renew certificate**. If it is still missing a
  day later, put the old values back, as above.
- **A bad update to the new site:** in Netlify, open **Deploys**, choose the last good one and
  select **Publish deploy**. It takes effect at once. Do this the same day: a free account deletes
  versions over 30 days old once a newer one is published. Then correct the files too, or the next
  publish brings the mistake back. If the old version has gone, undo the change in the files and
  publish again.
- **Email:** compare the MX and TXT records with the file you exported and put back anything missing.

## Every week

- [ ] Look at the Spam list under **Forms** in Netlify. The filter sometimes catches a real customer, it
      cannot be turned off, and **nobody gets an email about what it catches**. Tick a real one, select
      **Mark as verified** and reply the same day. In the first month, look every working day

## After 30 days without trouble

- [ ] Look through the old enquiries, contacts and chats in the Wix dashboard and save any worth keeping.
      The new site has no live chat
- [ ] Ask Wix in writing: "If I cancel only my website plan, do my domain, its DNS records and my Google
      email all stay active?" If they say yes, cancel **the website plan only**. Then unpublish the
      old site, or Wix keeps it online at a free address with adverts and the old phone number: in its Wix
      dashboard open **Settings**, then **Website settings**, and select **Unpublish**

## Every month

- [ ] Delete enquiries from people who did not become customers and were last in touch 11 months ago or
      more. Delete them in Netlify (the main list and Spam) and in the email account (inbox, sent and bin).
      This keeps the 12-month promise in the privacy notice
