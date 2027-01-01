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
- [ ] Boom Construction agrees to its name and the photos of St Peter's Street, St Albans, and Georgian House
      Developments to its name and the photos of Red Lodge. The bricks in the 3D joint come from the same
      St Albans photo, so ask about that too. Without a yes, take that project out: README.md says how
- [ ] The owner has checked what is said about those two jobs, and that the bathroom shown under Red Lodge
      really is from there
- [ ] Ring the phone number on the site once, to be sure that it is his
- [ ] Someone reads `info@lewingtonsmastic.com` every day, because enquiries are emailed there
- [ ] His Nextdoor, Facebook and any other pages match the new wording, phone number and email address.
      Contractors will look him up
- [ ] Check the privacy notice. It says enquiries are deleted after 12 months, and that only Netlify,
      Akismet, Resend and Google handle customers' details. Add anyone else who sees them, such as an
      accountant. Resend sends the automatic email in step 5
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
   where you type to its AI. You then repeat that each time you publish changes, and you cannot have the
   automatic email in step 5, because the program that sends it is outside that folder. So delete that
   program first and take Resend out of the privacy notice, as step 5 says.)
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

Until you have done the first point, nobody is emailed about a request. The page thanks the person who
sends one, and the owner then replies to them himself. Step 5 adds an automatic email to them as well.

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

## 5. Switch on the automatic email to customers

When someone sends the form, they can get an email straight away that says their request has arrived and
what to send for a price. A company called Resend delivers it, free for up to 100 a day and 3,000 a month.
Points 1 to 4 change nothing on the website or in the owner's email, so they can be done early. If you do
not want this email, delete `netlify/functions/confirm-request.mjs` and take Resend out of the privacy notice.

1. At [resend.com](https://resend.com), open a free account with `info@lewingtonsmastic.com`. It should be
   the owner's own account, because it handles his customers' addresses.
2. Open **Domains**, select **Add Domain**, type `lewingtonsmastic.com` and choose the region **Ireland**.
   Resend then lists a few records to add. Leave **Enable Receiving** switched off, because the owner's
   email arrives at Google, not at Resend.
3. If you have not made the safety copy of the records yet, do step 3, point 2 first. Then, in Wix, open
   **Domains**, select the **...** beside the domain, then **Manage DNS Records**. Add every record on
   Resend's list as a **new** one. Copy each value with the small copy icon beside it, because the screen
   cuts long ones short. For **Host Name**, type only the part before `.lewingtonsmastic.com`, such as
   `send` or `resend._domainkey`. If there is an MX record in the list, scroll down to **Other MX records**
   and select **Add Record** there. If there is a record with the name `@`, leave it out: it would send some
   of the owner's email to Resend. **Do not touch "Edit MX Records" or the records already there. They run
   the owner's email.**
4. When every record is in Wix, go back to that page in Resend and select **I've added the records** (on
   some screens **Verify DNS Records**). Resend does not start checking before that. Then wait until the
   domain says **Verified**. It often takes 15 minutes and can take three days. If it fails, compare each
   record with the one in Wix, correct it and select **Restart verification**.
5. In Resend, open **API keys** and select **Create API Key**. Choose **Sending access** and the domain, and
   copy the key. It is shown only once. Treat it like a password: never put it in these files, in an email
   or in a chat.
6. In Netlify, open **Project configuration > Environment variables**, select **Add a variable** and then
   **Add a single variable**. In the box **Key**, type `RESEND_API_KEY`. Netlify calls the name "Key", so do
   not paste the key from Resend there. Tick **Contains secret values**, paste the key from Resend into the
   box **Production** and select **Create variable**.
7. In **Deploys**, select **Trigger deploy**. The key does nothing until the site has been published again.
   If the list then says **Canceled** or **Skipped**, make any small change to `index.html` and publish that,
   as in step 1.
8. Send a request with an email address that is not the owner's. The email should come within a minute or
   two, from `info@lewingtonsmastic.com`. Check that it is not among the junk mail, and that pressing Reply
   writes to the owner. Each address gets only one a day, so use another address for a second test.

If no email comes, look the same day: open **Functions** in Netlify, select `confirm-request` and change
**Real-time** above the log to **Last day**. The log says why:

| The log says | What to do |
|---|---|
| Nothing at all | Look for the request in the Spam list, as in step 2. Requests in that list get no automatic email |
| Not switched on | Check the boxes **Key** and **Production** in point 6. Then do point 7 again and see that the new deploy was published |
| The form did not hold one plain email address | The address in the request is mistyped, or there is more than one. The website is working |
| Handed to Resend | The website did its part. If this address has already had one today, no second one is sent. Otherwise look among the junk mail, then open **Emails** in Resend, which shows what happened to it |
| Not sent again | This address has had one today. Use another one |
| Resend answered 400 or 401 | The key is wrong or was deleted, or something was pasted with it, such as quote marks or a space. Make a new one and do points 6 and 7 again |
| Resend answered 403 | The domain is not verified yet, or the key is for a different one. On a test copy, at an address ending in `.netlify.app`, it can only write to the email address the Resend account was opened with, and only with a key made for **All domains** |
| Resend answered 422 | Resend will not write to that address. Use a real one, not one like `test@example.com` |
| Resend answered 429 | The day's or the month's free emails are used up |
| Any other number, `TypeError` or `TimeoutError` | Usually a passing fault. Try again later with another address. If it goes on, make a new key and do points 6 and 7 again |

The request itself is safe in all these cases. The owner still gets his own email about it, unless it is in
the Spam list.

If someone says that they did not ask for this email, or want no more of them, open
[resend.com/emails/suppressions](https://resend.com/emails/suppressions), select **Add email address** and
type theirs. Otherwise they get another each day that somebody types their address into the form.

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
