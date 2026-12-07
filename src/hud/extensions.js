         function patchYoutubeDrawers() {
            try {
               const host = (window.location.hostname || '').toLowerCase();
               if (!host.includes('youtube.com')) return true;
               const drawers = document.querySelectorAll('tp-yt-app-drawer');
               let patchedGuide = false;
               for (let i = 0; i < drawers.length; i++) {
                  const d = drawers[i];
                  const sr = d && d.shadowRoot;
                  if (!sr) continue;
                  if (d.id === 'guide') patchedGuide = true;
                  if (!sr.getElementById('__fnx_yt_drawer_fix__')) {
                     const st = document.createElement('style');
                     st.id = '__fnx_yt_drawer_fix__';
                     st.textContent = `
                                #contentContainer {
                                    padding-top: 0 !important;
                                    padding-bottom: 0 !important;
                                    top: 0 !important;
                                    bottom: 0 !important;
                                    height: 100% !important;
                                    max-height: 100% !important;
                                }
                            `;
                     sr.appendChild(st);
                  }
               }
               return patchedGuide;
            } catch (_) {
               return true;
            }
         }

         let ytAdSkipperActive = false;
         let ytStopTeardown = null;
         function syncYouTubeAdSkipper() {
            if (IS_HUD_SHELL) return;
            const whitelisted = typeof isCurrentHostWhitelisted === 'function' && isCurrentHostWhitelisted();
            const enabled = !whitelisted && (config.adblock !== false || !!config.ext_yt_ad_skipper);
            const existingCosmetic = document.getElementById('__fnx_yt_cosmetic__');
            if (!enabled) {
               if (existingCosmetic) existingCosmetic.remove();
               if (ytStopTeardown) {
                  ytStopTeardown();
                  ytStopTeardown = null;
               }
               ytAdSkipperActive = false;
               return;
            }
            try {
               const host = (window.location.hostname || '').toLowerCase();
               if (!host.includes('youtube.com')) return;

               // Cosmetic hiding for Mobile (m.youtube.com) & Desktop YouTube feed/banner/overlay ads
               if (!existingCosmetic && (document.head || document.documentElement)) {
                  const st = document.createElement('style');
                  st.id = '__fnx_yt_cosmetic__';
                  st.textContent =
                     'ytm-promoted-sparkles-web-renderer,ytm-promoted-video-renderer,ytm-ad-slot-renderer,ad-slot-renderer,ytm-in-feed-ad-layout-renderer,ytm-companion-slot,ytm-statement-banner-renderer,ytm-mealbar-promo-renderer,ytm-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"],.ytp-ad-overlay-container,.ytp-ad-image-overlay,.ytp-ad-text-overlay,ytd-ad-slot-renderer,ytd-in-feed-ad-layout-renderer,ytd-display-ad-renderer,ytd-promoted-sparkles-web-renderer,ytd-promoted-video-renderer,ytd-banner-promo-renderer,ytd-statement-banner-renderer,#masthead-ad,#player-ads,ytd-companion-slot-renderer{display:none!important;}';
                  (document.head || document.documentElement).appendChild(st);
               }

               if (ytAdSkipperActive) return;
               ytAdSkipperActive = true;

               if (!IS_CONTENT_TAB) {
                  if (!patchYoutubeDrawers()) {
                     let dTries = 0;
                     const drawerTimer = setInterval(() => {
                        if (patchYoutubeDrawers() || ++dTries > 30)
                           clearInterval(drawerTimer);
                     }, 250);
                  }
                  document.addEventListener(
                     'DOMContentLoaded',
                     patchYoutubeDrawers,
                     { once: true },
                  );
                  window.addEventListener('load', patchYoutubeDrawers, {
                     once: true,
                  });
                  window.addEventListener(
                     'yt-navigate-finish',
                     () => setTimeout(patchYoutubeDrawers, 120),
                     { passive: true },
                  );
               }

               let savedRate = 1.0;
               let savedMuted = false;
               let playerEl = null;
               let adPollTimer = null;
               let wasAd = false;
               let lastSeekAdKey = '';
               let recoveryTimer = null;

               const recoverMainVideoIfStalled = () => {
                  if (recoveryTimer) {
                     clearTimeout(recoveryTimer);
                     recoveryTimer = null;
                  }
                  const attemptPlay = (delayMs, allowPlayerApi) => {
                     recoveryTimer = setTimeout(() => {
                        recoveryTimer = null;
                        if (!playerEl || !playerEl.isConnected) return;
                        const stillAd =
                           playerEl.classList.contains('ad-showing') ||
                           playerEl.classList.contains('ad-interrupting');
                        if (stillAd) return;
                        const vid = playerEl.querySelector('video');
                        if (!vid) return;
                        if (vid.playbackRate > 4.0) {
                           try { vid.playbackRate = savedRate || 1.0; } catch (_) {}
                        }
                        vid.muted = !!(isTabMutedState || savedMuted);
                        if (vid.paused && !vid.ended && vid.currentTime < 2.0) {
                           try {
                              const p = vid.play();
                              if (p && typeof p.catch === 'function') p.catch(() => {});
                           } catch (_) {}
                           if (allowPlayerApi && typeof playerEl.playVideo === 'function') {
                              try { playerEl.playVideo(); } catch (_) {}
                           }
                        }
                     }, delayMs);
                  };
                  attemptPlay(220, false);
                  setTimeout(() => {
                     if (!playerEl || !playerEl.isConnected) return;
                     if (
                        playerEl.classList.contains('ad-showing') ||
                        playerEl.classList.contains('ad-interrupting')
                     ) return;
                     const vid = playerEl.querySelector('video');
                     if (vid && (vid.paused || vid.readyState < 2) && !vid.ended && vid.currentTime < 2.0) {
                        try {
                           const p = vid.play();
                           if (p && typeof p.catch === 'function') p.catch(() => {});
                        } catch (_) {}
                        if (typeof playerEl.playVideo === 'function') {
                           try { playerEl.playVideo(); } catch (_) {}
                        }
                     }
                  }, 750);
               };

               const skipAds = () => {
                  if (config.adblock === false && !config.ext_yt_ad_skipper) {
                     if (adPollTimer) {
                        clearInterval(adPollTimer);
                        adPollTimer = null;
                     }
                     return;
                  }
                  if (!playerEl || !playerEl.isConnected) {
                     playerEl = document.querySelector('.html5-video-player, #movie_player');
                  }
                  if (!playerEl) return;

                  const isAd =
                     playerEl.classList.contains('ad-showing') ||
                     playerEl.classList.contains('ad-interrupting');
                  const v = playerEl.querySelector('video');

                  if (isAd) {
                     if (!wasAd && v) {
                        savedMuted = !!v.muted;
                     }
                     wasAd = true;
                     if (!adPollTimer) {
                        adPollTimer = setInterval(skipAds, 220);
                     }
                     const skipBtn = playerEl.querySelector(
                        'button.ytp-ad-skip-button-modern, button.ytp-ad-skip-button, .ytp-skip-ad-button, .ytp-ad-skip-button-container button, .ytp-ad-skip-button-slot button',
                     );
                     if (skipBtn && typeof skipBtn.click === 'function') {
                        try {
                           skipBtn.click();
                        } catch (_) {}
                     }
                     const overlayBtn = playerEl.querySelector(
                        '.ytp-ad-overlay-close-button',
                     );
                     if (overlayBtn && typeof overlayBtn.click === 'function') {
                        try {
                           overlayBtn.click();
                        } catch (_) {}
                     }
                     if (v) {
                        v.muted = true;
                        // Gentle 8x speed + single safe seek (350ms before EOF) avoids Android MediaCodec/MSE black-screen stalls
                        if (v.readyState >= 2 && isFinite(v.duration) && v.duration > 1.0 && v.duration < 180) {
                           const adKey = (v.currentSrc || '') + '|' + Math.round(v.duration * 10);
                           try {
                              v.playbackRate = 8.0;
                           } catch (_) {}
                           if (adKey !== lastSeekAdKey && v.currentTime < v.duration - 0.5) {
                              lastSeekAdKey = adKey;
                              try {
                                 v.currentTime = Math.max(0, v.duration - 0.35);
                              } catch (_) {}
                           }
                        }
                     }
                  } else {
                     if (wasAd) {
                        wasAd = false;
                        lastSeekAdKey = '';
                        if (v) {
                           try { v.playbackRate = savedRate || 1.0; } catch (_) {}
                           v.muted = !!(isTabMutedState || savedMuted);
                        }
                        recoverMainVideoIfStalled();
                     } else if (v) {
                        if (v.playbackRate > 4.0) {
                           try { v.playbackRate = savedRate || 1.0; } catch (_) {}
                           v.muted = !!(isTabMutedState || savedMuted);
                        } else if (v.playbackRate >= 0.25 && v.playbackRate <= 4.0) {
                           savedRate = v.playbackRate;
                           savedMuted = !!v.muted;
                        }
                     }
                     if (adPollTimer) {
                        clearInterval(adPollTimer);
                        adPollTimer = null;
                     }
                  }
               };

               let observedPlayer = null;
               let playerObserver = null;
               let bodyWatchObserver = null;
               let bodyWatchTimer = null;
               const attachPlayerObserver = () => {
                  const p = document.querySelector('.html5-video-player, #movie_player');
                  if (!p) return false;
                  if (p === observedPlayer && observedPlayer.isConnected) return true;
                  if (playerObserver) {
                     try {
                        playerObserver.disconnect();
                     } catch (_) {}
                  }
                  observedPlayer = p;
                  playerEl = p;
                  playerObserver = new MutationObserver(skipAds);
                  playerObserver.observe(p, {
                     attributes: true,
                     attributeFilter: ['class'],
                  });
                  skipAds();
                  return true;
               };

               const isYtVideoPage = () => {
                  const p = String((window.location && window.location.pathname) || '').toLowerCase();
                  return (
                     p.startsWith('/watch') ||
                     p.startsWith('/shorts') ||
                     p.startsWith('/live') ||
                     p.startsWith('/embed')
                  );
               };

               // Watch lazily-mounted m.youtube.com SPA player only on video routes
               const ensureBodyWatch = () => {
                  if (!isYtVideoPage()) {
                     if (bodyWatchObserver) {
                        try { bodyWatchObserver.disconnect(); } catch (_) {}
                        bodyWatchObserver = null;
                     }
                     return;
                  }
                  if (bodyWatchObserver || !document.body) return;
                  bodyWatchObserver = new MutationObserver(() => {
                     if (observedPlayer && observedPlayer.isConnected) return;
                     if (bodyWatchTimer) return;
                     bodyWatchTimer = setTimeout(() => {
                        bodyWatchTimer = null;
                        attachPlayerObserver();
                     }, 220);
                  });
                  bodyWatchObserver.observe(document.body, {
                     childList: true,
                     subtree: true,
                  });
               };

               if (!attachPlayerObserver()) {
                  let tries = 0;
                  const bootTimer = setInterval(() => {
                     if (attachPlayerObserver() || ++tries > 30)
                        clearInterval(bootTimer);
                  }, 400);
               }
               ensureBodyWatch();
               const onYtNav = () => {
                  ensureBodyWatch();
                  setTimeout(attachPlayerObserver, 180);
                  setTimeout(skipAds, 420);
               };
               window.addEventListener('yt-navigate-finish', onYtNav, { passive: true });
               window.addEventListener('state-navigateend', onYtNav, { passive: true });
               window.addEventListener('popstate', onYtNav, { passive: true });
               ytStopTeardown = () => {
                  if (adPollTimer) {
                     clearInterval(adPollTimer);
                     adPollTimer = null;
                  }
                  if (recoveryTimer) {
                     clearTimeout(recoveryTimer);
                     recoveryTimer = null;
                  }
                  if (bodyWatchTimer) {
                     clearTimeout(bodyWatchTimer);
                     bodyWatchTimer = null;
                  }
                  if (playerObserver) {
                     try {
                        playerObserver.disconnect();
                     } catch (_) {}
                     playerObserver = null;
                  }
                  if (bodyWatchObserver) {
                     try {
                        bodyWatchObserver.disconnect();
                     } catch (_) {}
                     bodyWatchObserver = null;
                  }
                  observedPlayer = null;
                  window.removeEventListener('yt-navigate-finish', onYtNav);
                  window.removeEventListener('state-navigateend', onYtNav);
                  window.removeEventListener('popstate', onYtNav);
               };
            } catch (_) {}
         }
         syncYouTubeAdSkipper();

         let ghHarmonizerActive = false;
         let ghStopTeardown = null;
         function syncGithubDrawerHarmonizer() {
            if (IS_HUD_SHELL || IS_CONTENT_TAB) return;
            if (!config.ext_gh_harmonizer) {
               if (ghStopTeardown) {
                  ghStopTeardown();
                  ghStopTeardown = null;
               }
               ghHarmonizerActive = false;
               return;
            }
            if (ghHarmonizerActive) return;
            try {
               const host = (window.location.hostname || '').toLowerCase();
               if (host !== 'github.com' && !host.endsWith('.github.com')) return;
               ghHarmonizerActive = true;

               let ghRafPending = false;
               const resetTopOffsets = () => {
                  const patched = document.querySelectorAll('[data-fnx-gh-offset]');
                  for (let i = 0; i < patched.length; i++) {
                     const n = patched[i];
                     n.removeAttribute('data-fnx-gh-offset');
                     n.removeAttribute('data-fnx-gh-top');
                     n.style.removeProperty('top');
                     n.style.removeProperty('inset-block-start');
                     n.style.removeProperty('bottom');
                     n.style.removeProperty('inset-block-end');
                     n.style.removeProperty('height');
                     n.style.removeProperty('max-height');
                     n.style.removeProperty('margin-top');
                     n.style.removeProperty('margin-bottom');
                     n.style.removeProperty('margin-block-start');
                     n.style.removeProperty('margin-block-end');
                     n.style.removeProperty('transform');
                     n.style.removeProperty('align-self');
                  }
               };

               const applyTopOffset = (node, topPx) => {
                  const topVal = `${topPx}px`;
                  const heightVal = `calc(100vh - ${topPx}px)`;
                  node.setAttribute('data-fnx-gh-offset', '1');
                  node.setAttribute('data-fnx-gh-top', String(topPx));
                  node.style.setProperty('top', topVal, 'important');
                  node.style.setProperty('inset-block-start', topVal, 'important');
                  node.style.setProperty('bottom', '0px', 'important');
                  node.style.setProperty('inset-block-end', '0px', 'important');
                  node.style.setProperty('height', heightVal, 'important');
                  node.style.setProperty('max-height', heightVal, 'important');
                  node.style.setProperty('margin-top', '0px', 'important');
                  node.style.setProperty('margin-bottom', '0px', 'important');
                  node.style.setProperty('margin-block-start', '0px', 'important');
                  node.style.setProperty('margin-block-end', '0px', 'important');
               };

               const patchDrawers = () => {
                  ghRafPending = false;
                  const deskTopVisible =
                     styles.topbar.visible_on_desktop !== false &&
                     !isFullscreen &&
                     !isMobilePlatform();
                  const tb =
                     shadowRoot && shadowRoot.getElementById('__fynexo_topbar__');
                  const tbRect = tb ? tb.getBoundingClientRect() : null;
                  let topPx = 0;
                  if (deskTopVisible && tbRect && tbRect.height > 1 && tbRect.bottom > 1) {
                     topPx = Math.ceil(tbRect.bottom);
                  } else if (deskTopVisible && document.body) {
                     topPx = Math.round(document.body.getBoundingClientRect().top);
                  }
                  if (!Number.isFinite(topPx) || topPx <= 1) {
                     resetTopOffsets();
                     return;
                  }

                  if (
                     document.body &&
                     !document.documentElement.hasAttribute('data-fynexo-internal') &&
                     document.body.getBoundingClientRect().top < topPx - 2
                  ) {
                     document.body.style.setProperty('position', 'fixed', 'important');
                     document.body.style.setProperty('top', `${topPx}px`, 'important');
                     document.body.style.setProperty('left', '0px', 'important');
                     document.body.style.setProperty('right', '0px', 'important');
                     document.body.style.setProperty('bottom', '0px', 'important');
                  }

                  // Fast O(1) bailout when no GitHub drawer/dialog/overlay is open in the DOM
                  const hasOpenOverlay = !!document.querySelector(
                     'dialog[open], modal-dialog[open], [role="dialog"], [aria-modal="true"], .Overlay, .Overlay-backdrop, [data-component="SidePanel"], [data-testid="global-navigation-modal"], aside.SidePanel, [class*="prc-Dialog-Dialog"]',
                  );
                  if (!hasOpenOverlay) return;

                  const roots = [document];
                  const customModalHosts = document.querySelectorAll(
                     'modal-dialog, primer-dialog, anchored-position',
                  );
                  for (let m = 0; m < customModalHosts.length; m++) {
                     if (customModalHosts[m] && customModalHosts[m].shadowRoot) {
                        roots.push(customModalHosts[m].shadowRoot);
                     }
                  }

                  const seeds = [];
                  for (let r = 0; r < roots.length; r++) {
                     const list = roots[r].querySelectorAll(
                        'dialog, modal-dialog, [role="dialog"], [aria-modal="true"], [popover], .Overlay, .Overlay-backdrop, .Overlay-backdrop--side, [data-component="SidePanel"], [data-testid="global-navigation-modal"], aside.SidePanel, [class*="prc-Dialog-Backdrop"], [class*="prc-Dialog-Dialog"]',
                     );
                     for (let i = 0; i < list.length; i++) seeds.push(list[i]);
                  }
                  if (typeof document.elementsFromPoint === 'function') {
                     const probeYs = [
                        Math.min(window.innerHeight - 10, topPx + 4),
                        Math.min(window.innerHeight - 10, topPx + 24),
                     ];
                     const probeXs = [28, 120, Math.max(40, window.innerWidth - 28)];
                     for (let py = 0; py < probeYs.length; py++) {
                        for (let px = 0; px < probeXs.length; px++) {
                           const hit = document.elementsFromPoint(
                              probeXs[px],
                              probeYs[py],
                           );
                           for (let h = 0; h < hit.length; h++) {
                              if (hit[h] && hit[h].id !== '__fynexo_host__') {
                                 seeds.push(hit[h]);
                              }
                           }
                        }
                     }
                  }

                  const minH = window.innerHeight * 0.45;
                  const seen = typeof Set === 'function' ? new Set() : null;
                  for (let i = 0; i < seeds.length; i++) {
                     let node = seeds[i];
                     for (
                        let depth = 0;
                        depth < 30 &&
                        node &&
                        node !== document.body &&
                        node !== document.documentElement;
                        depth++
                     ) {
                        if (node.id === '__fynexo_host__') break;
                        if (!seen || !seen.has(node)) {
                           if (seen) seen.add(node);
                           const cs = getComputedStyle(node);
                           if (
                              cs.position === 'fixed' ||
                              cs.position === 'sticky' ||
                              cs.position === 'absolute'
                           ) {
                              const rect = node.getBoundingClientRect();
                              const prevTop = parseInt(
                                 node.getAttribute('data-fnx-gh-top') || '',
                                 10,
                              );
                              if (
                                 rect.height >= minH &&
                                 (rect.top < topPx - 2 ||
                                    (Number.isFinite(prevTop) && prevTop !== topPx))
                              ) {
                                 applyTopOffset(node, topPx);
                                 const after = node.getBoundingClientRect();
                                 if (
                                    after.top < topPx - 2 &&
                                    cs.transform &&
                                    cs.transform !== 'none' &&
                                    typeof DOMMatrix === 'function'
                                 ) {
                                    try {
                                       const mat = new DOMMatrix(cs.transform);
                                       if (mat.f < -1) {
                                          node.style.setProperty(
                                             'transform',
                                             `translateX(${mat.e}px)`,
                                             'important',
                                          );
                                       }
                                    } catch (_) {}
                                 }
                                 const afterTx = node.getBoundingClientRect();
                                 if (afterTx.top < topPx - 2) {
                                    const delta = Math.ceil(topPx - afterTx.top);
                                    if (delta > 0 && delta <= topPx + 24) {
                                       node.style.setProperty(
                                          'margin-top',
                                          `${delta}px`,
                                          'important',
                                       );
                                    }
                                 }
                              }
                           }
                        }
                        node =
                           node.parentElement ||
                           (node.getRootNode && node.getRootNode().host) ||
                           null;
                     }
                  }

                  // Final safety pass if an open dialog/drawer is still partially above topPx (e.g. centered flex child)
                  for (let r = 0; r < roots.length; r++) {
                     const dialogs = roots[r].querySelectorAll(
                        'dialog[open], [role="dialog"], [aria-modal="true"], [data-testid="global-navigation-modal"], .Overlay--drawer',
                     );
                     for (let i = 0; i < dialogs.length; i++) {
                        const d = dialogs[i];
                        const rect = d.getBoundingClientRect();
                        if (rect.height >= minH && rect.top < topPx - 2) {
                           const cs = getComputedStyle(d);
                           if (cs.position === 'static' || cs.position === 'relative') {
                              const parent = d.parentElement;
                              const pcs = parent ? getComputedStyle(parent) : null;
                              if (pcs && (pcs.display === 'flex' || pcs.display === 'inline-flex' || pcs.display === 'grid')) {
                                 d.style.setProperty('align-self', 'stretch', 'important');
                              }
                              const afterSelf = d.getBoundingClientRect();
                              if (afterSelf.top < topPx - 2) {
                                 const delta = Math.ceil(topPx - afterSelf.top);
                                 if (delta > 0 && delta <= topPx + 24 && !d.hasAttribute('data-fnx-gh-offset')) {
                                    d.setAttribute('data-fnx-gh-offset', '1');
                                    d.style.setProperty('margin-top', `${delta}px`, 'important');
                                 }
                              }
                           } else {
                              applyTopOffset(d, topPx);
                           }
                        }
                     }
                  }
               };

               let ghSettleTimer = null;
               const schedulePatch = () => {
                  if (!ghRafPending) {
                     ghRafPending = true;
                     requestAnimationFrame(patchDrawers);
                  }
                  if (ghSettleTimer) clearTimeout(ghSettleTimer);
                  ghSettleTimer = setTimeout(() => {
                     ghSettleTimer = null;
                     patchDrawers();
                  }, 80);
               };

               document.addEventListener('click', schedulePatch, { passive: true, capture: true });
               window.addEventListener('turbo:load', schedulePatch, { passive: true });
               window.addEventListener('resize', patchDrawers, { passive: true });

               let ghObserver = null;
               const attachObserver = () => {
                  const target = document.documentElement || document.body;
                  if (target && !ghObserver) {
                     ghObserver = new MutationObserver((mutations) => {
                        for (let i = 0; i < mutations.length; i++) {
                           const t = mutations[i].target;
                           if (
                              t &&
                              (t.id === '__fynexo_host__' ||
                                 (t.closest && t.closest('#__fynexo_host__')) ||
                                 (t.nodeType === 1 && t.hasAttribute('data-fnx-gh-offset')))
                           ) {
                              continue;
                           }
                           schedulePatch();
                           break;
                        }
                     });
                     ghObserver.observe(target, {
                        childList: true,
                        subtree: true,
                        attributes: true,
                        attributeFilter: ['open', 'hidden', 'aria-hidden'],
                     });
                  }
               };
               const onGhReady = () => {
                  if (!ghHarmonizerActive) return;
                  attachObserver();
                  patchDrawers();
               };
               if (document.readyState === 'loading') {
                  document.addEventListener('DOMContentLoaded', onGhReady, { once: true });
               } else {
                  attachObserver();
                  patchDrawers();
               }
               ghStopTeardown = () => {
                  if (ghSettleTimer) {
                     clearTimeout(ghSettleTimer);
                     ghSettleTimer = null;
                  }
                  if (ghObserver) {
                     try {
                        ghObserver.disconnect();
                     } catch (_) {}
                     ghObserver = null;
                  }
                  document.removeEventListener('click', schedulePatch, { capture: true });
                  window.removeEventListener('turbo:load', schedulePatch);
                  window.removeEventListener('resize', patchDrawers);
                  resetTopOffsets();
               };
            } catch (_) {}
         }
         syncGithubDrawerHarmonizer();

         // Built-in Mouse Gestures Extension (Right-Click Drag)
         let mouseGesturesActive = false;
         let gestureStopTeardown = null;
         function syncMouseGestures() {
            if (IS_HUD_SHELL) return;
            const wantActive =
               !isMobilePlatform() && config.ext_mouse_gestures !== false;
            if (!wantActive) {
               if (gestureStopTeardown) {
                  gestureStopTeardown();
                  gestureStopTeardown = null;
               }
               mouseGesturesActive = false;
               return;
            }
            if (mouseGesturesActive) return;
            mouseGesturesActive = true;

            const ARROWS = { L: '←', R: '→', U: '↑', D: '↓' };
            const scrollToY = (y) => {
               try {
                  if (document.body) document.body.scrollTo({ top: y, behavior: 'smooth' });
                  if (document.documentElement) document.documentElement.scrollTo({ top: y, behavior: 'smooth' });
                  window.scrollTo({ top: y, behavior: 'smooth' });
               } catch (_) {
                  if (document.body) document.body.scrollTop = y;
                  window.scrollTo(0, y);
               }
            };
            const switchRelTab = (delta) => {
               if (!tabState.tabs || tabState.tabs.length < 2) return;
               const i = tabState.tabs.findIndex((t) => t.id === tabState.active_id);
               const n = (i + delta + tabState.tabs.length) % tabState.tabs.length;
               flushScrollSync();
               if (typeof triggerProgress === 'function') triggerProgress();
               sendIpc({ type: 'SWITCH_TAB', id: tabState.tabs[n].id });
            };
            const GESTURE_ACTIONS = {
               go_back: { label: 'Back', labelZh: '后退', run: () => requestHistoryNav('back') },
               go_forward: { label: 'Forward', labelZh: '前进', run: () => requestHistoryNav('forward') },
               scroll_top: { label: 'Scroll to top', labelZh: '回到顶部', run: () => scrollToY(0) },
               scroll_bottom: { label: 'Scroll to bottom', labelZh: '滚到底部', run: () => scrollToY(Math.max(document.body ? document.body.scrollHeight : 0, document.documentElement ? document.documentElement.scrollHeight : 0)) },
               close_tab: { label: 'Close tab', labelZh: '关闭标签', run: () => { if (tabState.active_id) sendIpc({ type: 'CLOSE_TAB', id: tabState.active_id }); } },
               reopen_closed_tab: { label: 'Reopen closed tab', labelZh: '恢复关闭的标签', run: () => { if (typeof triggerProgress === 'function') triggerProgress(); sendIpc({ type: 'REOPEN_CLOSED_TAB' }); } },
               reload: { label: 'Reload page', labelZh: '刷新页面', run: () => { if (typeof triggerProgress === 'function') triggerProgress(); sendIpc({ type: 'RELOAD' }); } },
               next_tab: { label: 'Next tab', labelZh: '下一个标签', run: () => switchRelTab(1) },
               prev_tab: { label: 'Previous tab', labelZh: '上一个标签', run: () => switchRelTab(-1) },
               new_tab: { label: 'New tab', labelZh: '新建标签', run: () => sendIpc({ type: 'NEW_TAB', url: (config && config.homepage) || 'fynexo://newtab' }) },
               new_incognito_window: { label: 'New InPrivate window', labelZh: '新建无痕窗口', run: () => sendIpc({ type: 'NEW_WINDOW', incognito: true, url: 'fynexo://newtab' }) },
               boss_key: { label: 'Boss key', labelZh: '老板键', run: () => sendIpc({ type: 'BOSS_KEY_TOGGLE' }) },
               toggle_force_dark: { label: 'Toggle Force Dark', labelZh: '切换智能夜间', run: () => sendIpc({ type: 'HUD_ACTION', action: 'toggle_force_dark' }) },
               toggle_split_view: { label: 'Toggle Split View', labelZh: '切换分屏浏览', run: () => sendIpc({ type: 'HUD_ACTION', action: 'toggle_split_view' }) },
            };
            const DEFAULT_GESTURE_BINDINGS = { L: 'go_back', R: 'go_forward', U: 'scroll_top', D: 'scroll_bottom', DR: 'close_tab', DL: 'reopen_closed_tab', UD: 'reload', UR: 'next_tab', UL: 'prev_tab' };
            function resolveGestureAction(seq) {
               const custom = (config && config.gesture_bindings && typeof config.gesture_bindings === 'object') ? config.gesture_bindings : {};
               const actKey = Object.prototype.hasOwnProperty.call(custom, seq) ? String(custom[seq] || '').trim() : DEFAULT_GESTURE_BINDINGS[seq];
               return actKey && actKey !== 'none' ? (GESTURE_ACTIONS[actKey] || null) : null;
            }

            let tracking = false;
            let lastX = 0;
            let lastY = 0;
            let path = '';
            let suppressCtxUntil = 0;
            let hudEl = null;
            let arrowSpan = null;
            let labelSpan = null;

            function ensureHudEl() {
               if (!shadowRoot) return null;
               if (hudEl && hudEl.isConnected) return hudEl;
               hudEl = shadowRoot.getElementById('__fynexo_gesture_hud__');
               if (!hudEl) {
                  hudEl = document.createElement('div');
                  hudEl.id = '__fynexo_gesture_hud__';
                  hudEl.style.cssText =
                     'position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); pointer-events: none; z-index: 2147483647; display: none; flex-direction: column; align-items: center; gap: 4px; padding: 12px 18px; border-radius: 12px; background: var(--fnx-panel); border: 1px solid var(--fnx-border-hover); color: var(--fnx-fg); min-width: 124px; text-align: center;';
                  arrowSpan = document.createElement('div');
                  arrowSpan.style.cssText =
                     'font-size: 20px; font-weight: 700; letter-spacing: 0.14em; color: var(--fnx-accent); line-height: 1.2;';
                  labelSpan = document.createElement('div');
                  labelSpan.style.cssText =
                     'font-size: 12px; font-weight: 500; color: var(--fnx-secondary);';
                  hudEl.appendChild(arrowSpan);
                  hudEl.appendChild(labelSpan);
                  (shadowRoot.getElementById('__fynexo_shell__') || shadowRoot).appendChild(hudEl);
               }
               return hudEl;
            }

            function hideHud() {
               if (hudEl) hudEl.style.display = 'none';
            }

            function updateHud() {
               if (!path) {
                  hideHud();
                  return;
               }
               const el = ensureHudEl();
               if (!el) return;
               let arrows = '';
               for (let i = 0; i < path.length; i++) {
                  arrows += ARROWS[path[i]] || '';
               }
               const match = resolveGestureAction(path);
               const trailCol = /^#[0-9a-f]{6}$/i.test(String((config && config.gesture_trail_color) || '').trim())
                  ? String(config.gesture_trail_color).trim()
                  : '';
               const trailW = Math.max(1, Math.min(8, Number(config && config.gesture_trail_width) || 3));
               if (trailCol) {
                  arrowSpan.style.color = trailCol;
                  el.style.borderColor = trailCol;
               } else {
                  arrowSpan.style.color = 'var(--fnx-accent)';
                  el.style.borderColor = 'var(--fnx-border-hover)';
               }
               el.style.borderWidth = Math.max(1, Math.min(3, Math.round(trailW / 2))) + 'px';
               arrowSpan.textContent = arrows;
               const zh = typeof isZh === 'function' ? isZh() : false;
               labelSpan.textContent = match ? (zh ? (match.labelZh || match.label) : match.label) : (zh ? '取消' : 'Cancel');
               el.style.display = 'flex';
            }

            const THRESHOLD = 18;

            const onMouseDown = (e) => {
               if (e.button !== 2 || e.shiftKey || isMobilePlatform()) return;
               if (typeof isEventInsideHud === 'function' && isEventInsideHud(e)) return;
               tracking = true;
               lastX = e.clientX;
               lastY = e.clientY;
               path = '';
            };

            const onMouseMove = (e) => {
               if (!tracking) return;
               if ((e.buttons & 2) === 0) {
                  tracking = false;
                  path = '';
                  hideHud();
                  return;
               }
               const dx = e.clientX - lastX;
               const dy = e.clientY - lastY;
               const absX = Math.abs(dx);
               const absY = Math.abs(dy);
               if (absX < THRESHOLD && absY < THRESHOLD) return;

               const dir =
                  absX >= absY
                     ? dx > 0
                        ? 'R'
                        : 'L'
                     : dy > 0
                       ? 'D'
                       : 'U';
               lastX = e.clientX;
               lastY = e.clientY;
               if (path.length === 0 || (path.length < 2 && path[path.length - 1] !== dir)) {
                  path += dir;
                  updateHud();
               } else if (path.length > 0 && path[path.length - 1] === dir) {
                  updateHud();
               }
            };

            const onMouseUp = (e) => {
               if (!tracking || e.button !== 2) return;
               tracking = false;
               const drawn = path;
               path = '';
               hideHud();
               if (drawn) {
                  suppressCtxUntil = Date.now() + 450;
                  const match = resolveGestureAction(drawn);
                  if (match && typeof match.run === 'function') {
                     try {
                        match.run();
                     } catch (_) {}
                  }
               }
            };

            const onContextMenu = (e) => {
               if (suppressCtxUntil && Date.now() <= suppressCtxUntil) {
                  suppressCtxUntil = 0;
                  e.preventDefault();
                  e.stopPropagation();
               }
            };

            const onBlur = () => {
               tracking = false;
               path = '';
               hideHud();
            };

            window.addEventListener('mousedown', onMouseDown, { capture: true, passive: true });
            window.addEventListener('mousemove', onMouseMove, { capture: true, passive: true });
            window.addEventListener('mouseup', onMouseUp, { capture: true, passive: true });
            window.addEventListener('contextmenu', onContextMenu, { capture: true });
            window.addEventListener('blur', onBlur, { passive: true });

            gestureStopTeardown = () => {
               tracking = false;
               path = '';
               hideHud();
               if (hudEl && hudEl.isConnected) hudEl.remove();
               hudEl = null;
               window.removeEventListener('mousedown', onMouseDown, { capture: true });
               window.removeEventListener('mousemove', onMouseMove, { capture: true });
               window.removeEventListener('mouseup', onMouseUp, { capture: true });
               window.removeEventListener('contextmenu', onContextMenu, { capture: true });
               window.removeEventListener('blur', onBlur);
            };
         }
         syncMouseGestures();