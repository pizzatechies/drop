/* Drop theme – storefront behaviour. No dependencies. */
(() => {
  const theme = window.theme || { routes: {}, strings: {} };

  const debounce = (fn, wait = 300) => {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), wait);
    };
  };

  const define = (name, constructor) => {
    if (!customElements.get(name)) customElements.define(name, constructor);
  };

  const updateCartCount = (count) => {
    document.querySelectorAll('[data-cart-count]').forEach((el) => {
      el.textContent = count;
      el.hidden = Number(count) === 0;
    });
  };

  const focusableSelector =
    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

  /* ------------------------------------------------------------------ */
  /* Cart drawer                                                         */
  /* ------------------------------------------------------------------ */
  class CartDrawer extends HTMLElement {
    connectedCallback() {
      this.panel = this.querySelector('.drawer__panel');
      this.onLineChange = debounce((line, quantity) => this.changeLine(line, quantity), 350);

      this.addEventListener('click', (event) => {
        if (event.target.closest('[data-drawer-close]')) {
          event.preventDefault();
          this.close();
          return;
        }
        const remove = event.target.closest('[data-remove-line]');
        if (remove) {
          event.preventDefault();
          this.changeLine(remove.dataset.removeLine, 0);
        }
      });

      this.addEventListener('change', (event) => {
        const input = event.target.closest('.quantity__input');
        if (input) this.onLineChange(input.dataset.line, input.value);
      });

      this.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') this.close();
        if (event.key === 'Tab') this.trapFocus(event);
      });
    }

    get isOpen() {
      return this.classList.contains('is-open');
    }

    open(opener) {
      this.opener = opener || document.activeElement;
      this.classList.add('is-open');
      document.documentElement.classList.add('scroll-lock');
      requestAnimationFrame(() => this.panel.focus());
    }

    close() {
      if (!this.isOpen) return;
      this.classList.remove('is-open');
      document.documentElement.classList.remove('scroll-lock');
      if (this.opener && document.contains(this.opener)) this.opener.focus();
    }

    trapFocus(event) {
      const items = [...this.panel.querySelectorAll(focusableSelector)].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === this.panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    renderSections(sections) {
      const html = sections && sections['cart-drawer'];
      if (!html) return this.refresh();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const next = doc.querySelector('#CartDrawer-Inner');
      const current = this.querySelector('#CartDrawer-Inner');
      if (next && current) {
        current.replaceWith(next);
        updateCartCount(next.dataset.itemCount);
      }
    }

    async refresh() {
      const response = await fetch(`${window.location.pathname}?sections=cart-drawer`);
      const sections = await response.json();
      this.renderSections(sections);
    }

    async changeLine(line, quantity) {
      const activeLine = document.activeElement && document.activeElement.closest('[data-line]');
      const activeKey = activeLine && activeLine.dataset.key;
      this.classList.add('is-loading');
      try {
        const response = await fetch(`${theme.routes.cartChange}.js`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            line: Number(line),
            quantity: Number(quantity),
            sections: ['cart-drawer'],
            sections_url: window.location.pathname,
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          await this.refresh();
          this.showError(data.description || data.message || theme.strings.cartError);
          return;
        }
        this.renderSections(data.sections);
        if (activeKey) {
          const input = this.querySelector(`[data-key="${CSS.escape(activeKey)}"] .quantity__input`);
          if (input) input.focus();
        }
      } catch (error) {
        this.showError(theme.strings.cartError);
      } finally {
        this.classList.remove('is-loading');
      }
    }

    showError(message) {
      const body = this.querySelector('.drawer__body') || this.querySelector('#CartDrawer-Inner');
      if (!body) return;
      let error = body.querySelector('.drawer__error');
      if (!error) {
        error = document.createElement('p');
        error.className = 'form-error drawer__error';
        error.setAttribute('role', 'alert');
        body.prepend(error);
      }
      error.textContent = message;
    }
  }
  define('cart-drawer', CartDrawer);

  document.addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-cart-toggle]');
    if (!toggle) return;
    const drawer = document.querySelector('cart-drawer');
    if (!drawer || document.body.classList.contains('template-cart')) return;
    event.preventDefault();
    drawer.open(toggle);
  });

  /* ------------------------------------------------------------------ */
  /* Add to cart                                                         */
  /* ------------------------------------------------------------------ */
  class ProductForm extends HTMLElement {
    connectedCallback() {
      this.form = this.querySelector('form');
      if (!this.form) return;
      this.button = this.form.querySelector('[type="submit"][name="add"]');
      this.error = this.form.querySelector('[data-form-error]');
      this.form.addEventListener('submit', (event) => this.onSubmit(event));
    }

    async onSubmit(event) {
      const drawer = document.querySelector('cart-drawer');
      if (theme.cartType !== 'drawer' || !drawer) return; // fall back to a normal form post to /cart

      event.preventDefault();
      if (this.busy) return;
      this.busy = true;
      this.setLoading(true);
      this.setError('');

      const formData = new FormData(this.form);
      formData.append('sections', 'cart-drawer');
      formData.append('sections_url', window.location.pathname);

      try {
        const response = await fetch(`${theme.routes.cartAdd}.js`, {
          method: 'POST',
          headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
          body: formData,
        });
        const data = await response.json();
        if (!response.ok || data.status) {
          this.setError(data.description || data.message || theme.strings.cartError);
          return;
        }
        drawer.renderSections(data.sections);
        drawer.open(event.submitter || this.button);
      } catch (error) {
        this.setError(theme.strings.cartError);
      } finally {
        this.busy = false;
        this.setLoading(false);
      }
    }

    setLoading(loading) {
      if (!this.button) return;
      this.button.classList.toggle('is-loading', loading);
      this.button.setAttribute('aria-busy', loading ? 'true' : 'false');
    }

    setError(message) {
      if (!this.error) return;
      this.error.textContent = message;
      this.error.hidden = !message;
    }
  }
  define('product-form', ProductForm);

  /* ------------------------------------------------------------------ */
  /* Quantity stepper                                                    */
  /* ------------------------------------------------------------------ */
  class QuantityInput extends HTMLElement {
    connectedCallback() {
      this.input = this.querySelector('input');
      this.querySelectorAll('button').forEach((button) => {
        button.addEventListener('click', (event) => {
          event.preventDefault();
          const previous = this.input.value;
          if (button.name === 'plus') this.input.stepUp();
          else this.input.stepDown();
          if (previous !== this.input.value) {
            this.input.dispatchEvent(new Event('change', { bubbles: true }));
          }
        });
      });
    }
  }
  define('quantity-input', QuantityInput);

  /* ------------------------------------------------------------------ */
  /* Product page: variants, price, stock, sticky bar                    */
  /* ------------------------------------------------------------------ */
  class ProductInfo extends HTMLElement {
    connectedCallback() {
      const json = this.querySelector('[data-variants]');
      this.variants = json ? JSON.parse(json.textContent) : [];
      this.picker = this.querySelector('variant-picker');
      this.gallery = this.querySelector('media-gallery');

      if (this.picker) {
        this.picker.addEventListener('change', () => this.onOptionChange());
        this.updateOptionAvailability(this.getSelectedOptions());
      }
      this.setupStickyBar();
    }

    disconnectedCallback() {
      if (this.observer) this.observer.disconnect();
    }

    getSelectedOptions() {
      const count = this.variants.length ? this.variants[0].options.length : 0;
      const selected = [];
      for (let i = 0; i < count; i += 1) {
        const select = this.picker.querySelector(`select[data-option-index="${i}"]`);
        const radio = this.picker.querySelector(`input[data-option-index="${i}"]:checked`);
        selected.push(select ? select.value : radio ? radio.value : null);
      }
      return selected;
    }

    onOptionChange() {
      const selected = this.getSelectedOptions();
      this.picker.querySelectorAll('fieldset').forEach((fieldset, index) => {
        const label = fieldset.querySelector('[data-selected-value]');
        if (label) label.textContent = selected[index];
      });
      this.updateOptionAvailability(selected);

      const variant = this.variants.find((v) => v.options.every((value, i) => value === selected[i]));
      this.updateButtons(variant);
      if (!variant) return;

      this.querySelectorAll('[data-variant-id]').forEach((input) => {
        input.value = variant.id;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });

      const url = new URL(window.location.href);
      url.searchParams.set('variant', variant.id);
      window.history.replaceState({}, '', url.toString());

      this.updatePrice(variant);
      this.updateStock(variant);
      if (variant.media_id && this.gallery) this.gallery.goTo(variant.media_id);
    }

    updateOptionAvailability(selected) {
      this.picker.querySelectorAll('[data-option-index]').forEach((control) => {
        const index = Number(control.dataset.optionIndex);
        const check = (value) =>
          this.variants.some(
            (v) => v.available && v.options[index] === value && v.options.every((opt, j) => j === index || opt === selected[j])
          );

        if (control.tagName === 'SELECT') {
          [...control.options].forEach((option) => {
            option.textContent = check(option.value) ? option.value : `${option.value} – ${theme.strings.unavailable}`;
          });
        } else {
          const label = this.picker.querySelector(`label[for="${CSS.escape(control.id)}"]`);
          if (label) label.classList.toggle('is-unavailable', !check(control.value));
        }
      });
    }

    updateButtons(variant) {
      const available = Boolean(variant && variant.available);
      const text = !variant ? theme.strings.unavailable : available ? theme.strings.addToCart : theme.strings.soldOut;

      const addButton = this.querySelector('[data-add-button]');
      if (addButton) {
        addButton.disabled = !available;
        const label = addButton.querySelector('[data-add-button-text]');
        if (label) label.textContent = text;
      }
      const stickyButton = this.querySelector('[data-sticky-button]');
      if (stickyButton) {
        stickyButton.disabled = !available;
        stickyButton.textContent = text;
      }
    }

    updatePrice(variant) {
      const wrapper = this.querySelector('.product__price [data-price-wrapper]');
      if (wrapper) {
        const onSale = Boolean(variant.compare_at_price);
        wrapper.classList.toggle('price--on-sale', onSale);
        wrapper.classList.toggle('price--sold-out', !variant.available);
        wrapper.querySelector('[data-price]').innerHTML = variant.price;
        const compare = wrapper.querySelector('[data-compare-price]');
        if (compare) {
          compare.innerHTML = variant.compare_at_price || '';
          compare.hidden = !onSale;
        }
        const savings = wrapper.querySelector('[data-savings]');
        if (savings) {
          savings.textContent = onSale ? theme.strings.savePercent.replace('[percent]', variant.savings) : '';
          savings.hidden = !onSale;
        }
      }
      const stickyPrice = this.querySelector('[data-sticky-price]');
      if (stickyPrice) stickyPrice.innerHTML = variant.price;
    }

    updateStock(variant) {
      const stock = this.querySelector('[data-stock]');
      if (!stock) return;
      const threshold = Number(stock.dataset.threshold);
      const low = variant.available && variant.inventory !== null && variant.inventory > 0 && variant.inventory <= threshold;

      const lowEl = stock.querySelector('[data-stock-low]');
      lowEl.hidden = !low;
      if (low) stock.querySelector('[data-stock-low-text]').innerHTML = theme.strings.lowStock.replace('[count]', variant.inventory);
      stock.querySelector('[data-stock-in]').hidden = !variant.available || low || stock.dataset.showInStock !== 'true';
      stock.querySelector('[data-stock-out]').hidden = variant.available;
    }

    setupStickyBar() {
      const bar = this.querySelector('sticky-atc');
      const target = this.querySelector('[data-add-button]');
      if (!bar || !target || !('IntersectionObserver' in window)) return;
      const button = bar.querySelector('[data-sticky-button]');

      this.observer = new IntersectionObserver(([entry]) => {
        const show = !entry.isIntersecting && entry.boundingClientRect.top < 0;
        bar.classList.toggle('is-visible', show);
        bar.setAttribute('aria-hidden', show ? 'false' : 'true');
        if (button) button.tabIndex = show ? 0 : -1;
      });
      this.observer.observe(target);
    }
  }
  define('product-info', ProductInfo);

  /* ------------------------------------------------------------------ */
  /* Media gallery                                                       */
  /* ------------------------------------------------------------------ */
  class MediaGallery extends HTMLElement {
    connectedCallback() {
      this.slides = this.querySelector('[data-gallery-slides]');
      this.thumbs = [...this.querySelectorAll('[data-thumb]')];
      if (!this.slides) return;

      this.thumbs.forEach((thumb) => thumb.addEventListener('click', () => this.goTo(thumb.dataset.thumb)));

      const prev = this.querySelector('[data-gallery-prev]');
      const next = this.querySelector('[data-gallery-next]');
      if (prev) prev.addEventListener('click', () => this.step(-1));
      if (next) next.addEventListener('click', () => this.step(1));

      let ticking = false;
      this.slides.addEventListener(
        'scroll',
        () => {
          if (ticking) return;
          ticking = true;
          requestAnimationFrame(() => {
            this.syncThumbs();
            ticking = false;
          });
        },
        { passive: true }
      );

      const initial = this.slides.querySelector('[data-initial]');
      if (initial && initial !== this.slides.firstElementChild) {
        requestAnimationFrame(() => this.goTo(initial.dataset.mediaId, false));
      }
    }

    get index() {
      const width = this.slides.clientWidth || 1;
      return Math.round(this.slides.scrollLeft / width);
    }

    step(direction) {
      const items = this.slides.children;
      const target = Math.min(Math.max(this.index + direction, 0), items.length - 1);
      this.scrollToSlide(items[target]);
    }

    goTo(mediaId, smooth = true) {
      const slide = this.slides.querySelector(`[data-media-id="${mediaId}"]`);
      if (slide) this.scrollToSlide(slide, smooth);
    }

    scrollToSlide(slide, smooth = true) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.slides.scrollTo({ left: slide.offsetLeft, behavior: smooth && !reduce ? 'smooth' : 'auto' });
    }

    syncThumbs() {
      const slide = this.slides.children[this.index];
      if (!slide) return;
      const id = slide.dataset.mediaId;
      this.thumbs.forEach((thumb) => {
        const active = thumb.dataset.thumb === id;
        if (active) {
          thumb.setAttribute('aria-current', 'true');
          const list = thumb.closest('.gallery__thumbs');
          if (list) {
            const left = thumb.offsetLeft - list.clientWidth / 2 + thumb.clientWidth / 2;
            list.scrollTo({ left, behavior: 'smooth' });
          }
        } else {
          thumb.removeAttribute('aria-current');
        }
      });
      // Pause videos that scrolled out of view.
      this.slides.querySelectorAll('video').forEach((video) => {
        if (!slide.contains(video)) video.pause();
      });
    }
  }
  define('media-gallery', MediaGallery);

  /* ------------------------------------------------------------------ */
  /* Delivery estimate                                                   */
  /* ------------------------------------------------------------------ */
  class DeliveryEstimate extends HTMLElement {
    connectedCallback() {
      const min = Number(this.dataset.min);
      const max = Number(this.dataset.max);
      const skipWeekends = this.dataset.skipWeekends === 'true';
      if (Number.isNaN(min) || Number.isNaN(max)) return;

      const addDays = (days) => {
        const date = new Date();
        let added = 0;
        while (added < days) {
          date.setDate(date.getDate() + 1);
          const day = date.getDay();
          if (skipWeekends && (day === 0 || day === 6)) continue;
          added += 1;
        }
        return date;
      };

      let format;
      try {
        format = new Intl.DateTimeFormat(theme.locale || undefined, { weekday: 'short', month: 'short', day: 'numeric' });
      } catch (error) {
        format = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
      }

      const from = this.querySelector('[data-estimate-from]');
      const to = this.querySelector('[data-estimate-to]');
      if (!from || !to) return;
      from.textContent = format.format(addDays(min));
      to.textContent = format.format(addDays(max));
      this.querySelector('[data-estimate-fallback]').hidden = true;
      this.querySelector('[data-estimate-dates]').hidden = false;
    }
  }
  define('delivery-estimate', DeliveryEstimate);

  /* ------------------------------------------------------------------ */
  /* Sale countdown                                                      */
  /* ------------------------------------------------------------------ */
  class CountdownTimer extends HTMLElement {
    connectedCallback() {
      const match = (this.dataset.end || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?$/);
      this.end = match
        ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4] ?? 23), Number(match[5] ?? 59))
        : null;
      this.parts = {
        days: this.querySelector('[data-days]'),
        hours: this.querySelector('[data-hours]'),
        minutes: this.querySelector('[data-minutes]'),
        seconds: this.querySelector('[data-seconds]'),
      };
      this.tick();
      this.timer = setInterval(() => this.tick(), 1000);
    }

    disconnectedCallback() {
      clearInterval(this.timer);
    }

    tick() {
      const remaining = this.end ? this.end.getTime() - Date.now() : -1;
      if (remaining <= 0) {
        clearInterval(this.timer);
        this.expire();
        return;
      }
      const total = Math.floor(remaining / 1000);
      const pad = (n) => String(n).padStart(2, '0');
      this.parts.days.textContent = pad(Math.floor(total / 86400));
      this.parts.hours.textContent = pad(Math.floor((total % 86400) / 3600));
      this.parts.minutes.textContent = pad(Math.floor((total % 3600) / 60));
      this.parts.seconds.textContent = pad(total % 60);
    }

    expire() {
      if (this.hasAttribute('data-design-mode')) {
        const note = this.querySelector('[data-expired-note]');
        if (note) note.hidden = false;
        return;
      }
      const section = this.closest('.shopify-section') || this.closest('.countdown-banner');
      if (section) section.hidden = true;
    }
  }
  define('countdown-timer', CountdownTimer);

  /* ------------------------------------------------------------------ */
  /* Announcement bar rotation                                           */
  /* ------------------------------------------------------------------ */
  class AnnouncementSlider extends HTMLElement {
    connectedCallback() {
      this.messages = [...this.querySelectorAll('.announcement-bar__message')];
      if (this.messages.length < 2) return;
      this.index = 0;
      this.paused = false;
      const speed = (Number(this.dataset.speed) || 5) * 1000;
      this.addEventListener('mouseenter', () => (this.paused = true));
      this.addEventListener('mouseleave', () => (this.paused = false));
      this.addEventListener('focusin', () => (this.paused = true));
      this.addEventListener('focusout', () => (this.paused = false));
      this.timer = setInterval(() => {
        if (!this.paused) this.show((this.index + 1) % this.messages.length);
      }, speed);
    }

    disconnectedCallback() {
      clearInterval(this.timer);
    }

    show(index) {
      this.messages[this.index].classList.remove('is-active');
      this.messages[this.index].setAttribute('aria-hidden', 'true');
      this.index = index;
      this.messages[index].classList.add('is-active');
      this.messages[index].removeAttribute('aria-hidden');
    }
  }
  define('announcement-slider', AnnouncementSlider);

  /* ------------------------------------------------------------------ */
  /* Collection & search filters                                         */
  /* ------------------------------------------------------------------ */
  class FacetForm extends HTMLElement {
    connectedCallback() {
      this.form = this.querySelector('form');
      if (!this.form) return;
      this.form.addEventListener('change', () => this.apply());
      this.form.addEventListener('submit', (event) => {
        event.preventDefault();
        this.apply();
      });
    }

    apply() {
      const params = new URLSearchParams();
      for (const [key, value] of new FormData(this.form)) {
        if (value !== '') params.append(key, value);
      }
      this.classList.add('is-loading');
      window.location.href = `${this.form.getAttribute('action')}?${params.toString()}`;
    }
  }
  define('facet-form', FacetForm);

  /* ------------------------------------------------------------------ */
  /* Country / language selector                                         */
  /* ------------------------------------------------------------------ */
  class LocalizationForm extends HTMLElement {
    connectedCallback() {
      const form = this.querySelector('form');
      this.querySelectorAll('select').forEach((select) => select.addEventListener('change', () => form.submit()));
    }
  }
  define('localization-form', LocalizationForm);

  /* ------------------------------------------------------------------ */
  /* Order tracking                                                      */
  /* ------------------------------------------------------------------ */
  class TrackOrderForm extends HTMLElement {
    connectedCallback() {
      const form = this.querySelector('form');
      const input = this.querySelector('input[name="tracking_number"]');
      const error = this.querySelector('[data-tracking-error]');
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        const number = input.value.replace(/\s+/g, '').trim();
        if (!number) {
          error.hidden = false;
          input.setAttribute('aria-invalid', 'true');
          input.focus();
          return;
        }
        error.hidden = true;
        input.removeAttribute('aria-invalid');
        const template = this.dataset.urlTemplate || 'https://t.17track.net/en#nums={tracking_number}';
        const url = template.includes('{tracking_number}')
          ? template.replace('{tracking_number}', encodeURIComponent(number))
          : template + encodeURIComponent(number);
        window.open(url, '_blank', 'noopener');
      });
    }
  }
  define('track-order-form', TrackOrderForm);

  /* ------------------------------------------------------------------ */
  /* Product recommendations                                             */
  /* ------------------------------------------------------------------ */
  class ProductRecommendations extends HTMLElement {
    connectedCallback() {
      if (this.querySelector('.product-grid')) return; // already rendered (theme editor)
      const load = async () => {
        try {
          const response = await fetch(this.dataset.url);
          const text = await response.text();
          const doc = new DOMParser().parseFromString(text, 'text/html');
          const fresh = doc.querySelector('product-recommendations');
          if (fresh && fresh.querySelector('.product-grid')) {
            this.innerHTML = fresh.innerHTML;
          } else {
            this.hidden = true;
          }
        } catch (error) {
          this.hidden = true;
        }
      };
      if (!('IntersectionObserver' in window)) {
        load();
        return;
      }
      const observer = new IntersectionObserver(
        (entries) => {
          if (!entries[0].isIntersecting) return;
          observer.disconnect();
          load();
        },
        { rootMargin: '0px 0px 400px 0px' }
      );
      observer.observe(this);
    }
  }
  define('product-recommendations', ProductRecommendations);

  /* ------------------------------------------------------------------ */
  /* Mobile menu                                                         */
  /* ------------------------------------------------------------------ */
  class HeaderDrawer extends HTMLElement {
    connectedCallback() {
      this.details = this.querySelector('details');
      this.details.addEventListener('toggle', () => {
        document.documentElement.classList.toggle('scroll-lock', this.details.open);
        if (this.details.open) {
          const close = this.querySelector('[data-menu-close]');
          if (close) requestAnimationFrame(() => close.focus());
        }
      });
      this.details.addEventListener('click', (event) => {
        // Clicks on the backdrop (the details element itself) or the close button close the menu.
        if (event.target === this.details || event.target.closest('[data-menu-close]')) {
          event.preventDefault();
          this.details.open = false;
          this.details.querySelector('summary').focus();
        }
      });
      this.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && this.details.open) {
          this.details.open = false;
          this.details.querySelector('summary').focus();
        }
      });
      window.matchMedia('(min-width: 990px)').addEventListener('change', (event) => {
        if (event.matches) this.details.open = false;
      });
    }
  }
  define('header-drawer', HeaderDrawer);

  /* ------------------------------------------------------------------ */
  /* Share button                                                        */
  /* ------------------------------------------------------------------ */
  class ShareButton extends HTMLElement {
    connectedCallback() {
      const button = this.querySelector('button');
      const label = this.querySelector('[data-share-label]');
      button.addEventListener('click', async () => {
        const url = button.dataset.shareUrl;
        if (navigator.share) {
          try {
            await navigator.share({ title: button.dataset.shareTitle, url });
          } catch (error) {
            /* share cancelled */
          }
          return;
        }
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(url);
          const original = label.textContent;
          label.textContent = theme.strings.copied;
          setTimeout(() => (label.textContent = original), 2000);
        }
      });
    }
  }
  define('share-button', ShareButton);

  /* ------------------------------------------------------------------ */
  /* Cart page: update quantities automatically                          */
  /* ------------------------------------------------------------------ */
  class CartForm extends HTMLElement {
    connectedCallback() {
      const form = this.querySelector('form');
      const submit = debounce(() => {
        this.classList.add('is-loading');
        form.submit();
      }, 500);
      this.addEventListener('change', (event) => {
        if (event.target.matches('.quantity__input')) submit();
      });
    }
  }
  define('cart-form', CartForm);

  /* ------------------------------------------------------------------ */
  /* Dropdowns: close on outside click / Escape, hover on desktop        */
  /* ------------------------------------------------------------------ */
  const dropdownSelector = 'details[data-dropdown], details[data-facet], details[data-search-toggle]';

  document.addEventListener('click', (event) => {
    document.querySelectorAll(`${dropdownSelector}[open]`).forEach((details) => {
      if (!details.contains(event.target)) details.open = false;
    });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    document.querySelectorAll(`${dropdownSelector}[open]`).forEach((details) => {
      details.open = false;
      const summary = details.querySelector('summary');
      if (details.contains(document.activeElement) && summary) summary.focus();
    });
  });

  document.addEventListener(
    'toggle',
    (event) => {
      const details = event.target;
      if (!(details instanceof HTMLDetailsElement) || !details.open) return;
      if (details.matches('[data-search-toggle]')) {
        const input = details.querySelector('input[type="search"]');
        if (input) setTimeout(() => input.focus(), 50);
      }
      if (details.matches('[data-facet], [data-dropdown]')) {
        document.querySelectorAll(`${dropdownSelector}[open]`).forEach((other) => {
          if (other !== details) other.open = false;
        });
      }
    },
    true
  );

  const hoverQuery = window.matchMedia('(hover: hover) and (min-width: 990px)');
  document.querySelectorAll('details[data-dropdown]').forEach((details) => {
    const item = details.closest('.header__menu-item') || details;
    item.addEventListener('mouseenter', () => {
      if (hoverQuery.matches) details.open = true;
    });
    item.addEventListener('mouseleave', () => {
      if (hoverQuery.matches) details.open = false;
    });
  });
})();
