# Putting the new site live

The new site will be hosted by Netlify. The web address and the email stay with Wix and Google,
where they are now. Only the signpost that tells browsers where the website lives is changed.

The old site stays untouched until step 3, and it can be brought back afterwards.

## Before you start

The owner needs to:

- [ ] Read all three pages and approve the wording, above all the services listed and the area covered
- [ ] Read his phone number out loud, so it can be checked against the site
- [ ] Confirm he may show each project photo, including the one with two people working in a restaurant
- [ ] Agree how long enquiries are kept. The privacy notice says 12 months
- [ ] In Wix, open **Premium Subscriptions** and write down what is there (website plan, domain,
      Google email). Check that automatic renewal is on for the domain and the email

Decide whose Netlify account to use. The free plan is enough for a site this size, but it has a
monthly allowance shared by every site on the account, and if that runs out they all go offline.
Give this site its own account, or share only with quiet sites. If you ever see a small
"Powered by Netlify" badge on the pages, it can be switched off under **Project configuration >
General**. Free accounts opened since 30 October 2026 need the $9 a month plan to do that.

## 1. Put the site on Netlify

1. In Netlify, import this GitHub repository. Set **Base directory** to
   `07-lewingtons-mastic-website` and leave the build command empty.
   (Or skip GitHub and drag the `site` folder into Netlify. You then repeat that for each change.)
2. Open **Forms** and select **Enable form detection**.
3. Publish the site again from the **Deploys** page. The form does not work until you do this.
4. If the project is marked private, select **Make public**. New accounts start private, and then
   neither customers nor Google can see the site.

The site now has a temporary address ending in `.netlify.app`.

## 2. Test the form before anyone else can use it

1. Under **Forms**, add an email notification to `info@lewingtonsmastic.com`.
2. Netlify sends that address a message. The owner must open it and select **Confirm**.
   **Until he does, no enquiries are emailed to him.**
3. On a phone, open the temporary address in a private window and send a request.
4. Check that it arrives, that it is not in spam, and that pressing Reply writes to the customer.
   Add `formresponses@netlify.com` to his contacts.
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
   old one.
5. **Leave the MX and TXT records alone. They run the email.** Do not change the nameservers, do not
   transfer or disconnect the domain, and do not cancel anything.

## 4. Check it

- [ ] `www.lewingtonsmastic.com` and `lewingtonsmastic.com` both show the new site with a padlock
- [ ] `www.lewingtonsmastic.com/book-online` goes to the contact section
- [ ] Email still arrives and still sends
- [ ] One more test through the form arrives
- [ ] `npm run score -- https://www.lewingtonsmastic.com` shows 100 for SEO on every line
- [ ] In [Google Search Console](https://search.google.com/search-console), submit
      `https://www.lewingtonsmastic.com/sitemap.xml`

## If something goes wrong

- **The website:** in Wix, open **Manage DNS Records** and reset the A and CNAME records to their
  default values. The old site comes back, usually within a couple of hours. This only works while the
  Wix website plan is still running.
- **A bad update to the new site:** in Netlify, open **Deploys**, choose the last good one and
  select **Publish deploy**. It takes effect at once.
- **Email:** compare the MX and TXT records with the file you exported and put back anything missing.

## After 30 days without trouble

- [ ] Look through the old enquiries, contacts and chats in the Wix dashboard and save any worth keeping.
      The new site has no live chat
- [ ] Ask Wix in writing: "If I cancel only my website plan, do my domain, its DNS records and my Google
      email all stay active?" If they say yes, cancel **the website plan only**
- [ ] Set up a free Google Business Profile, which decides much of what people see when they search for
      a local trade. Google asks for the address to be hidden there if customers do not visit it.
      It must stay on the website, because company law requires it
- [ ] Look at the Spam list under **Forms** in Netlify once a month, in case a real customer is in it
- [ ] Delete old enquiries from Netlify twice a year, to keep the promise in the privacy notice
