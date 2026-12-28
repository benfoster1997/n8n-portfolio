// Lewingtons Mastic: small extras. Every page still works with this file switched off:
// the links, menu, photos and contact form are all plain HTML underneath.
(() => {
  const one = (selector, within = document) => within.querySelector(selector);
  const all = (selector, within = document) => [...within.querySelectorAll(selector)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Gold beads: run along each joint as it comes into view ----------
  if (!calm && 'IntersectionObserver' in window) {
    const watcher = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        target.classList.remove('wait');
        watcher.unobserve(target);
      }
    }, { threshold: 0.45 });
    for (const joint of all('.services, .window, .tile.all, .address')) {
      if (joint.getBoundingClientRect().top < innerHeight) continue; // already on screen: leave it be
      joint.classList.add('wait');
      watcher.observe(joint);
    }
  }

  // ---------- Menu underline: follows the section being read on the home page ----------
  const nav = one('.nav');
  // The email section has no menu item of its own, so it counts as the start of Contact
  const placeFor = (hash) => one(hash === '#contact' ? '.mail, #contact' : hash);
  const sections = all('.nav li a').map((link) => [link, link.hash && placeFor(link.hash)]).filter(([, section]) => section);
  if (sections.length > 1 && 'IntersectionObserver' in window) {
    const home = one('[aria-current]', nav);
    const follow = new IntersectionObserver((entries) => {
      if (!entries.length) return;
      const passed = sections.filter(([, section]) => section.getBoundingClientRect().top < innerHeight * 0.46);
      const now = passed.length ? passed[passed.length - 1][0] : home;
      nav.classList.add('live');
      for (const link of all('li a', nav)) link.classList.toggle('here', link === now);
    }, { rootMargin: '-45% 0px -54% 0px' });
    for (const section of all('main > section')) follow.observe(section);
  }

  // ---------- Phone menu: close after a choice, a tap elsewhere, Escape, or tabbing past the end ----------
  const menu = one('.menu');
  document.addEventListener('click', (event) => {
    if (menu?.open && (event.target.closest('.menu a') || !menu.contains(event.target))) menu.open = false;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !menu?.open) return;
    menu.open = false;
    one('summary', menu).focus();
  });
  menu?.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
  });

  // ---------- "Copy address", for people whose email isn't set up on this device ----------
  const copy = one('.copy');
  if (copy) {
    const address = one('.address');
    const answer = one('[role=status]', copy);
    copy.hidden = false;
    one('button', copy).addEventListener('click', async () => {
      let done = true;
      try {
        await navigator.clipboard.writeText(address.textContent);
      } catch { // older browsers, or copying not allowed: select it so the person can
        const range = document.createRange();
        range.selectNodeContents(address);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
        done = document.execCommand('copy');
      }
      answer.textContent = done ? 'Copied' : 'Address selected. Press copy.';
      setTimeout(() => { answer.textContent = ''; }, 4000);
    });
  }

  // ---------- Contact form ----------
  const form = document.forms['contact-request'];
  if (form) {
    const { email } = form.elements;
    const problem = one('#email-problem');
    const hint = one('#email-hint');
    const failed = one('#send-problem');
    const sent = one('#sent');
    const touch = matchMedia('(pointer: coarse)').matches;
    form.noValidate = true; // we show our own, clearer messages

    const describe = () => {
      const ids = [problem, hint].filter((el) => !el.hidden).map((el) => el.id).join(' ');
      if (ids) email.setAttribute('aria-describedby', ids);
      else email.removeAttribute('aria-describedby');
    };
    const complain = (message) => {
      problem.textContent = message;
      problem.hidden = !message;
      if (message) email.setAttribute('aria-invalid', 'true');
      else email.removeAttribute('aria-invalid');
      describe();
    };
    const wrongWith = (value) => {
      if (!value) return 'Please type your email address.';
      if (email.validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(value)) return 'That address doesn’t look right. It should look like name@example.com.';
      return '';
    };

    // One wrong letter means we could never reply, so point out likely slips such as gmial.com
    const common = ['gmail.com', 'googlemail.com', 'hotmail.com', 'hotmail.co.uk', 'outlook.com',
      'live.co.uk', 'yahoo.com', 'yahoo.co.uk', 'icloud.com', 'btinternet.com', 'virginmedia.com',
      'talktalk.net', 'ntlworld.com'];
    const steps = (a, b) => {
      const row = Array.from({ length: b.length + 1 }, (_, i) => i);
      for (let i = 1; i <= a.length; i += 1) {
        let corner = row[0];
        row[0] = i;
        for (let j = 1; j <= b.length; j += 1) {
          const above = row[j];
          row[j] = Math.min(above + 1, row[j - 1] + 1, corner + (a[i - 1] === b[j - 1] ? 0 : 1));
          corner = above;
        }
      }
      return row[b.length];
    };
    const suggest = (value) => {
      const [name, domain = ''] = value.toLowerCase().split('@');
      if (!name || !domain || common.includes(domain) || ['mail.com', 'ymail.com', 'email.com'].includes(domain)) return '';
      const best = common.map((d) => [steps(domain, d), d]).sort((a, b) => a[0] - b[0])[0];
      return best[0] <= 2 ? value.slice(0, value.indexOf('@') + 1) + best[1] : '';
    };
    const offer = () => {
      const better = suggest(email.value.trim());
      const words = one('span', hint);
      hint.hidden = !better;
      if (words.textContent !== better) words.textContent = better; // so it is only read out once
      describe();
    };
    one('button', hint).addEventListener('click', () => {
      email.value = one('span', hint).textContent;
      hint.hidden = true;
      complain('');
      if (!touch) email.focus();
    });
    email.addEventListener('change', () => {
      setTimeout(offer, 500); // not at once: it moves the boxes below, and a click on one of them would miss
      if (!problem.hidden) complain(wrongWith(email.value.trim()));
    });
    email.addEventListener('input', () => { if (!problem.hidden && !wrongWith(email.value.trim())) complain(''); });

    // Every message has to be seen. If it is off the screen, or nearly, bring it to the middle.
    const showMessage = (message) => {
      const { top, bottom } = message.getBoundingClientRect();
      if (top < 90 || bottom > innerHeight - 80) message.scrollIntoView({ block: 'center' });
    };

    let sending = false;
    let queried = ''; // the address we last asked about
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (sending) return;
      if (touch) document.activeElement.blur(); // put the phone's keyboard away: it covers the messages
      failed.hidden = true;
      email.value = email.value.trim();
      const message = wrongWith(email.value);
      complain(message);
      if (message) {
        if (!touch) email.focus();
        showMessage(problem);
        return;
      }
      offer();
      if (!hint.hidden && queried !== email.value) { // a likely slip: ask once, then send it as typed
        queried = email.value;
        complain('Not sent yet. Please check your email address, then press Request contact again.');
        if (!touch) email.focus();
        showMessage(problem); // the suggestion is just below it
        return;
      }

      sending = true;
      const buttons = all('[type=submit]', form);
      const label = buttons[0].textContent;
      for (const button of buttons) button.textContent = 'Sending…';
      try {
        const reply = await fetch('/', {
          method: 'POST',
          signal: AbortSignal.timeout?.(20000), // a stalled connection must not say "Sending…" for ever
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams(new FormData(form)).toString(),
        });
        if (!reply.ok) throw new Error(reply.status);
        one('strong', sent).textContent = email.value;
        form.hidden = true;
        sent.hidden = false;
        sent.focus();
      } catch {
        failed.hidden = false;
        showMessage(failed);
      }
      for (const button of buttons) button.textContent = label;
      sending = false;
    });

    // "Request contact" puts the cursor in the email box, once the browser has jumped to the form.
    // Not on touch screens, where the keyboard would jump up and cover the page.
    if (!touch) {
      for (const link of all('a[href="#enquire"]')) {
        link.addEventListener('click', () => setTimeout(() => email.focus({ preventScroll: true })));
      }
    }
  }

  // ---------- Photo viewer. Without it, each photo simply opens on its own ----------
  const photos = all('.tile a');
  if (photos.length && 'HTMLDialogElement' in window) {
    const viewer = document.createElement('dialog');
    viewer.className = 'viewer';
    viewer.setAttribute('aria-label', 'Project photos');
    const caption = document.createElement('p');
    caption.setAttribute('aria-live', 'polite');
    const bar = document.createElement('div');
    bar.className = 'bar';
    let at = 0;
    let picture;

    const iconButton = (name, path, action, className) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = className || '';
      b.setAttribute('aria-label', name);
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('class', 'icon');
      svg.setAttribute('aria-hidden', 'true');
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      line.setAttribute('d', path);
      svg.append(line);
      b.append(svg);
      b.addEventListener('click', action);
      return b;
    };
    const show = (i) => {
      at = (i + photos.length) % photos.length;
      // A new picture each time, so the last photo never lingers above the next one's name.
      // The small copy is already on the page, so it shows at once. The large one takes over when it arrives.
      const small = one('img', photos[at]);
      const large = new Image();
      const next = new Image();
      large.addEventListener('load', () => { next.src = large.src; });
      large.src = photos[at].href;
      next.src = large.naturalWidth ? large.src : small.currentSrc || small.src;
      next.alt = small.alt;
      picture?.remove();
      bar.before(next);
      picture = next;
      caption.textContent = `${one('figcaption', photos[at].parentElement).textContent} (${at + 1}\u00a0of\u00a0${photos.length})`;
    };
    const forward = () => show(at + 1);
    const back = () => show(at - 1);
    bar.append(iconButton('Previous photo', 'M20 12H5M11 6l-6 6 6 6', back), caption, iconButton('Next photo', 'M4 12h15M13 6l6 6-6 6', forward));
    viewer.append(iconButton('Close', 'M5 5l14 14M19 5 5 19', () => viewer.close(), 'shut'), bar);
    document.body.append(viewer);

    photos.forEach((link, i) => link.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return; // let people open a new tab
      event.preventDefault();
      show(i);
      viewer.showModal();
    }));
    viewer.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight') forward();
      if (event.key === 'ArrowLeft') back();
    });
    viewer.addEventListener('click', (event) => { if (event.target === picture || event.target === viewer) viewer.close(); });
    let from = null;
    viewer.addEventListener('touchstart', (event) => { from = event.touches.length === 1 ? event.touches[0].clientX : null; }, { passive: true });
    viewer.addEventListener('touchend', (event) => {
      if (from === null) return;
      const moved = event.changedTouches[0].clientX - from;
      if (Math.abs(moved) > 50) (moved < 0 ? forward : back)();
    });
  }
})();
