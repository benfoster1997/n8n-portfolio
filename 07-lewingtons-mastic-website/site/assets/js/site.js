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
    for (const joint of all('.services, .window, .case, .tile.all, .address')) {
      if (joint.getBoundingClientRect().top < innerHeight) continue; // already on screen: leave it be
      joint.classList.add('wait');
      watcher.observe(joint);
    }
  }

  // ---------- 3D: fetched after the page is ready, so the page itself stays quick ----------
  // Without a graphics chip 3D is slow and jerky, so the still pictures stay. Firefox names the chip straight away,
  // and other browsers when asked. The name goes no further than this
  const hasChip = () => {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    let name = gl?.getParameter(gl.RENDERER) || 'software';
    const more = name === 'WebKit WebGL' && gl.getExtension('WEBGL_debug_renderer_info');
    if (more) name = gl.getParameter(more.UNMASKED_RENDERER_WEBGL);
    gl?.getExtension('WEBGL_lose_context')?.loseContext(); // it was only a question
    return !/software|swiftshader|llvmpipe|basic render/i.test(name);
  };
  const hero = one('.hero:not(.short)');
  const joint = one('.joint');
  if (hero && joint && !navigator.connection?.saveData && 'ResizeObserver' in window && hasChip()) {
    // The two films need room to scroll, and it has to be there from the start or the page would jump later
    const films = !calm && CSS.supports('overflow', 'clip') && CSS.supports('height', '1svh');
    if (films) {
      // After a reload or Back the browser may already be further down, and would move along with everything below the new room
      const page = document.documentElement;
      page.style.overflowAnchor = 'none';
      page.classList.add('films');
      hero.classList.add('flies');
      joint.classList.add('film');
      page.getBoundingClientRect(); // the room is there from here on
      page.style.overflowAnchor = '';
      // On a weak signal a visitor can get to the joint before its scripts do. It then stays a picture, with all its words beside it
      const near = new IntersectionObserver(([{ isIntersecting, boundingClientRect }]) => {
        if (!isIntersecting) return;
        near.disconnect();
        if (boundingClientRect.top > innerHeight && !window.lmlFilm) joint.classList.remove('film');
      }, { rootMargin: '0px 0px 60% 0px' });
      near.observe(joint);
    }
    // If a file doesn't arrive, or is broken, the page goes back to its still pictures
    const undo = () => {
      document.documentElement.classList.remove('films');
      hero.classList.remove('flies');
      joint.classList.remove('film');
    };
    const fetchAll = () => {
      const names = ['lib/gsap.min', 'lib/ScrollTrigger.min', matchMedia('(hover: hover) and (pointer: fine)').matches && films && 'lib/lenis.min', films && 'tower', 'film', 'joint', 'stage'];
      for (const name of names.filter(Boolean)) {
        const script = document.createElement('script');
        script.async = false; // they run in this order, whichever arrives first
        script.src = `/assets/js/${name}.js`;
        script.addEventListener('error', undo);
        if (name === 'stage') script.addEventListener('load', () => { if (!window.lmlStage) undo(); }); // the last one
        document.head.append(script);
      }
    };
    const ready = () => setTimeout(fetchAll, 200);
    if (document.readyState === 'complete') ready();
    else addEventListener('load', ready);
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
    const progress = document.createElement('p'); // tells screen readers that it is being sent
    progress.className = 'vh';
    progress.setAttribute('role', 'status');
    form.append(progress);
    const touch = matchMedia('(pointer: coarse)').matches;
    form.noValidate = true; // we show our own, clearer messages

    const wrongWith = (value) => {
      if (!value) return 'Please type your email address.';
      if (email.validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(value)) return 'That address doesn’t look right. It should look like name@example.com.';
      return '';
    };

    // One wrong letter means we could never reply, so point out likely slips such as gmial.com
    const common = ['gmail.com', 'googlemail.com', 'hotmail.com', 'hotmail.co.uk', 'outlook.com',
      'yahoo.com', 'yahoo.co.uk', 'icloud.com', 'btinternet.com', 'virginmedia.com',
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
      // The right name with a British ending: gmail.co.uk should be gmail.com, and hotmail.uk should be hotmail.co.uk
      const twin = ['.co.uk', '.com', '.net'].map((end) => domain.replace(/\.(co\.)?uk$/, end)).find((d) => common.includes(d));
      if (twin) return value.slice(0, value.indexOf('@') + 1) + twin;
      const best = common.map((d) => [steps(domain, d), d]).sort((a, b) => a[0] - b[0])[0];
      return best[0] <= 2 ? value.slice(0, value.indexOf('@') + 1) + best[1] : '';
    };

    // The message under the email box. If the address looks like a slip, the suggestion is part of it.
    const offer = () => {
      const better = suggest(email.value.trim());
      one('strong', hint).textContent = better;
      hint.hidden = !better;
    };
    const complain = (message, wrong = Boolean(message)) => {
      one('p', problem).textContent = message;
      problem.hidden = !message;
      offer();
      email.setAttribute('aria-invalid', wrong);
      if (message) email.setAttribute('aria-describedby', problem.id);
      else email.removeAttribute('aria-describedby');
    };
    const isWrong = () => email.getAttribute('aria-invalid') === 'true';
    email.addEventListener('input', () => {
      if (!hint.hidden) offer(); // it has to be about what is in the box now
      if (isWrong() && !wrongWith(email.value.trim())) complain('');
    });
    email.addEventListener('change', () => { if (isWrong()) complain(wrongWith(email.value.trim())); });

    // Every message has to be seen, together with the box it is about if the screen is tall enough for both.
    // If any of it is off the screen, or nearly, bring it to the middle (or its first line to the top, if it is too tall).
    const showMessage = (message, both = message) => {
      if (window.visualViewport?.scale > 1.05) return message.scrollIntoView(); // zoomed in with two fingers: only part of the window is on the screen
      const fits = (part) => part.offsetHeight < innerHeight - 100;
      const part = fits(both) ? both : message;
      const { top, bottom } = part.getBoundingClientRect();
      if (top < 90 || bottom > innerHeight - 24) part.scrollIntoView({ block: fits(part) ? 'center' : 'start' });
    };

    let sending = false;
    let queried = ''; // the address we last asked about
    let asked = -1000; // and when
    const tooSoon = (event) => event.timeStamp - asked < 1000; // a double click, or Enter held down, is still the first press
    // The page may just have moved to show a message, and the second half of a double tap must not follow a link that is there now
    document.addEventListener('click', (event) => {
      if (event.timeStamp - asked < 700 && event.target.closest('a, summary')) event.preventDefault();
    }, true);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (sending) return;
      if (touch) document.activeElement.blur(); // put the phone's keyboard away: it covers the messages
      failed.hidden = true;
      email.value = email.value.replace(/^[^<>]*<([^<>]+@[^<>]+)>[^<>]*$/, '$1').trim(); // mail programs copy an address as Bob <bob@example.com>
      const address = email.value;
      const wrong = wrongWith(address);
      const slip = suggest(address) && (queried !== address || tooSoon(event)); // ask once, then send it as typed
      if (wrong || slip) {
        queried = address;
        asked = event.timeStamp;
        complain(wrong || 'Not sent yet. Please check your email address, then press Request a quotation again.', Boolean(wrong));
        if (!touch) email.focus({ preventScroll: true });
        showMessage(problem, problem.parentElement);
        return;
      }

      // Nothing on the page moves for a moment, even if the reply is quick, so that the second half of a
      // double tap lands on the same button and not on whatever has taken its place
      sending = true;
      const pause = new Promise((done) => { setTimeout(done, 600); });
      const buttons = all('button', form);
      const labels = buttons.map((button) => button.textContent);
      for (const part of [...buttons, progress]) part.textContent = 'Sending…';
      let arrived = false;
      try {
        // The same address and headers as when a browser sends a form itself, so that Netlify's spam filter has no
        // reason to treat the two differently
        const reply = await fetch(form.action, {
          method: 'POST',
          signal: AbortSignal.timeout?.(20000), // a stalled connection must not say "Sending…" for ever
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Upgrade-Insecure-Requests': '1',
          },
          body: new URLSearchParams(new FormData(form)).toString(),
        });
        arrived = reply.ok;
      } catch { /* no connection, or no answer in time */ }
      await pause;
      buttons.forEach((button, i) => { button.textContent = labels[i]; });
      progress.textContent = '';
      sending = false;
      if (arrived) {
        one('strong', sent).textContent = address; // the one we sent, even if the box was changed meanwhile
        form.hidden = true;
        sent.hidden = false;
        sent.focus({ preventScroll: true });
        showMessage(sent);
      } else {
        if (!touch && problem.contains(document.activeElement)) email.focus({ preventScroll: true }); // the button they pressed is about to go
        complain('');
        failed.hidden = false;
        showMessage(failed);
      }
    });
    one('button', hint).addEventListener('click', (event) => {
      if (sending || tooSoon(event)) return;
      email.value = one('strong', hint).textContent;
      one('[type=submit]', form).click(); // they have already asked for it to be sent
    });

    // "Request a quotation" puts the cursor in the email box, once the browser has jumped to the form.
    // Not on touch screens, where the keyboard would jump up and cover the page.
    for (const link of all('a[href="#enquire"]')) {
      link.addEventListener('click', () => {
        if (!sent.hidden) { // after a thank-you: the address had a slip in it, or they have another job
          complain('');
          sent.hidden = true;
          form.hidden = false;
        }
        if (!touch) setTimeout(() => email.focus({ preventScroll: true }));
      });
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
    let tapped = -1000; // when it last opened or closed, and where the finger was
    let spot = [0, 0];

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
      const project = photos[at].closest('.case')?.querySelector('h3').textContent;
      caption.textContent = `${project ? `${project}: ` : ''}${one('figcaption', photos[at].parentElement).textContent} (${at + 1}\u00a0of\u00a0${photos.length})`;
    };
    const forward = () => show(at + 1);
    const back = () => show(at - 1);
    bar.append(iconButton('Previous photo', 'M20 12H5M11 6l-6 6 6 6', back), caption, iconButton('Next photo', 'M4 12h15M13 6l6 6-6 6', forward));
    viewer.append(iconButton('Close', 'M5 5l14 14M19 5 5 19', () => viewer.close(), 'shut'), bar);
    document.body.append(viewer);

    photos.forEach((link, i) => link.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return; // let people open a new tab
      event.preventDefault();
      tapped = event.timeStamp;
      show(i);
      viewer.showModal();
    }));
    viewer.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight') forward();
      if (event.key === 'ArrowLeft') back();
    });
    viewer.addEventListener('click', (event) => { if (event.target === picture || event.target === viewer) viewer.close(); });
    // The second half of a double tap or double click must not shut a photo that has just opened, or press what lies behind one that has just closed
    viewer.addEventListener('close', (event) => { tapped = event.timeStamp; });
    addEventListener('click', (event) => {
      const again = event.timeStamp - tapped < 500 && Math.hypot(event.clientX - spot[0], event.clientY - spot[1]) < 40;
      if (again) {
        event.preventDefault();
        event.stopPropagation();
      } else {
        spot = [event.clientX, event.clientY];
        tapped = -1000; // any other press, such as "Next photo", ends that moment
      }
    }, true);
    let from = null;
    viewer.addEventListener('touchstart', (event) => { from = event.touches.length === 1 ? event.touches[0].clientX : null; }, { passive: true });
    viewer.addEventListener('touchend', (event) => {
      if (from === null || window.visualViewport?.scale > 1.05) return; // zoomed in: they are moving round the photo
      const moved = event.changedTouches[0].clientX - from;
      if (Math.abs(moved) > 50) (moved < 0 ? forward : back)();
    });
  }
})();
