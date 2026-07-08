/**
 * FakeStyle | fs-premium-interactions.js v3
 * Hamburger fix · Scroll reveal · Button feedback · Skeletons · Toast
 */
(function () {
  'use strict';

  /* ── Utils ── */
  const raf = fn => requestAnimationFrame(fn);
  const $ = id => document.getElementById(id);

  /* ─────────────────────────────────────────────
     1. BUTTON PRESS FEEDBACK — delegation
  ───────────────────────────────────────────── */
  function initButtonFeedback() {
    document.addEventListener('pointerdown', e => {
      const btn = e.target.closest('button, .btn, .filter-btn');
      if (!btn || btn.disabled) return;
      btn.style.transform = 'scale(0.96)';
    }, { passive: true });

    const reset = e => {
      const btn = e.target.closest('button, .btn, .filter-btn');
      if (btn) btn.style.transform = '';
    };
    document.addEventListener('pointerup', reset, { passive: true });
    document.addEventListener('pointercancel', reset, { passive: true });
  }

  /* ─────────────────────────────────────────────
     2. INPUT FOCUS LIFT
  ───────────────────────────────────────────── */
  function initInputFocus() {
    document.addEventListener('focusin', e => {
      const input = e.target.closest('input:not([type=checkbox]):not([type=radio]), select, textarea');
      if (!input) return;
      const wrap = input.closest('.field-group') || input.parentElement;
      if (wrap) wrap.style.transform = 'translateY(-1px)';
      const label = wrap && wrap.querySelector('.field-label');
      if (label) label.style.color = '#aaa';
    }, { passive: true });

    document.addEventListener('focusout', e => {
      const input = e.target.closest('input, select, textarea');
      if (!input) return;
      const wrap = input.closest('.field-group') || input.parentElement;
      if (wrap) wrap.style.transform = '';
      const label = wrap && wrap.querySelector('.field-label');
      if (label) label.style.color = '';
    }, { passive: true });
  }

  /* ─────────────────────────────────────────────
     3. RIPPLE on primary buttons
  ───────────────────────────────────────────── */
  function initRipple() {
    // @keyframes fs-ripple is defined in design-system.css — no injection needed
    document.addEventListener('pointerdown', e => {
      const btn = e.target.closest('.btn-pro-checkout, .btn-primary, .fs-btn-primary, .btn-drop-cta, .hero-cta, .qv-btn-add');
      if (!btn) return;
      const old = btn.querySelector('.fs-ripple');
      if (old) old.remove();
      const rect = btn.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 2;
      const r = document.createElement('span');
      r.className = 'fs-ripple';
      r.style.cssText = `position:absolute;width:${size}px;height:${size}px;left:${e.clientX - rect.left - size / 2}px;top:${e.clientY - rect.top - size / 2}px;border-radius:50%;background:rgba(255,255,255,0.18);pointer-events:none;transform:scale(0);animation:fs-ripple 500ms cubic-bezier(0.23,1,0.32,1) forwards;z-index:0;`;
      btn.style.position = 'relative';
      btn.style.overflow = 'hidden';
      btn.appendChild(r);
      setTimeout(() => r.remove(), 600);
    }, { passive: true });
  }


  /* ─────────────────────────────────────────────
     5. FILTER SCROLL FADE
  ───────────────────────────────────────────── */
  function initFilterScroll() {
    const el = $('filter-container');
    if (!el) return;
    const update = () => {
      const atStart = el.scrollLeft <= 4;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 8;
      let mask = '';
      if (!atStart && !atEnd) mask = 'linear-gradient(to right,transparent 0%,black 8%,black 88%,transparent 100%)';
      else if (!atEnd) mask = 'linear-gradient(to right,black 85%,transparent 100%)';
      else if (!atStart) mask = 'linear-gradient(to left,black 85%,transparent 100%)';
      el.style.webkitMaskImage = mask;
      el.style.maskImage = mask;
    };
    el.addEventListener('scroll', update, { passive: true });
    setTimeout(update, 200);
  }

  /* ─────────────────────────────────────────────
     6. CARD SCROLL REVEAL — IntersectionObserver
  ───────────────────────────────────────────── */
  function initCardReveal() {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.style.opacity = '1';
        e.target.style.transform = 'translateY(0)';
        io.unobserve(e.target);
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -20px 0px' });

    function observeCards() {
      document.querySelectorAll('.card').forEach(card => {
        if (card._revealObserved) return;
        card._revealObserved = true;
        card.style.opacity = '0';
        card.style.transform = 'translateY(18px)';
        card.style.transition = 'opacity 380ms cubic-bezier(0.23,1,0.32,1), transform 380ms cubic-bezier(0.23,1,0.32,1)';
        io.observe(card);
      });
    }

    const grid = $('product-grid');
    if (grid) new MutationObserver(observeCards).observe(grid, { childList: true });
    const tGrid = $('trending-grid');
    if (tGrid) new MutationObserver(observeCards).observe(tGrid, { childList: true });
    observeCards();
  }

  /* ─────────────────────────────────────────────
     7. SECTION REVEAL
  ───────────────────────────────────────────── */
  function initSectionReveal() {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.style.opacity = '1';
        e.target.style.transform = 'none';
        io.unobserve(e.target);
      });
    }, { threshold: 0.12 });
    document.querySelectorAll('.section-header, .fs-section-title, .fs-about-compact').forEach(el => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(14px)';
      el.style.transition = 'opacity 400ms cubic-bezier(0.23,1,0.32,1), transform 400ms cubic-bezier(0.23,1,0.32,1)';
      io.observe(el);
    });
  }

  /* ─────────────────────────────────────────────
     8. WISHLIST HEART BURST
  ───────────────────────────────────────────── */
  function initWishlistFeedback() {
    document.addEventListener('click', e => {
      const btn = e.target.closest('.card-wishlist-btn');
      if (!btn) return;
      btn.classList.remove('burst');
      void btn.offsetWidth;
      btn.classList.add('burst');
      btn.addEventListener('animationend', () => btn.classList.remove('burst'), { once: true });
    }, { passive: true });
  }

  /* ─────────────────────────────────────────────
     9. LIVE FIELD VALIDATION
  ───────────────────────────────────────────── */
  function initLiveValidation() {
    document.addEventListener('input', e => {
      const input = e.target;
      if (!input.matches('input[type=text],input[type=email],textarea')) return;
      if (!input.closest('.col-unified, .pro-input-wrap')) return;
      input.style.borderColor = (input.value.trim() && !input.classList.contains('input-error'))
        ? 'rgba(0,204,102,0.25)' : '';
    }, { passive: true });
    document.addEventListener('change', e => {
      const sel = e.target;
      if (!sel.matches('select')) return;
      sel.style.borderColor = sel.value ? 'rgba(0,204,102,0.25)' : '';
    }, { passive: true });
  }

  /* ─────────────────────────────────────────────
     10. HEADER SCROLL EFFECT
  ───────────────────────────────────────────── */
  function initHeaderScroll() {
    const header = document.querySelector('header');
    if (!header) return;
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      raf(() => {
        header.classList.toggle('scrolled', window.scrollY > 20);
        ticking = false;
      });
    }, { passive: true });
  }

  /* ─────────────────────────────────────────────
     11. SCROLL TO TOP BUTTON
  ───────────────────────────────────────────── */
  function initScrollToTop() {
    const existing = $('fs-scroll-top');
    if (existing) return;
    const btn = document.createElement('button');
    btn.id = 'fs-scroll-top';
    btn.setAttribute('aria-label', 'Volver arriba');
    btn.innerHTML = '<i class="ph ph-arrow-up"></i>';
    btn.style.cssText = [
      'position:fixed', 'bottom:24px', 'right:20px',
      'width:44px', 'height:44px',
      'background:var(--accent-color,#FF0000)',
      'color:#fff', 'border:none', 'border-radius:50%',
      'display:flex', 'align-items:center', 'justify-content:center',
      'font-size:1.2rem', 'cursor:pointer',
      'opacity:0', 'transform:translateY(16px)',
      'transition:opacity 280ms cubic-bezier(0.23,1,0.32,1),transform 280ms cubic-bezier(0.34,1.56,0.64,1)',
      'z-index:998', 'box-shadow:0 4px 20px rgba(255,0,0,0.35)',
      'pointer-events:none'
    ].join(';');
    document.body.appendChild(btn);

    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      raf(() => {
        const show = window.scrollY > 400;
        btn.style.opacity = show ? '1' : '0';
        btn.style.transform = show ? 'translateY(0)' : 'translateY(16px)';
        btn.style.pointerEvents = show ? 'auto' : 'none';
        ticking = false;
      });
    }, { passive: true });

    btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  /* ─────────────────────────────────────────────
     12. TOAST UTILITY
  ───────────────────────────────────────────── */
  window.FSToast = {
    show(msg, type = '', duration = 2800) {
      const existing = document.querySelector('.fs-toast-v3');
      if (existing) existing.remove();
      const t = document.createElement('div');
      t.className = 'fs-toast-v3' + (type ? ' ' + type : '');
      const icon = type === 'success' ? '<i class="ph ph-check-circle"></i>'
                 : type === 'error'   ? '<i class="ph ph-warning"></i>'
                 : '<i class="ph ph-info"></i>';
      t.innerHTML = icon + ' ' + msg;
      document.body.appendChild(t);
      raf(() => raf(() => t.classList.add('show')));
      setTimeout(() => {
        t.classList.remove('show');
        setTimeout(() => t.remove(), 350);
      }, duration);
    }
  };

  /* ─────────────────────────────────────────────
     13. SKELETON LOADERS — show while loading
  ───────────────────────────────────────────── */
  window.FSSkeletons = {
    show(count = 6) {
      const grid = $('product-grid');
      if (!grid) return;
      let html = '';
      for (let i = 0; i < count; i++) {
        html += `<div class="fs-skeleton-card">
          <div class="fs-skeleton fs-skeleton-img"></div>
          <div class="fs-skeleton-body">
            <div class="fs-skeleton fs-skeleton-tag"></div>
            <div class="fs-skeleton fs-skeleton-title"></div>
            <div class="fs-skeleton fs-skeleton-price"></div>
            <div class="fs-skeleton fs-skeleton-btn"></div>
          </div>
        </div>`;
      }
      grid.innerHTML = html;
    },
    hide() {
      // Products will be rendered by App — no action needed
    }
  };

  /* ─────────────────────────────────────────────
     14. VISUAL PATCHES — Avatares / Footer logo
  ───────────────────────────────────────────── */
  function initVisualPatches() {
    const AVATARS = [
      { initials: 'KC', bg: 'linear-gradient(135deg,#1a1a2e,#16213e)', color: '#9999ff' },
      { initials: 'MR', bg: 'linear-gradient(135deg,#2e0a0a,#4d0000)', color: '#ff8888' },
      { initials: 'JL', bg: 'linear-gradient(135deg,#0a2e0a,#004d00)', color: '#66ff99' },
      { initials: 'AS', bg: 'linear-gradient(135deg,#2e2a0a,#4d3d00)', color: '#ffcc55' },
    ];

    function injectAvatars() {
      const wrap = document.querySelector('.fs-hero-social-avatars');
      if (!wrap || wrap.querySelector('.fs-avatar-item')) return;
      wrap.querySelectorAll('img').forEach(img => img.remove());
      const badge = wrap.querySelector('.fs-hero-social-more');
      // @keyframes avatar-pop is defined in design-system.css — no injection needed
      AVATARS.forEach(({ initials, bg, color }, i) => {
        const div = document.createElement('div');
        div.className = 'fs-avatar-item';
        div.style.cssText = `background:${bg};color:${color};font-family:Outfit,sans-serif;font-weight:800;font-size:0.78rem;letter-spacing:0.5px;animation:avatar-pop 300ms ${i * 60}ms cubic-bezier(0.34,1.56,0.64,1) both;`;
        div.textContent = initials;
        div.setAttribute('aria-label', `Cliente ${initials}`);
        if (badge) wrap.insertBefore(div, badge);
        else wrap.appendChild(div);
      });
    }

    function patchFooterLogo() {
      const wrap = document.querySelector('.fs-footer-logo-wrap');
      if (!wrap) return;
      const img = wrap.querySelector('.fs-footer-logo-img');
      if (img && (!img.src || img.src === window.location.href)) {
        const span = document.createElement('span');
        span.className = 'logo';
        span.innerHTML = 'Fake<span style="color:var(--accent-color,#FF0000)">Style</span>.';
        wrap.appendChild(span);
      }
    }

    injectAvatars();
    patchFooterLogo();

    const app = $('app');
    if (app) {
      let timer;
      new MutationObserver(() => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (!document.querySelector('.fs-avatar-item')) injectAvatars();
        }, 120);
      }).observe(app, { childList: true, subtree: true });
    }
  }

  /* ─────────────────────────────────────────────
     15. PWA INSTALL PROMPT
  ───────────────────────────────────────────── */
  function initPWAInstallPrompt() {
    let deferredPrompt;
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      deferredPrompt = e;
      if (!sessionStorage.getItem('fs-install-dismissed')) {
        setTimeout(showBanner, 8000);
      }
    });

    function showBanner() {
      if ($('fs-install-banner')) return;
      const banner = document.createElement('div');
      banner.id = 'fs-install-banner';
      banner.style.cssText = 'position:fixed;bottom:20px;left:50%;transform:translateX(-50%) translateY(120%);width:calc(100% - 2rem);max-width:420px;background:var(--card-bg,#111);border:1px solid rgba(255,255,255,0.1);border-radius:16px;padding:1rem 1.2rem;display:flex;align-items:center;gap:1rem;z-index:1000;box-shadow:0 8px 32px rgba(0,0,0,0.7);transition:transform 400ms cubic-bezier(0.34,1.56,0.64,1);';
      banner.innerHTML = `<div style="width:44px;height:44px;background:var(--accent-color,#FF0000);border-radius:10px;display:flex;align-items:center;justify-content:center;flex-shrink:0;"><i class="ph ph-shopping-cart-simple" style="color:#fff;font-size:1.4rem;"></i></div><div style="flex:1;"><div style="font-size:0.82rem;font-weight:700;color:#fff;">Instala FakeStyle</div><div style="font-size:0.72rem;color:#888;">Acceso rápido y mejor experiencia.</div></div><button id="fsi-install" style="background:var(--accent-color,#FF0000);color:#fff;padding:0.45rem 0.9rem;border-radius:8px;font-size:0.72rem;font-weight:700;text-transform:uppercase;border:none;cursor:pointer;white-space:nowrap;">Instalar</button><button id="fsi-close" style="background:none;border:none;color:#666;font-size:1.2rem;cursor:pointer;padding:0.2rem;line-height:1;"><i class="ph ph-x"></i></button>`;
      document.body.appendChild(banner);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        banner.style.transform = 'translateX(-50%) translateY(0)';
      }));

      $('fsi-install').onclick = async () => {
        banner.remove();
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
      };
      $('fsi-close').onclick = () => {
        banner.style.transform = 'translateX(-50%) translateY(140%)';
        setTimeout(() => banner.remove(), 450);
        sessionStorage.setItem('fs-install-dismissed', '1');
      };
    }
  }

  /* ─────────────────────────────────────────────
     16. GLOBAL IMAGE FALLBACK
  ───────────────────────────────────────────── */
  function initGlobalImageFallback() {
    window.addEventListener('error', e => {
      if (e.target.tagName !== 'IMG') return;
      const img = e.target;
      if (img.dataset.triedFallback) return;
      img.dataset.triedFallback = 'true';
      img.src = 'https://placehold.co/600x800/1a1a1a/333333?text=FakeStyle';
    }, true);
  }

  /* ─────────────────────────────────────────────
     INIT
  ───────────────────────────────────────────── */
  function init() {
    initButtonFeedback();
    initInputFocus();
    initRipple();
    initWishlistFeedback();
    initLiveValidation();
    initScrollToTop();
    initHeaderScroll();
    initPWAInstallPrompt();
    initGlobalImageFallback();

    setTimeout(() => {
      initFilterScroll();
      initCardReveal();
      initSectionReveal();
      initVisualPatches();
    }, 600);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => raf(() => raf(init)));
  } else {
    raf(() => raf(init));
  }

})();
