/**
 * ═══════════════════════════════════════════════════════════════
 * FakeStyle | app-core.js v2 — Motor de UI Nativa
 * Overlay manager · Drawer controller · Safe area
 * NOTE: Touch feedback handled by fs-premium-interactions.js
 * ═══════════════════════════════════════════════════════════════
 */
(function () {
  'use strict';

  /* ─────────────────────────────────────────
     1. OVERLAY PREMIUM — backdrop for custom drawers
  ───────────────────────────────────────── */
  let overlay = document.querySelector('.premium-blur-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'premium-blur-overlay';
    overlay.style.cssText = [
      'position:fixed', 'inset:0', 'z-index:8900',
      'background:rgba(0,0,0,0)', 'pointer-events:none',
      'transition:background 280ms ease', 'will-change:background'
    ].join(';');
    document.body.appendChild(overlay);
  }

  /* ─────────────────────────────────────────
     2. FAKESTYLE UI — Drawer / modal controller
     Only manages CUSTOM drawers (cart panel, etc.)
     Bootstrap modals are handled by Bootstrap 5 itself.
  ───────────────────────────────────────── */
  let _drawerLockCount = 0;

  const FakestyleUI = {
    openDrawer(drawerId) {
      const drawer = document.getElementById(drawerId);
      if (!drawer) return;
      _drawerLockCount++;
      if (_drawerLockCount === 1) document.body.style.overflow = 'hidden';
      overlay.style.background = 'rgba(0,0,0,0.55)';
      overlay.style.pointerEvents = 'auto';
      drawer.classList.add('is-opened');
    },

    closeAllDrawers() {
      _drawerLockCount = 0;
      document.body.style.overflow = '';
      overlay.style.background = 'rgba(0,0,0,0)';
      overlay.style.pointerEvents = 'none';
      document.querySelectorAll('.premium-drawer, .fs-custom-drawer').forEach(el => {
        el.classList.remove('is-opened');
      });
    }
  };

  /* ─────────────────────────────────────────
     3. EVENT BINDINGS — Safe overlay click
  ───────────────────────────────────────── */
  overlay.addEventListener('click', () => FakestyleUI.closeAllDrawers(), { passive: true });

  /* ─────────────────────────────────────────
     4. SAFE AREA — inject CSS env() variables
     Ensures body padding respects iOS notch
  ───────────────────────────────────────── */
  function initSafeArea() {
    const style = document.createElement('style');
    style.id = 'fs-safe-area';
    style.textContent = `
      :root {
        --safe-top:    env(safe-area-inset-top, 0px);
        --safe-bottom: env(safe-area-inset-bottom, 0px);
        --safe-left:   env(safe-area-inset-left, 0px);
        --safe-right:  env(safe-area-inset-right, 0px);
      }
    `;
    if (!document.getElementById('fs-safe-area')) {
      document.head.appendChild(style);
    }
  }

  /* ─────────────────────────────────────────
     5. DYNAMIC VIEWPORT — dvh support fallback
     Fixes iOS "rubber band" viewport height issues
  ───────────────────────────────────────── */
  function initDynamicViewport() {
    const update = () => {
      const vh = window.innerHeight * 0.01;
      document.documentElement.style.setProperty('--dvh', `${vh}px`);
    };
    update();
    window.addEventListener('resize', update, { passive: true });
    // Also update on orientation change (iOS)
    window.addEventListener('orientationchange', () => setTimeout(update, 200), { passive: true });
  }

  /* ─────────────────────────────────────────
     6. MOMENTUM SCROLL — enable on iOS touch targets
  ───────────────────────────────────────── */
  function initMomentumScroll() {
    document.querySelectorAll(
      '.cart-panel-items, .modal-info, .nav-mobile-panel, .co-scroll-area, #filter-container'
    ).forEach(el => {
      el.style.webkitOverflowScrolling = 'touch';
      el.style.overscrollBehavior = 'contain';
    });
  }

  /* ─────────────────────────────────────────
     INIT — run on DOMContentLoaded
  ───────────────────────────────────────── */
  function init() {
    initSafeArea();
    initDynamicViewport();
    setTimeout(initMomentumScroll, 300);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Expose for external use
  window.FakestyleUI = FakestyleUI;

})();
