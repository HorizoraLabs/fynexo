        __FNX_DEFAULTS__;

        const boot = __FNX_BOOT_JSON__ || {};
        let config = Object.assign({ language: 'zh' }, boot.config || {});
        let styles = boot.styles || {};
        let activeTheme = boot.active_theme || {};
        let bookmarks = Array.isArray(boot.bookmarks) ? boot.bookmarks : [];
        let readingList = Array.isArray(boot.reading_list) ? boot.reading_list : [];

        let activeView = (typeof window !== 'undefined' && window.location && String(window.location.hash || '').toLowerCase() === '#reading')
            ? 'reading'
            : 'bookmarks'; // 'bookmarks' | 'reading'
        let activeFolder = '__all__'; // '__all__' | '__unfiled__' | folderName
        let readingFilter = 'unread'; // 'all' | 'unread' | 'read'
        let searchQuery = '';
        let editingOrigUrl = null;

        function isZh() {
            return typeof FynexoI18n !== 'undefined'
                ? FynexoI18n.isZhLocale(config.language)
                : String(config.language || 'zh').toLowerCase().startsWith('zh');
        }

        function sendIpc(data) {
            const raw = JSON.stringify(data);
            if (window.ipc && typeof window.ipc.postMessage === 'function') {
                window.ipc.postMessage(raw);
            } else if (window.__TAURI_INTERNALS__ && window.__TAURI_INTERNALS__.ipc) {
                window.__TAURI_INTERNALS__.ipc.postMessage(raw);
            }
        }

        function createSvgEl(tag, attrs) {
            const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
            if (attrs) {
                Object.keys(attrs).forEach((k) => el.setAttribute(k, String(attrs[k])));
            }
            return el;
        }

        function isLightHex(hex) {
            const s = String(hex || '').trim();
            if (!/^#[0-9a-f]{6}$/i.test(s)) return false;
            const r = parseInt(s.slice(1, 3), 16);
            const g = parseInt(s.slice(3, 5), 16);
            const b = parseInt(s.slice(5, 7), 16);
            return (0.299 * r + 0.587 * g + 0.114 * b) > 150;
        }

        function applyTheme() {
            const useCustom = !!(styles && styles.colors && styles.colors.use_custom_colors);
            const t = useCustom ? (styles.colors || {}) : (activeTheme || {});
            const root = document.documentElement;
            const bg = t.bg || '#111218';
            const light = isLightHex(bg);
            if (light) root.setAttribute('data-theme-kind', 'light');
            else root.removeAttribute('data-theme-kind');
            const fg = t.fg || '#E6E9F2';
            const surface = t.surface || t.panel || bg;
            const accent = t.accent || '#6366F1';
            const border = t.border || 'rgba(255,255,255,0.09)';
            const borderHover = t.border_hover || 'rgba(255,255,255,0.16)';
            const muted = t.muted || 'rgba(230,233,242,0.58)';
            const secondary = t.secondary || 'rgba(230,233,242,0.78)';
            const hover = t.hover || 'rgba(255,255,255,0.06)';
            const danger = t.danger || (light ? '#b91c1c' : '#f87171');

            root.style.setProperty('--bm-bg', bg);
            root.style.setProperty('--bm-fg', fg);
            root.style.setProperty('--bm-surface', surface);
            root.style.setProperty('--bm-accent', accent);
            root.style.setProperty('--fnx-on-accent', isLightHex(accent) ? '#0b0e17' : '#ffffff');
            root.style.setProperty('--bm-accent-soft', `color-mix(in srgb, ${accent} 16%, transparent)`);
            root.style.setProperty('--bm-border', border);
            root.style.setProperty('--bm-border-hover', borderHover);
            root.style.setProperty('--bm-muted', muted);
            root.style.setProperty('--bm-secondary', secondary);
            root.style.setProperty('--bm-hover', hover);
            root.style.setProperty('--bm-danger', danger);
            if (typeof applyGlobalDesignTokens === 'function') applyGlobalDesignTokens(styles);
        }

        function formatHost(u) {
            try {
                return new URL(u).hostname.replace(/^www\./i, '') || u;
            } catch (_) {
                return String(u || '');
            }
        }

        function monogramColor(url) {
            const palette = ['#7A88F7', '#38BDF8', '#34D399', '#F472B6', '#FB923C', '#A78BFA'];
            const s = String(url || '');
            let h = 0;
            for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
            return palette[Math.abs(h) % palette.length];
        }

        let googleFaviconFails = 0;
        let googleFaviconBlocked = false;

        function createBookmarkEmblem(rawUrl, title) {
            const emblem = document.createElement('span');
            emblem.className = 'bm-emblem';
            const host = formatHost(rawUrl);
            const mono = document.createElement('span');
            mono.className = 'bm-emblem-mono';
            mono.textContent = (host || title || '?').charAt(0).toUpperCase();
            mono.style.color = monogramColor(host || rawUrl);
            emblem.appendChild(mono);

            let parsed = null;
            try {
                parsed = new URL(rawUrl);
            } catch (_) {
                parsed = null;
            }
            if (!config.incognito && parsed && (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname) {
                const googleSrc = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsed.hostname)}&sz=32`;
                const directSrc = `${parsed.origin}/favicon.ico`;

                const tryLoad = (src, timeoutMs, onFail) => {
                    if (!emblem.isConnected) return;
                    const img = document.createElement('img');
                    img.alt = '';
                    img.loading = 'lazy';
                    img.decoding = 'async';
                    img.referrerPolicy = 'no-referrer';
                    let settled = false;
                    const timer = setTimeout(() => {
                        if (settled) return;
                        settled = true;
                        img.onload = null;
                        img.onerror = null;
                        img.src = '';
                        img.remove();
                        if (typeof onFail === 'function') onFail();
                    }, timeoutMs);
                    img.onload = () => {
                        if (settled) return;
                        settled = true;
                        clearTimeout(timer);
                        if (img.naturalWidth > 1) {
                            emblem.classList.add('has-img');
                        } else {
                            img.remove();
                            if (typeof onFail === 'function') onFail();
                        }
                    };
                    img.onerror = () => {
                        if (settled) return;
                        settled = true;
                        clearTimeout(timer);
                        img.remove();
                        if (typeof onFail === 'function') onFail();
                    };
                    img.src = src;
                    emblem.appendChild(img);
                };

                setTimeout(() => {
                    if (!emblem.isConnected) return;
                    const startDirect = () => tryLoad(directSrc, 2500, null);
                    if (googleFaviconBlocked) {
                        startDirect();
                    } else {
                        tryLoad(googleSrc, 3000, () => {
                            googleFaviconFails += 1;
                            if (googleFaviconFails >= 2) googleFaviconBlocked = true;
                            startDirect();
                        });
                    }
                }, 0);
            }
            return emblem;
        }

        function appendHighlighted(el, text, q) {
            const str = String(text || '');
            const needle = String(q || '').trim();
            el.textContent = '';
            if (!needle) {
                el.textContent = str;
                return;
            }
            const idx = str.toLowerCase().indexOf(needle.toLowerCase());
            if (idx === -1) {
                el.textContent = str;
                return;
            }
            if (idx > 0) el.appendChild(document.createTextNode(str.slice(0, idx)));
            const strong = document.createElement('strong');
            strong.className = 'bm-hl';
            strong.textContent = str.slice(idx, idx + needle.length);
            el.appendChild(strong);
            if (idx + needle.length < str.length) {
                el.appendChild(document.createTextNode(str.slice(idx + needle.length)));
            }
        }

        function createActionSvg(kind) {
            if (kind === 'edit') {
                const svg = createSvgEl('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none' });
                svg.appendChild(createSvgEl('path', { d: 'M11.2 2.4l2.4 2.4-7.6 7.6H3.6V10l7.6-7.6Z', stroke: 'currentColor', 'stroke-width': 1.35, 'stroke-linejoin': 'round' }));
                return svg;
            }
            if (kind === 'copy') {
                const svg = createSvgEl('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none' });
                svg.appendChild(createSvgEl('rect', { x: 5.5, y: 5.5, width: 7.5, height: 7.5, rx: 1.5, stroke: 'currentColor', 'stroke-width': 1.35 }));
                svg.appendChild(createSvgEl('path', { d: 'M10.5 5.5V4.2A1.2 1.2 0 0 0 9.3 3H4.2A1.2 1.2 0 0 0 3 4.2v5.1a1.2 1.2 0 0 0 1.2 1.2h1.3', stroke: 'currentColor', 'stroke-width': 1.35 }));
                return svg;
            }
            if (kind === 'newtab') {
                const svg = createSvgEl('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none' });
                svg.appendChild(createSvgEl('path', { d: 'M6.5 3.5H3.8A1.3 1.3 0 0 0 2.5 4.8v7.4a1.3 1.3 0 0 0 1.3 1.3h7.4a1.3 1.3 0 0 0 1.3-1.3V9.5M9.5 2.5h4v4M13.5 2.5L7.5 8.5', stroke: 'currentColor', 'stroke-width': 1.35, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
                return svg;
            }
            if (kind === 'check') {
                const svg = createSvgEl('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none' });
                svg.appendChild(createSvgEl('path', { d: 'M3.2 8.4l3.1 3.1 6.5-6.8', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
                return svg;
            }
            const svg = createSvgEl('svg', { width: 12, height: 12, viewBox: '0 0 12 12', fill: 'none' });
            svg.appendChild(createSvgEl('path', { d: 'M2.5 2.5l7 7M9.5 2.5l-7 7', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round' }));
            return svg;
        }

        const pageTitleEl = document.getElementById('bmPageTitle');
        const totalPillEl = document.getElementById('bmTotalPill');
        const btnViewBookmarks = document.getElementById('btnViewBookmarks');
        const btnViewReading = document.getElementById('btnViewReading');
        const btnRlClearRead = document.getElementById('btnRlClearRead');
        const btnAddToggle = document.getElementById('btnBmAddToggle');
        const btnImport = document.getElementById('btnBmImport');
        const btnExport = document.getElementById('btnBmExport');
        const importFileEl = document.getElementById('inputBmImportFile');
        const searchInput = document.getElementById('inputBmSearch');
        const searchKbd = document.getElementById('bmSearchKbd');
        const btnClearSearch = document.getElementById('btnBmClearSearch');
        const folderBar = document.getElementById('bmFolderBar');
        const editorCard = document.getElementById('bmEditorCard');
        const editorTitleEl = document.getElementById('bmEditorTitle');
        const btnEditorCancel = document.getElementById('btnBmEditorCancel');
        const btnEditorSave = document.getElementById('btnBmEditorSave');
        const inputTitle = document.getElementById('inputBmTitle');
        const inputUrl = document.getElementById('inputBmUrl');
        const inputFolder = document.getElementById('inputBmFolder');
        const folderSuggestionsEl = document.getElementById('bmFolderSuggestions');
        const groupsContainer = document.getElementById('bmGroupsContainer');
        const emptyState = document.getElementById('bmEmptyState');
        const emptyTitleEl = document.getElementById('bmEmptyTitle');
        const emptyDescEl = document.getElementById('bmEmptyDesc');
        const btnResetFilters = document.getElementById('btnBmResetFilters');

        function openEditor(existingBm) {
            const zh = isZh();
            editingOrigUrl = existingBm ? existingBm.url : null;
            if (activeView === 'reading' && !existingBm) {
                editorTitleEl.textContent = zh ? '加入稍后阅读' : 'Add to Reading List';
                inputFolder.style.display = 'none';
            } else {
                editorTitleEl.textContent = existingBm
                    ? (zh ? '编辑书签' : 'Edit bookmark')
                    : (zh ? '添加新书签' : 'Add bookmark');
                inputFolder.style.display = '';
            }
            inputTitle.value = existingBm ? (existingBm.title || '') : '';
            inputUrl.value = existingBm ? (existingBm.url || '') : '';
            inputFolder.value = existingBm ? (existingBm.folder || '') : (activeFolder !== '__all__' && activeFolder !== '__unfiled__' ? activeFolder : '');
            editorCard.style.display = 'flex';
            (existingBm ? inputTitle : inputUrl).focus();
        }

        function closeEditor() {
            editingOrigUrl = null;
            editorCard.style.display = 'none';
            inputTitle.value = '';
            inputUrl.value = '';
            inputFolder.value = '';
        }

        function submitEditor() {
            const urlVal = inputUrl.value.trim();
            if (!urlVal) {
                inputUrl.focus();
                return;
            }
            const titleVal = inputTitle.value.trim();
            const folderVal = inputFolder.value.trim();
            const normalizedUrl = /^(https?:\/\/|fynexo:\/\/|file:\/\/)/i.test(urlVal) ? urlVal : 'https://' + urlVal;
            if (activeView === 'reading' && !editingOrigUrl) {
                sendIpc({
                    type: 'ADD_READING_LIST',
                    title: titleVal,
                    url: normalizedUrl,
                });
            } else if (editingOrigUrl) {
                sendIpc({
                    type: 'EDIT_BOOKMARK',
                    orig_url: editingOrigUrl,
                    title: titleVal,
                    url: normalizedUrl,
                    folder: folderVal,
                });
            } else {
                sendIpc({
                    type: 'ADD_BOOKMARK',
                    title: titleVal,
                    url: normalizedUrl,
                    folder: folderVal,
                });
            }
            closeEditor();
        }

        function syncI18n() {
            const zh = isZh();
            document.documentElement.lang = zh ? 'zh-CN' : 'en';
            const isRl = activeView === 'reading';
            document.title = isRl
                ? (zh ? '稍后阅读 — Fynexo' : 'Reading List — Fynexo')
                : (zh ? '书签管理 — Fynexo' : 'Bookmarks — Fynexo');
            pageTitleEl.textContent = isRl
                ? (zh ? '稍后阅读' : 'Reading List')
                : (zh ? '书签管理' : 'Bookmarks');
            const unreadCnt = readingList.filter((r) => r && !r.read).length;
            if (btnViewBookmarks) {
                btnViewBookmarks.textContent = zh ? '书签' : 'Bookmarks';
                btnViewBookmarks.classList.toggle('active', !isRl);
            }
            if (btnViewReading) {
                btnViewReading.textContent = unreadCnt > 0
                    ? (zh ? `稍后阅读 (${unreadCnt})` : `Reading List (${unreadCnt})`)
                    : (zh ? '稍后阅读' : 'Reading List');
                btnViewReading.classList.toggle('active', isRl);
            }
            if (btnRlClearRead) {
                const readCnt = readingList.filter((r) => r && r.read).length;
                btnRlClearRead.style.display = isRl && readCnt > 0 ? 'inline-flex' : 'none';
                btnRlClearRead.textContent = zh ? `清理已读 (${readCnt})` : `Clear read (${readCnt})`;
            }
            btnImport.style.display = isRl ? 'none' : 'inline-flex';
            btnExport.style.display = isRl ? 'none' : 'inline-flex';
            btnAddToggle.textContent = zh ? '+ 添加' : '+ Add';
            btnImport.textContent = zh ? '导入' : 'Import';
            btnExport.textContent = zh ? '导出' : 'Export';
            searchInput.placeholder = isRl
                ? (zh ? '搜索稍后阅读标题或网址...' : 'Search reading list titles or URLs...')
                : (zh ? '搜索书签标题、网址或文件夹...' : 'Search bookmarks, URLs, or folders...');
            btnEditorCancel.textContent = zh ? '取消' : 'Cancel';
            btnEditorSave.textContent = zh ? '保存' : 'Save';
            inputTitle.placeholder = zh ? '名称（如 GitHub）' : 'Title (e.g. GitHub)';
            inputUrl.placeholder = zh ? '网址（如 https://github.com）' : 'URL (e.g. https://github.com)';
            inputFolder.placeholder = zh ? '文件夹（可选，如 开发 / 工具）' : 'Folder (optional, e.g. Dev / Tools)';
            btnResetFilters.textContent = zh ? '重置筛选' : 'Reset filters';
        }

        function renderReadingListView() {
            const zh = isZh();
            const unreadCount = readingList.filter((r) => r && !r.read).length;
            const readCount = readingList.filter((r) => r && r.read).length;
            if (readingFilter === 'unread' && unreadCount === 0 && readCount > 0) {
                readingFilter = 'all';
            }

            folderBar.textContent = '';
            const rlTabs = [
                ['unread', zh ? '未读' : 'Unread', unreadCount],
                ['all', zh ? '全部' : 'All', readingList.length],
                ['read', zh ? '已读' : 'Read', readCount],
            ];
            rlTabs.forEach(([id, label, count]) => {
                const chip = document.createElement('button');
                chip.type = 'button';
                const isAct = readingFilter === id;
                chip.setAttribute('role', 'tab');
                chip.setAttribute('aria-selected', isAct ? 'true' : 'false');
                chip.className = 'bm-chip' + (isAct ? ' active' : '');
                chip.appendChild(document.createTextNode(label));
                const num = document.createElement('span');
                num.className = 'bm-chip-num';
                num.textContent = String(count);
                chip.appendChild(num);
                chip.onclick = () => {
                    readingFilter = id;
                    renderAll();
                };
                folderBar.appendChild(chip);
            });

            const q = searchQuery.trim().toLowerCase();
            const filtered = readingList.filter((r) => {
                if (!r || !r.url) return false;
                if (readingFilter === 'unread' && r.read) return false;
                if (readingFilter === 'read' && !r.read) return false;
                if (q) {
                    const t = String(r.title || '').toLowerCase();
                    const u = String(r.url || '').toLowerCase();
                    if (!t.includes(q) && !u.includes(q)) return false;
                }
                return true;
            });

            totalPillEl.textContent = zh ? `${filtered.length} 篇` : String(filtered.length);
            groupsContainer.textContent = '';

            if (filtered.length === 0) {
                const hasFilter = readingFilter !== 'all' || !!q;
                emptyState.style.display = 'flex';
                emptyTitleEl.textContent = readingList.length === 0
                    ? (zh ? '稍后阅读列表为空' : 'Your Reading List is empty')
                    : (zh ? '没有匹配的文章' : 'No matching reading items');
                emptyDescEl.textContent = readingList.length === 0
                    ? (zh ? '在任意网页右键标签页或主菜单点击「加入稍后阅读」，即可先存后看（支持云同步）。' : 'Save articles from the main menu or tab context menu to read later across devices.')
                    : (zh ? '试试切换「全部 / 未读 / 已读」筛选或清空关键词。' : 'Try switching filters or clearing your search.');
                btnResetFilters.style.display = hasFilter && readingList.length > 0 ? 'inline-flex' : 'none';
                return;
            }
            emptyState.style.display = 'none';

            const card = document.createElement('section');
            card.className = 'bm-card';
            const head = document.createElement('div');
            head.className = 'bm-group-head';
            const gt = document.createElement('span');
            gt.className = 'bm-group-title';
            gt.textContent = readingFilter === 'unread'
                ? (zh ? '待阅读文章' : 'Unread articles')
                : readingFilter === 'read'
                  ? (zh ? '已读归档' : 'Read archive')
                  : (zh ? '全部稍后阅读' : 'All saved articles');
            const gc = document.createElement('span');
            gc.className = 'bm-group-count';
            gc.textContent = String(filtered.length);
            head.appendChild(gt);
            head.appendChild(gc);
            card.appendChild(head);

            filtered.forEach((item) => {
                const row = document.createElement('div');
                row.className = 'bm-row' + (item.read ? ' is-read' : '');
                row.setAttribute('role', 'button');
                row.tabIndex = 0;

                const host = formatHost(item.url);
                row.appendChild(createBookmarkEmblem(item.url, item.title));

                const main = document.createElement('div');
                main.className = 'bm-row-main';
                const tEl = document.createElement('div');
                tEl.className = 'bm-row-title';
                appendHighlighted(tEl, item.title || host, searchQuery);
                const uEl = document.createElement('div');
                uEl.className = 'bm-row-url';
                uEl.title = item.url;
                appendHighlighted(uEl, item.url.replace(/^https?:\/\//i, ''), searchQuery);
                main.appendChild(tEl);
                main.appendChild(uEl);
                row.appendChild(main);

                const statusTag = document.createElement('span');
                statusTag.className = 'bm-read-badge' + (item.read ? '' : ' unread');
                statusTag.textContent = item.read ? (zh ? '已读' : 'Read') : (zh ? '未读' : 'Unread');
                row.appendChild(statusTag);

                const acts = document.createElement('div');
                acts.className = 'bm-row-acts';

                const toggleReadBtn = document.createElement('button');
                toggleReadBtn.type = 'button';
                toggleReadBtn.className = 'bm-act-btn';
                const trLabel = item.read
                    ? (zh ? '标为未读' : 'Mark as unread')
                    : (zh ? '标为已读' : 'Mark as read');
                toggleReadBtn.title = trLabel;
                toggleReadBtn.setAttribute('aria-label', trLabel);
                toggleReadBtn.appendChild(createActionSvg('check'));
                toggleReadBtn.onclick = (e) => {
                    e.stopPropagation();
                    item.read = !item.read;
                    sendIpc({ type: 'TOGGLE_READING_LIST_READ', id: item.id, url: item.url, read: item.read });
                    renderAll();
                };

                const ntBtn = document.createElement('button');
                ntBtn.type = 'button';
                ntBtn.className = 'bm-act-btn';
                const ntLabel = zh ? '新标签页打开' : 'Open in new tab';
                ntBtn.title = ntLabel;
                ntBtn.setAttribute('aria-label', ntLabel);
                ntBtn.appendChild(createActionSvg('newtab'));
                ntBtn.onclick = (e) => {
                    e.stopPropagation();
                    if (!item.read) {
                        item.read = true;
                        sendIpc({ type: 'TOGGLE_READING_LIST_READ', id: item.id, url: item.url, read: true });
                    }
                    sendIpc({ type: 'NEW_TAB', url: item.url, title: item.title || '', background: false });
                    renderAll();
                };

                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'bm-act-btn del';
                const delLabel = zh ? '移除' : 'Remove';
                delBtn.title = delLabel;
                delBtn.setAttribute('aria-label', delLabel);
                delBtn.appendChild(createActionSvg('del'));
                delBtn.onclick = (e) => {
                    e.stopPropagation();
                    readingList = readingList.filter((x) => x.id !== item.id && x.url !== item.url);
                    sendIpc({ type: 'REMOVE_READING_LIST', id: item.id, url: item.url });
                    renderAll();
                };

                acts.appendChild(toggleReadBtn);
                acts.appendChild(ntBtn);
                acts.appendChild(delBtn);
                row.appendChild(acts);

                const openRlItem = () => {
                    if (!item.read) {
                        sendIpc({ type: 'TOGGLE_READING_LIST_READ', id: item.id, url: item.url, read: true });
                    }
                    sendIpc({ type: 'NAVIGATE', url: item.url });
                };
                row.onclick = openRlItem;
                row.onkeydown = (e) => {
                    if (e.target === row && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        openRlItem();
                    }
                };
                card.appendChild(row);
            });
            groupsContainer.appendChild(card);
        }

        function renderAll() {
            syncI18n();
            const zh = isZh();
            btnClearSearch.style.display = searchQuery.length > 0 ? 'flex' : 'none';
            if (searchKbd) searchKbd.style.display = searchQuery.length > 0 ? 'none' : '';
            if (activeView === 'reading') {
                renderReadingListView();
                return;
            }

            // Collect folders
            const folderCounts = Object.create(null);
            let unfiledCount = 0;
            bookmarks.forEach((b) => {
                const f = String((b && b.folder) || '').trim();
                if (!f) unfiledCount++;
                else folderCounts[f] = (folderCounts[f] || 0) + 1;
            });
            const folderNames = Object.keys(folderCounts).sort((a, b) => a.localeCompare(b));

            folderSuggestionsEl.textContent = '';
            folderNames.forEach((fn) => {
                const opt = document.createElement('option');
                opt.value = fn;
                folderSuggestionsEl.appendChild(opt);
            });

            if (activeFolder !== '__all__' && activeFolder !== '__unfiled__' && !folderCounts[activeFolder]) {
                activeFolder = '__all__';
            }

            folderBar.textContent = '';
            const tabs = [
                ['__all__', zh ? '全部' : 'All', bookmarks.length],
            ];
            if (unfiledCount > 0 && folderNames.length > 0) {
                tabs.push(['__unfiled__', zh ? '未分类' : 'Unfiled', unfiledCount]);
            }
            folderNames.forEach((fn) => tabs.push([fn, fn, folderCounts[fn]]));
            tabs.forEach(([id, label, count]) => {
                const chip = document.createElement('button');
                chip.type = 'button';
                const isAct = activeFolder === id;
                chip.setAttribute('role', 'tab');
                chip.setAttribute('aria-selected', isAct ? 'true' : 'false');
                chip.className = 'bm-chip' + (isAct ? ' active' : '');
                chip.appendChild(document.createTextNode(label));
                const num = document.createElement('span');
                num.className = 'bm-chip-num';
                num.textContent = String(count);
                chip.appendChild(num);
                chip.onclick = () => {
                    activeFolder = id;
                    renderAll();
                };
                folderBar.appendChild(chip);
            });

            // Filter bookmarks
            const q = searchQuery.trim().toLowerCase();
            const filtered = bookmarks.filter((b) => {
                if (!b || !b.url) return false;
                const f = String(b.folder || '').trim();
                if (activeFolder === '__unfiled__' && f !== '') return false;
                if (activeFolder !== '__all__' && activeFolder !== '__unfiled__' && f !== activeFolder) return false;
                if (q) {
                    const t = String(b.title || '').toLowerCase();
                    const u = String(b.url || '').toLowerCase();
                    if (!t.includes(q) && !u.includes(q) && !f.toLowerCase().includes(q)) return false;
                }
                return true;
            });

            totalPillEl.textContent = zh ? `${filtered.length} 个` : String(filtered.length);
            groupsContainer.textContent = '';

            if (filtered.length === 0) {
                const hasFilter = activeFolder !== '__all__' || !!q;
                emptyState.style.display = 'flex';
                emptyTitleEl.textContent = hasFilter
                    ? (zh ? '未找到匹配的书签' : 'No matching bookmarks')
                    : (zh ? '暂无保存的书签' : 'No bookmarks yet');
                emptyDescEl.textContent = hasFilter
                    ? (zh ? '试试切换文件夹或清空搜索关键词。' : 'Try switching folders or clearing your search.')
                    : (zh ? '点击右上角「+ 添加」或「导入」快速整理常用网站。' : 'Click + Add or Import to organize your favorite sites.');
                btnResetFilters.style.display = hasFilter ? 'inline-flex' : 'none';
                return;
            }
            emptyState.style.display = 'none';

            // Group by folder when viewing All without search & multiple folders exist
            const groups = [];
            if (activeFolder === '__all__' && !q && folderNames.length > 0) {
                const unfiled = filtered.filter((b) => !String(b.folder || '').trim());
                if (unfiled.length > 0) {
                    groups.push({ label: zh ? '未分类' : 'Unfiled', items: unfiled });
                }
                folderNames.forEach((fn) => {
                    const items = filtered.filter((b) => String(b.folder || '').trim() === fn);
                    if (items.length > 0) groups.push({ label: fn, items: items });
                });
            } else {
                const heading = activeFolder === '__all__'
                    ? (zh ? '全部书签' : 'All bookmarks')
                    : activeFolder === '__unfiled__'
                      ? (zh ? '未分类' : 'Unfiled')
                      : activeFolder;
                groups.push({ label: heading, items: filtered });
            }

            const frag = document.createDocumentFragment();
            groups.forEach((grp) => {
                const card = document.createElement('section');
                card.className = 'bm-card';

                const head = document.createElement('div');
                head.className = 'bm-group-head';
                const gt = document.createElement('span');
                gt.className = 'bm-group-title';
                gt.textContent = grp.label;
                const gc = document.createElement('span');
                gc.className = 'bm-group-count';
                gc.textContent = String(grp.items.length);
                head.appendChild(gt);
                head.appendChild(gc);
                card.appendChild(head);

                grp.items.forEach((b) => {
                    const row = document.createElement('div');
                    row.className = 'bm-row';
                    row.setAttribute('role', 'button');
                    row.tabIndex = 0;

                    const host = formatHost(b.url);
                    const emblem = createBookmarkEmblem(b.url, b.title);
                    row.appendChild(emblem);

                    const main = document.createElement('div');
                    main.className = 'bm-row-main';
                    const tEl = document.createElement('div');
                    tEl.className = 'bm-row-title';
                    appendHighlighted(tEl, b.title || host, searchQuery);
                    const uEl = document.createElement('div');
                    uEl.className = 'bm-row-url';
                    uEl.title = b.url;
                    appendHighlighted(uEl, b.url.replace(/^https?:\/\//i, ''), searchQuery);
                    main.appendChild(tEl);
                    main.appendChild(uEl);
                    row.appendChild(main);

                    if (b.folder && q) {
                        const fTag = document.createElement('span');
                        fTag.className = 'bm-folder-tag';
                        fTag.textContent = b.folder;
                        row.appendChild(fTag);
                    }

                    const acts = document.createElement('div');
                    acts.className = 'bm-row-acts';

                    const editBtn = document.createElement('button');
                    editBtn.type = 'button';
                    editBtn.className = 'bm-act-btn';
                    const editLbl = zh ? '编辑书签' : 'Edit bookmark';
                    editBtn.title = editLbl;
                    editBtn.setAttribute('aria-label', editLbl);
                    editBtn.appendChild(createActionSvg('edit'));
                    editBtn.onclick = (e) => {
                        e.stopPropagation();
                        openEditor(b);
                    };

                    const copyBtn = document.createElement('button');
                    copyBtn.type = 'button';
                    copyBtn.className = 'bm-act-btn';
                    const copyLbl = zh ? '复制网址' : 'Copy URL';
                    copyBtn.title = copyLbl;
                    copyBtn.setAttribute('aria-label', copyLbl);
                    copyBtn.appendChild(createActionSvg('copy'));
                    copyBtn.onclick = (e) => {
                        e.stopPropagation();
                        try {
                            navigator.clipboard.writeText(b.url).then(() => {
                                copyBtn.textContent = '';
                                copyBtn.appendChild(createActionSvg('check'));
                                if (typeof window.__fynexo_toast__ === 'function') {
                                    window.__fynexo_toast__(zh ? '已复制书签网址' : 'Bookmark URL copied');
                                }
                                setTimeout(() => {
                                    copyBtn.textContent = '';
                                    copyBtn.appendChild(createActionSvg('copy'));
                                }, 1400);
                            }).catch(() => {});
                        } catch (_) {}
                    };

                    const ntBtn = document.createElement('button');
                    ntBtn.type = 'button';
                    ntBtn.className = 'bm-act-btn';
                    const ntLbl = zh ? '后台新标签页打开' : 'Open in new tab';
                    ntBtn.title = ntLbl;
                    ntBtn.setAttribute('aria-label', ntLbl);
                    ntBtn.appendChild(createActionSvg('newtab'));
                    ntBtn.onclick = (e) => {
                        e.stopPropagation();
                        sendIpc({ type: 'NEW_TAB', url: b.url, title: b.title || '', background: true });
                    };

                    const delBtn = document.createElement('button');
                    delBtn.type = 'button';
                    delBtn.className = 'bm-act-btn del';
                    const delLbl = zh ? '删除书签' : 'Delete bookmark';
                    delBtn.title = delLbl;
                    delBtn.setAttribute('aria-label', delLbl);
                    delBtn.appendChild(createActionSvg('del'));
                    delBtn.onclick = (e) => {
                        e.stopPropagation();
                        bookmarks = bookmarks.filter((x) => x.url !== b.url);
                        sendIpc({ type: 'REMOVE_BOOKMARK', url: b.url });
                        renderAll();
                    };

                    acts.appendChild(editBtn);
                    acts.appendChild(copyBtn);
                    acts.appendChild(ntBtn);
                    acts.appendChild(delBtn);
                    row.appendChild(acts);

                    row.onclick = () => sendIpc({ type: 'NAVIGATE', url: b.url });
                    row.onkeydown = (e) => {
                        if (e.target === row && (e.key === 'Enter' || e.key === ' ')) {
                            e.preventDefault();
                            sendIpc({ type: 'NAVIGATE', url: b.url });
                        }
                    };
                    card.appendChild(row);
                });

                frag.appendChild(card);
            });
            groupsContainer.appendChild(frag);
        }

        btnAddToggle.onclick = () => {
            if (editorCard.style.display === 'flex' && !editingOrigUrl) closeEditor();
            else openEditor(null);
        };
        btnEditorCancel.onclick = closeEditor;
        btnEditorSave.onclick = submitEditor;
        [inputTitle, inputUrl, inputFolder].forEach((el) => {
            el.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    submitEditor();
                } else if (e.key === 'Escape') {
                    closeEditor();
                }
            });
        });

        btnImport.onclick = () => importFileEl.click();
        importFileEl.onchange = () => {
            const file = importFileEl.files && importFileEl.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                const raw = String(reader.result || '');
                if (raw.trim()) {
                    sendIpc({ type: 'IMPORT_SHORTCUTS_JSON', json: raw, merge: true });
                }
                importFileEl.value = '';
            };
            reader.readAsText(file);
        };
        btnExport.onclick = () => sendIpc({ type: 'EXPORT_SHORTCUTS' });

        let bmSearchTimer = null;
        searchInput.addEventListener('input', () => {
            searchQuery = searchInput.value;
            clearTimeout(bmSearchTimer);
            bmSearchTimer = setTimeout(() => renderAll(), 100);
        });
        btnClearSearch.onclick = () => {
            searchInput.value = '';
            searchQuery = '';
            renderAll();
            searchInput.focus();
        };
        btnResetFilters.onclick = () => {
            activeFolder = '__all__';
            readingFilter = 'all';
            searchQuery = '';
            searchInput.value = '';
            renderAll();
        };
        if (btnViewBookmarks) {
            btnViewBookmarks.onclick = () => {
                activeView = 'bookmarks';
                closeEditor();
                renderAll();
            };
        }
        if (btnViewReading) {
            btnViewReading.onclick = () => {
                activeView = 'reading';
                closeEditor();
                renderAll();
            };
        }
        if (btnRlClearRead) {
            let rlClearTimer = null;
            btnRlClearRead.onclick = () => {
                const zh = isZh();
                if (!btnRlClearRead.classList.contains('confirming')) {
                    btnRlClearRead.classList.add('confirming');
                    btnRlClearRead.textContent = zh ? '再次点击确认' : 'Click to confirm';
                    if (rlClearTimer) clearTimeout(rlClearTimer);
                    rlClearTimer = setTimeout(() => {
                        btnRlClearRead.classList.remove('confirming');
                        btnRlClearRead.textContent = zh ? '清空已读' : 'Clear read';
                    }, 3500);
                    return;
                }
                btnRlClearRead.classList.remove('confirming');
                if (rlClearTimer) clearTimeout(rlClearTimer);
                btnRlClearRead.textContent = zh ? '清空已读' : 'Clear read';
                readingList = readingList.filter((x) => !x.read);
                sendIpc({ type: 'CLEAR_READ_READING_LIST' });
                renderAll();
            };
        }

        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key || '').toLowerCase() === 'f') {
                e.preventDefault();
                searchInput.focus();
                searchInput.select();
                return;
            }
            const active = document.activeElement;
            const inInput = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA');
            if (e.key === '/' && !inInput && !e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault();
                searchInput.focus();
                searchInput.select();
            } else if (e.key === 'Escape') {
                if (editorCard.style.display === 'flex') closeEditor();
                else if (searchQuery) {
                    searchQuery = '';
                    searchInput.value = '';
                    renderAll();
                }
            }
        });

        window.__fynexo_on_settings_runtime__ = function (payload) {
            if (!payload) return;
            if (payload.config) config = Object.assign(config, payload.config);
            if (payload.styles) styles = payload.styles;
            if (payload.active_theme) activeTheme = payload.active_theme;
            if (Array.isArray(payload.bookmarks)) bookmarks = payload.bookmarks;
            if (Array.isArray(payload.reading_list)) readingList = payload.reading_list;
            applyTheme();
            renderAll();
        };

        window.addEventListener('hashchange', () => {
            const wantReading = String((window.location && window.location.hash) || '').toLowerCase() === '#reading';
            const nextView = wantReading ? 'reading' : 'bookmarks';
            if (activeView !== nextView) {
                activeView = nextView;
                closeEditor();
                renderAll();
            }
        });

        applyTheme();
        renderAll();
