// === Global Early Modal Trigger Helpers ===
window.openPeradabanModal = window.openPeradabanModal || function() {
  const m = document.getElementById('modalPeradabanSpotlight');
  if (m) {
    m.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }
};
window.togglePeradabanModal = window.togglePeradabanModal || function(show) {
  const m = document.getElementById('modalPeradabanSpotlight');
  if (m) {
    m.style.display = show ? 'flex' : 'none';
    document.body.style.overflow = show ? 'hidden' : '';
  }
};

/**
 * AL-MUNTALAQ PWA - CORE LOGIC V2 (EDISI LENGKAP & SEMAKAN RASMI)
 * Titik Tolak Dakwah & Landasan Harakah Islamiyah
 * Al-Syeikh Muhammad Ahmad al-Rasyid (رحمه الله)
 */

document.addEventListener('DOMContentLoaded', () => {
  // Sync dynamic sticky header height for responsive mobile drawer offset
  const appHeaderEl = document.querySelector('.app-header');
  const syncHeaderHeight = () => {
    if (appHeaderEl) {
      document.documentElement.style.setProperty('--header-h', `${appHeaderEl.offsetHeight}px`);
    }
  };
  syncHeaderHeight();
  if (appHeaderEl && 'ResizeObserver' in window) {
    new ResizeObserver(syncHeaderHeight).observe(appHeaderEl);
  } else {
    window.addEventListener('resize', syncHeaderHeight);
  }

  // 1. Data Initialization
  const data = window.ALMUNTALAQ_DATA || null;
  if (!data || !data.chapters) {
    console.error('Data Al-Muntalaq tidak dijumpai!');
    return;
  }

  // Ekstrak 46 Koleksi Mutiara Hikmah Dakwah daripada ringkasan bab
  const allHikmahQuotes = (typeof window !== 'undefined' && window.ALMUNTALAQ_QUOTES && window.ALMUNTALAQ_QUOTES.length > 0)
    ? window.ALMUNTALAQ_QUOTES
    : [];

  
  // Dynamic update promo title & sub counters
  const promoTitleEl = document.querySelector('.hikmah-promo-title');
  const promoSubEl = document.querySelector('.hikmah-promo-sub');
  if (promoTitleEl && allHikmahQuotes.length > 0) {
    promoTitleEl.textContent = `${allHikmahQuotes.length} Mutiara Kata`;
  }
  if (promoSubEl) {
    promoSubEl.textContent = "(Hadis Nabi SAW + Tokoh & Pejuang)";
  }
if (allHikmahQuotes.length === 0) {
  data.chapters.forEach((ch, chIdx) => {
    const s = ch.summary || '';
    if (s.includes('💎 Mutiara')) {
      const parts = s.split('💎 Mutiara');
      if (parts.length > 1) {
        const sub = parts[1].split('⚔️ Tambahan')[0];
        const lines = sub.split('\n').map(l => l.trim()).filter(l => l.startsWith('•') || l.startsWith('-'));
        lines.forEach(l => {
          let text = l.replace(/^[•\-]\s*/, '').trim();
          let speaker = 'Nukilan Tokoh & Salaf';
          if (text.includes(':')) {
            const splitColon = text.split(':');
            speaker = splitColon[0].replace(/\*\*/g, '').replace(/\*/g, '').trim();
            text = splitColon.slice(1).join(':').trim();
          }
          allHikmahQuotes.push({
            id: allHikmahQuotes.length + 1,
            chapterIndex: chIdx,
            chapterNumber: ch.number,
            chapterTitle: ch.title,
            speaker: speaker,
            quote: text,
            fullText: l.replace(/^[•\-]\s*/, '').trim()
          });
        });
      }
    }
  });

  
  }

  // App State
  const state = {
    currentChapter: 0,
    currentSubtopic: 0,
    activeSearchQuery: '',
    activeMatchIndex: -1,
    searchResults: [],
    currentSearchResultIndex: -1,
    layer: localStorage.getItem('almuntalaq_layer') || 'layer1', // 'layer1' = Lengkap, 'layer2' = Ringkasan
    langMode: localStorage.getItem('almuntalaq_lang_mode') || 'bilingual', // 'bilingual' | 'melayu' | 'arab'
    showTasykil: localStorage.getItem('almuntalaq_tasykil') !== 'off',
    theme: localStorage.getItem('almuntalaq_theme') || 'dark',
    proseFont: localStorage.getItem('almuntalaq_prose_font') || 'serif',
    fontSize: parseFloat(localStorage.getItem('almuntalaq_fontsize') || '1.05'),
    bookmarks: JSON.parse(localStorage.getItem('almuntalaq_bookmarks') || '[]'),
    mobileNavOpen: false,
    arVoice: localStorage.getItem('almuntalaq_ar_voice') || '',
    ttsRate: parseFloat(localStorage.getItem('almuntalaq_tts_rate') || '0.95') || 0.95,
    ttsSessionId: 0,
    speakingScope: null // { type: 'featured' | 'subtopic' | 'card' | 'para', id }
  };
  let currentArabicUtterance = null;
  const hikmahPlaylist = { active: false, list: [], index: 0, timer: null };
  const arSubtopicPlaylist = { active: false, list: [], index: 0, timer: null };

  // DOM Elements
  const chapterNavList = document.getElementById('chapterNavList');

  const MUNTALAQ_TASHKIL_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
  function fmtMuntalaqAr(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    return state.showTasykil ? s : s.replace(MUNTALAQ_TASHKIL_RE, '').replace(/\u0671/g, '\u0627');
  }

  function applyMuntalaqLangUi() {
    const isFull = state.layer === 'layer1';
    const langGroup = document.getElementById('muntalaqLangGroup');
    if (langGroup) {
      langGroup.style.display = isFull ? '' : 'none';
      langGroup.querySelectorAll('.lang-mode-btn').forEach(btn => {
        const isAct = btn.getAttribute('data-lang') === state.langMode;
        btn.classList.toggle('active', isAct);
        btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
      });
    }
    const tBtn = document.getElementById('tasykilToggleBtn');
    if (tBtn) {
      tBtn.classList.toggle('active', state.showTasykil);
      tBtn.setAttribute('aria-pressed', state.showTasykil ? 'true' : 'false');
      tBtn.textContent = state.showTasykil ? 'Tasykil: HIDUP' : 'Tasykil: PADAM';
      const arVisibleInExtras = ['layer3', 'layer5', 'layer6', 'layer7'].includes(state.layer);
      tBtn.style.display = ((isFull && state.langMode !== 'melayu') || arVisibleInExtras) ? '' : 'none';
    }
  }

  window.setMuntalaqLangMode = function(mode) {
    if (!['bilingual', 'melayu', 'arab'].includes(mode)) return;
    stopArabicSpeech();
    state.langMode = mode;
    localStorage.setItem('almuntalaq_lang_mode', mode);
    applyMuntalaqLangUi();
    renderContent();
  };

  window.toggleMuntalaqTasykil = function() {
    state.showTasykil = !state.showTasykil;
    localStorage.setItem('almuntalaq_tasykil', state.showTasykil ? 'on' : 'off');
    applyMuntalaqLangUi();
    renderContent();
  };

  applyMuntalaqLangUi();
  const heroCard = document.getElementById('heroCard');
  const readerContainer = document.getElementById('readerContainer');
  const contentBody = document.getElementById('contentBody');
  
  const layerBtnLengkap = document.getElementById('btnLayerLengkap');
  const layerBtnRingkasan = document.getElementById('btnLayerRingkasan');
  const layerBtnModul = document.getElementById('btnLayerModul');
  const layerBtnHikmah = document.getElementById('btnLayerHikmah');
  const layerBtnGlosari = document.getElementById('btnLayerGlosari');
  const layerBtnKuiz = document.getElementById('btnLayerKuiz');
  const layerBtnArkib = document.getElementById('btnLayerArkib');
  const EXTRAS = window.ALMUNTALAQ_EXTRAS || { modules: [], infographics: [], glossary: [], scholars: [], bibliography: [] };
  const extrasState = {
    phase: 'all',
    glossaryCat: 'all',
    glossaryQuery: '',
    arkibView: 'footnotes',
    arkibEra: 'all',
    arkibQuery: ''
  };
  const QUIZ_STORAGE_KEY = 'almuntalaq_quiz_state_v1';
  const quizState = {
    activeGroupId: 'g1',
    answers: {},
    responses: {},
    schemaOpen: {},
    endBoxOpen: {}
  };
  try {
    const savedQuiz = JSON.parse(localStorage.getItem(QUIZ_STORAGE_KEY) || 'null');
    if (savedQuiz && typeof savedQuiz === 'object') {
      quizState.activeGroupId = savedQuiz.activeGroupId || 'g1';
      quizState.answers = savedQuiz.answers || {};
      quizState.responses = savedQuiz.responses || {};
      quizState.schemaOpen = savedQuiz.schemaOpen || {};
      quizState.endBoxOpen = savedQuiz.endBoxOpen || {};
    }
  } catch (e) {}
  const sidebarHikmahBtn = document.getElementById('sidebarHikmahBtn');
  const sidebarPeradabanBtn = document.getElementById('sidebarPeradabanBtn');
  const btnHeaderPeradaban = document.getElementById('btnHeaderPeradaban');
  const modalPeradabanSpotlight = document.getElementById('modalPeradabanSpotlight');
  const btnClosePeradabanModal = document.getElementById('btnClosePeradabanModal');
  const btnPeradabanModalCloseFooter = document.getElementById('btnPeradabanModalCloseFooter');
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const fontDecBtn = document.getElementById('fontDecBtn');
  const fontIncBtn = document.getElementById('fontIncBtn');
  const fontResetBtn = document.getElementById('fontResetBtn');
  const bookmarkBtn = document.getElementById('bookmarkBtn');
  const copyBtn = document.getElementById('copyBtn');
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const appSidebar = document.getElementById('appSidebar');

  const prevChapterBtn = document.getElementById('prevChapterBtn');
  const nextChapterBtn = document.getElementById('nextChapterBtn');

  const searchInput = document.getElementById('searchInput');
  const searchOverlay = document.getElementById('searchOverlay');
  const searchResultsList = document.getElementById('searchResultsList');
  const closeSearchBtn = document.getElementById('closeSearchBtn');
  const searchCountBadge = document.getElementById('searchCountBadge');

  const toast = document.getElementById('toastNotice');
  const toastMsg = document.getElementById('toastMsg');

  // 2. Initialize Theme, Prose Font & Font Size
  if (!['dark', 'light', 'sepia'].includes(state.theme)) state.theme = 'dark';
  function applyThemeAttrs(theme) {
    if (theme === 'sepia') {
      document.documentElement.setAttribute('data-theme', 'light');
      document.documentElement.setAttribute('data-surface', 'sepia');
    } else {
      document.documentElement.setAttribute('data-theme', theme);
      document.documentElement.removeAttribute('data-surface');
    }
  }
  applyThemeAttrs(state.theme);
  document.documentElement.setAttribute('data-prose-font', state.proseFont);
  updateThemeIcon();
  applyFontSize();
  const fontFamilyToggleBtn = document.getElementById('fontFamilyToggleBtn');
  function updateFontFamilyBtn() {
    if (!fontFamilyToggleBtn) return;
    const isSerif = state.proseFont === 'serif';
    fontFamilyToggleBtn.classList.toggle('active', isSerif);
    fontFamilyToggleBtn.setAttribute('aria-pressed', String(isSerif));
    fontFamilyToggleBtn.textContent = isSerif ? 'Aa Serif' : 'Aa Sans';
  }
  updateFontFamilyBtn();
  if (fontFamilyToggleBtn) {
    fontFamilyToggleBtn.addEventListener('click', () => {
      state.proseFont = state.proseFont === 'serif' ? 'sans' : 'serif';
      document.documentElement.setAttribute('data-prose-font', state.proseFont);
      localStorage.setItem('almuntalaq_prose_font', state.proseFont);
      updateFontFamilyBtn();
      showToast(`Tulisan bacaan: ${state.proseFont === 'serif' ? 'Serif Buku' : 'Sans Moden'}`);
    });
  }

  // Reading Progress Hairline & Ctrl+K Search Shortcut
  const readingProgressFill = document.getElementById('readingProgressFill');
  if (readingProgressFill) {
    window.addEventListener('scroll', () => {
      const y = Math.max(0, window.scrollY);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      readingProgressFill.style.width = `${Math.min(100, Math.round((y / maxScroll) * 100))}%`;
    }, { passive: true });
  }
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (window.innerWidth <= 960 && typeof appSidebar !== 'undefined' && appSidebar) {
        appSidebar.classList.add('open');
      }
      if (searchInput) {
        searchInput.focus();
        searchInput.select();
      }
    }
  });

  // 3. Register Service Worker for PWA
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => {
        console.log('Service Worker Registered:', reg.scope);
        reg.update();
      })
      .catch(err => console.log('Service Worker Failed:', err));
  }

  // 4. Render Sidebar List with Subtopics Support (Persis al-Masar)
  function renderSidebar() {
    chapterNavList.innerHTML = '';

    data.chapters.forEach((ch, chIdx) => {
      const isCurrent = (chIdx === state.currentChapter);
      const li = document.createElement('li');
      li.className = `chapter-nav-item ${isCurrent ? 'active-chapter' : ''}`;
      li.id = `nav-ch-${chIdx}`;

      const btn = document.createElement('button');
      btn.className = 'chapter-header-btn';
      btn.innerHTML = `
        <span class="chapter-num-badge">${ch.number.replace('BAB ', 'B').replace('MUKADIMAH', 'M')}</span>
        <div class="ch-nav-label-box" style="flex: 1; text-align: left; overflow: hidden;">
          <div class="chapter-title-text" style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${ch.title}">${ch.title}</div>
          <small style="color: var(--gold-light); font-family: 'Amiri', serif; font-size: 0.85rem;">${ch.title_ar || ''}</small>
        </div>
        <span class="chevron-icon">›</span>
      `;

      btn.addEventListener('click', () => {
        state.activeSearchQuery = null;
        removeFloatingSearchToolbar();

        const isOpen = li.classList.contains('open');
        document.querySelectorAll('.chapter-nav-item').forEach(item => item.classList.remove('open'));
        if (!isOpen) {
          li.classList.add('open');
        }

        // Apabila Tajuk Bab di'klik', terus buka & navigasi ke Mukadimah Bab (Subtopik 0)
        // Ini memastikan paparan kanan terus keluar kandungannya dan tidak kosong
        navigateTo(chIdx, 0);
        if (window.innerWidth <= 1024) {
          toggleMobileNav(false);
        }
      });

      li.appendChild(btn);

      // Render Subtopics list under chapter
      if (ch.subtopics && ch.subtopics.length > 0) {
        const subUl = document.createElement('ul');
        subUl.className = 'subtopic-list';

        ch.subtopics.forEach((sub, sIdx) => {
          const subLi = document.createElement('li');
          const subBtn = document.createElement('button');
          subBtn.className = `subtopic-nav-btn ${chIdx === state.currentChapter && sIdx === state.currentSubtopic ? 'active-sub' : ''}`;
          subBtn.innerHTML = `
            <span class="subtopic-num">${sIdx + 1}.</span>
            <span class="subtopic-title-text">${sub.title}</span>
          `;
          subBtn.title = sub.title;

          subBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            state.activeSearchQuery = null;
            removeFloatingSearchToolbar();
            navigateTo(chIdx, sIdx);
            if (window.innerWidth <= 1024) {
              toggleMobileNav(false);
            }
          });

          subLi.appendChild(subBtn);
          subUl.appendChild(subLi);
        });

        li.appendChild(subUl);
      }

      chapterNavList.appendChild(li);
    });

    // Auto-open current chapter in sidebar accordion
    const currentNavItem = document.getElementById(`nav-ch-${state.currentChapter}`);
    if (currentNavItem) {
      currentNavItem.classList.add('open');
    }
  }

  function smartScrollToY(targetY) {
    const clamped = Math.max(0, Math.round(targetY));
    const dist = Math.abs(clamped - window.scrollY);
    window.scrollTo({ top: clamped, behavior: dist > 2200 ? 'instant' : 'smooth' });
  }

  function scrollToReaderContainer() {
    requestAnimationFrame(() => {
      const header = document.querySelector('.app-header');
      const headerH = header ? header.getBoundingClientRect().height : 68;
      const anchor = readerContainer || document.getElementById('subtopicMainTitle');
      if (anchor) {
        const anchorTop = anchor.getBoundingClientRect().top + window.scrollY;
        smartScrollToY(anchorTop - headerH - 12);
      } else {
        smartScrollToY(0);
      }
    });
  }

  function goHomeToFrontpage() {
    stopArabicSpeech();
    if (state.mobileNavOpen) {
      toggleMobileNav(false);
    }
    navigateTo(0, 0, 'layer1', { scrollToTop: true, showHero: true });
  }

  // 5. Navigate to Chapter and Subtopic (Persis al-Masar)
  window.navigateTo = function(chIdx, sIdx = 0, targetLayer = null, navOpts = {}) { return navigateTo(chIdx, sIdx, targetLayer, navOpts); };
  function navigateTo(chIdx, sIdx = 0, targetLayer = null, navOpts = {}) {
    if (chIdx < 0 || chIdx >= data.chapters.length) return;
    stopArabicSpeech();
    state.currentChapter = chIdx;

    if (typeof sIdx === 'string') {
      targetLayer = sIdx;
      sIdx = 0;
    }
    const ch = data.chapters[chIdx];
    if (typeof sIdx !== 'number' || sIdx < 0 || (ch.subtopics && sIdx >= ch.subtopics.length)) {
      sIdx = 0;
    }
    state.currentSubtopic = sIdx;

    if (targetLayer && (targetLayer === 'layer1' || targetLayer === 'layer2')) {
      state.layer = targetLayer;
      localStorage.setItem('almuntalaq_layer', targetLayer);
      syncLayerButtons(targetLayer);
    }

    if (['layer3', 'layer4', 'layer5', 'layer6', 'layer7'].includes(state.layer)) {
      state.layer = 'layer1';
      localStorage.setItem('almuntalaq_layer', 'layer1');
      syncLayerButtons('layer1');
    }

    // Update active classes in sidebar
    document.querySelectorAll('.chapter-nav-item').forEach((item, idx) => {
      const isCur = (idx === chIdx);
      item.classList.toggle('active-chapter', isCur);
      if (isCur) item.classList.add('open');
    });

    document.querySelectorAll('.subtopic-nav-btn').forEach(btn => {
      btn.classList.remove('active-sub');
    });

    const activeChElem = document.getElementById(`nav-ch-${chIdx}`);
    if (activeChElem) {
      const subBtns = activeChElem.querySelectorAll('.subtopic-nav-btn');
      if (subBtns && subBtns[sIdx]) {
        subBtns[sIdx].classList.add('active-sub');
      }
    }

    renderContent();
    if (navOpts && navOpts.showHero && heroCard) {
      heroCard.style.display = 'block';
    }
    if (navOpts && navOpts.scrollToTop) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    } else if (!navOpts || !navOpts.skipScroll) {
      scrollToReaderContainer();
    }
  }

  // 6. Render Reader Content: Papar bahagian subtopik yang dipilih SAHAJA (Persis al-Masar)
  function renderContent() {
    const ch = data.chapters[state.currentChapter];
    if (!ch) return;

    const sub = (ch.subtopics && ch.subtopics[state.currentSubtopic]) || (ch.subtopics ? ch.subtopics[0] : null) || {
      title: ch.title,
      paragraphs: ch.paragraphs || [],
      footnotes: ch.footnotes || []
    };

    const rEnd = document.getElementById('readerEndQuiz');
    if (state.layer === 'layer3') {
      heroCard.style.display = 'none';
      readerContainer.style.display = 'block';

      document.getElementById('chBadgePill').textContent = '💎 KOLEKSI EMAS DAKWAH';
      document.getElementById('chArabicTitle').textContent = 'درر الحكمة والدعوة';
      document.getElementById('chapterMainTitle').textContent = 'Mutiara Hikmah & Kata-Kata Tokoh';
      const subTitleEl = document.getElementById('subtopicMainTitle');
      if (subTitleEl) subTitleEl.textContent = 'Mutiara Hadis & Kalam Rijal';

      const modeBadge = document.getElementById('activeModeBadge');
      modeBadge.textContent = `${allHikmahQuotes.length} Mutiara Kata (Hadis Nabi SAW + Tokoh & Pejuang)`;

      updateBookmarkBtnStatus();
      applyMuntalaqLangUi();
      const contentBody = document.getElementById('contentBody');
      contentBody.innerHTML = '';
      if (rEnd) rEnd.innerHTML = '';
      renderHikmahView(contentBody);
      updateBottomNav();
      return;
    }

    if (state.layer === 'layer4') {
      heroCard.style.display = 'none';
      readerContainer.style.display = 'block';

      document.getElementById('chBadgePill').textContent = '📝 KUIZ PENGUKUHAN';
      const arEl = document.getElementById('chArabicTitle');
      if (arEl) {
        arEl.textContent = 'اِخْتِبَارُ الْمُنْطَلَقِ';
        arEl.style.display = 'inline-block';
      }
      const chTitleEl = document.getElementById('chapterMainTitle');
      if (chTitleEl) chTitleEl.textContent = 'Kuiz Interaktif 5 Jenis — Al-Munṭalaq';
      const subTitleEl = document.getElementById('subtopicMainTitle');
      if (subTitleEl) subTitleEl.textContent = '98 Soalan Pengukuhan (Skema Jawapan Terkunci)';

      const modeBadge = document.getElementById('activeModeBadge');
      const totalAllQ = (window.ALMUNTALAQ_QUIZ || []).length;
      modeBadge.textContent = `${totalAllQ} Soalan Seimbang (5 Jenis • Skema Jawapan Terkunci)`;

      updateBookmarkBtnStatus();
      applyMuntalaqLangUi();
      const contentBody = document.getElementById('contentBody');
      contentBody.innerHTML = '';
      if (rEnd) rEnd.innerHTML = '';
      renderQuizDashboard(contentBody);
      updateBottomNav();
      return;
    }

    if (state.layer === 'layer5') {
      heroCard.style.display = 'none';
      readerContainer.style.display = 'block';
      document.getElementById('chBadgePill').textContent = '🗺️ MODUL & PETA KONSEP';
      const arEl = document.getElementById('chArabicTitle');
      if (arEl) {
        arEl.textContent = fmtMuntalaqAr('خَرِيطَةُ الْكِتَابِ وَالْوَحَدَاتُ');
        arEl.style.display = 'inline-block';
      }
      const chTitleEl = document.getElementById('chapterMainTitle');
      if (chTitleEl) chTitleEl.textContent = 'Peta Konsep, Infografik & 18 Modul Al-Munṭalaq';
      const subTitleEl = document.getElementById('subtopicMainTitle');
      if (subTitleEl) subTitleEl.textContent = 'Struktur 4 Fasa & Akses Pantas 18 Bahagian Kitab';
      document.getElementById('activeModeBadge').textContent = `${(EXTRAS.modules || []).length} Modul Bahagian • ${(EXTRAS.infographics || []).length} Poster Infografik`;
      updateBookmarkBtnStatus();
      applyMuntalaqLangUi();
      const contentBody = document.getElementById('contentBody');
      contentBody.innerHTML = '';
      if (rEnd) rEnd.innerHTML = '';
      renderModulPetaView(contentBody);
      updateBottomNav();
      return;
    }

    if (state.layer === 'layer6') {
      heroCard.style.display = 'none';
      readerContainer.style.display = 'block';
      document.getElementById('chBadgePill').textContent = '📚 GLOSARI ISTILAH';
      const arEl = document.getElementById('chArabicTitle');
      if (arEl) {
        arEl.textContent = fmtMuntalaqAr('مُعْجَمُ الْمُصْطَلَحَاتِ الدَّعَوِيَّةِ');
        arEl.style.display = 'inline-block';
      }
      const chTitleEl = document.getElementById('chapterMainTitle');
      if (chTitleEl) chTitleEl.textContent = 'Glosari Istilah Fiqh al-Da‘wah — Al-Munṭalaq';
      const subTitleEl = document.getElementById('subtopicMainTitle');
      if (subTitleEl) subTitleEl.textContent = 'Istilah Haraki, Tarbawi & Syar‘i Berserta Transliterasi Akademik';
      document.getElementById('activeModeBadge').textContent = `${(EXTRAS.glossary || []).length} Istilah Kunci (Teks Arab, Rumi & Rujukan Bab)`;
      updateBookmarkBtnStatus();
      applyMuntalaqLangUi();
      const contentBody = document.getElementById('contentBody');
      contentBody.innerHTML = '';
      if (rEnd) rEnd.innerHTML = '';
      renderGlosariView(contentBody);
      updateBottomNav();
      return;
    }

    if (state.layer === 'layer7') {
      heroCard.style.display = 'none';
      readerContainer.style.display = 'block';
      document.getElementById('chBadgePill').textContent = '🗂️ NOTA & ARKIB RUJUKAN';
      const arEl = document.getElementById('chArabicTitle');
      if (arEl) {
        arEl.textContent = fmtMuntalaqAr('التَّخْرِيجُ وَالْأَعْلَامُ وَالْمَصَادِرُ');
        arEl.style.display = 'inline-block';
      }
      const chTitleEl = document.getElementById('chapterMainTitle');
      if (chTitleEl) chTitleEl.textContent = 'Nota Kaki Takhrij, Tokoh Ulama & Bibliografi';
      const subTitleEl = document.getElementById('subtopicMainTitle');
      if (subTitleEl) subTitleEl.textContent = 'Himpunan 245 Nota Kaki Ilmiah, Tokoh Rujukan & Sumber Kitab';
      document.getElementById('activeModeBadge').textContent = `245 Nota Kaki • ${(EXTRAS.scholars || []).length} Tokoh Ulama • ${(EXTRAS.bibliography || []).length} Kategori Bibliografi`;
      updateBookmarkBtnStatus();
      applyMuntalaqLangUi();
      const contentBody = document.getElementById('contentBody');
      contentBody.innerHTML = '';
      if (rEnd) rEnd.innerHTML = '';
      renderArkibView(contentBody);
      updateBottomNav();
      return;
    }

    // Hero visible only on Mukadimah Chapter & Subtopik 0
    heroCard.style.display = (state.currentChapter === 0 && state.currentSubtopic === 0) ? 'block' : 'none';
    readerContainer.style.display = 'block';

    // Banner metadata
    document.getElementById('chBadgePill').textContent = ch.number;
    document.getElementById('chArabicTitle').textContent = ch.title_ar || '';
    document.getElementById('chapterMainTitle').textContent = ch.title;

    const subTitleEl = document.getElementById('subtopicMainTitle');
    if (subTitleEl) {
      subTitleEl.textContent = sub.title;
      subTitleEl.style.display = 'block';
    }

    // Active layer indicator text
    const modeBadge = document.getElementById('activeModeBadge');
    const subFnCount = (sub.footnotes && sub.footnotes.length > 0) ? sub.footnotes.length : 0;
    const hasArCount = Array.isArray(sub.arabic_paragraphs) && sub.arabic_paragraphs.length > 0;
    modeBadge.textContent = state.layer === 'layer1' 
      ? `Versi Lengkap (${sub.paragraphs ? sub.paragraphs.length : 0} Perenggan${hasArCount ? ` · ${sub.arabic_paragraphs.length} Blok Arab` : ''}${subFnCount > 0 ? ` & ${subFnCount} Nota Kaki` : ''})` 
      : 'Ringkasan Eksklusif (Layer 2 - Fiqh Haraki & Intipati)';

    // Update bookmark status & language UI
    updateBookmarkBtnStatus();
    applyMuntalaqLangUi();

    // Render Body according to layer
    const contentBody = document.getElementById('contentBody');
    contentBody.innerHTML = '';

    if (state.layer === 'layer1') {
      const hasArabic = Array.isArray(sub.arabic_paragraphs) && sub.arabic_paragraphs.length > 0;
      const hasMissingNote = Boolean(sub.arabic_missing_note);
      const showArCol = (state.langMode === 'bilingual' && (hasArabic || hasMissingNote)) || state.langMode === 'arab';
      const showMsCol = state.langMode === 'melayu' || state.langMode === 'bilingual';

      if (state.langMode === 'bilingual' && !hasArabic && !hasMissingNote) {
        const phaseNote = document.createElement('div');
        phaseNote.className = 'bi-ar-phase-banner';
        phaseNote.innerHTML = '<span>🕌</span><span>Teks Arab selari bagi bab ini dijadualkan dalam <strong>Fasa Naik Taraf seterusnya</strong>. Paparan Bahasa Melayu penuh dipaparkan di bawah.</span>';
        contentBody.appendChild(phaseNote);
      }

      const biGrid = document.createElement('div');
      biGrid.className = 'muntalaq-bi-grid' + (state.langMode === 'bilingual' && (hasArabic || hasMissingNote) ? ' two-cols' : '');

      // ==================== KOLUM BAHASA MELAYU ====================
      if (showMsCol && sub.paragraphs && sub.paragraphs.length > 0) {
        const msCol = document.createElement('div');
        msCol.className = 'muntalaq-col-ms';
        sub.paragraphs.forEach(para => {
          const pType = para.type || 'text';
          const pText = para.text || '';

          if (pType === 'heading2') {
            const h3 = document.createElement('h3');
            h3.className = 'reader-subheading';
            h3.innerHTML = `
              <div class="sub-heading-content">
                <span class="sub-ornament">❖</span>
                <span class="sub-heading-text">${pText}</span>
              </div>
            `;
            msCol.appendChild(h3);
          } else if (pType === 'quran') {
            const qBox = document.createElement('div');
            qBox.className = 'reader-quran-box';
            qBox.innerHTML = `<div class="quran-ayah">${pText}</div>`;
            msCol.appendChild(qBox);
          } else if (pType === 'arabic') {
            const arBox = document.createElement('div');
            arBox.className = 'arabic-text';
            arBox.innerHTML = pText;
            msCol.appendChild(arBox);
          } else if (pType === 'quote') {
            const qBox = document.createElement('blockquote');
            qBox.className = 'quote-highlight-box';
            qBox.innerHTML = formatQuoteText(pText);
            msCol.appendChild(qBox);
          } else {
            const p = document.createElement('p');
            p.className = 'reader-paragraph';
            p.innerHTML = pText;
            msCol.appendChild(p);
          }
        });
        biGrid.appendChild(msCol);
      }

      // ==================== KOLUM BAHASA ARAB + TTS PER PERENGGAN ====================
      if (showArCol) {
        const arCol = document.createElement('div');
        arCol.className = 'muntalaq-col-ar';
        arCol.setAttribute('dir', 'rtl');
        arCol.setAttribute('lang', 'ar');

        if (hasArabic) {
          const hdr = document.createElement('div');
          hdr.className = 'muntalaq-ar-panel-hdr';
          const arTitleLabel = sub.title_ar ? fmtMuntalaqAr(sub.title_ar) : 'النَّصُّ العَرَبِيُّ الأَصْلِيُّ';
          const rateOpts = [0.85, 0.95, 1.1].map(r =>
            `<option value="${r}" ${state.ttsRate === r ? 'selected' : ''}>${r === 0.85 ? 'Perlahan' : r === 0.95 ? 'Biasa' : 'Pantas'} (${r}x)</option>`
          ).join('');
          hdr.innerHTML = `
            <div class="muntalaq-ar-hdr-titles">
              <span class="muntalaq-ar-hdr-badge">النَّصُّ العَرَبِيُّ الأَصْلِيُّ</span>
              <div class="muntalaq-ar-hdr-sub">${arTitleLabel}</div>
            </div>
            <div class="muntalaq-ar-voice-controls" dir="ltr">
              <button type="button" class="hikmah-card-btn btn-listen-ar-subtopic" id="btnPlayAllArSubtopic" title="Dengar semua perenggan Arab bahagian ini secara berterusan">▶ Dengar Semua</button>
              <select id="selReaderArRate" class="muntalaq-ar-rate-select" aria-label="Kelajuan bacaan suara Arab">${rateOpts}</select>
            </div>
          `;
          arCol.appendChild(hdr);

          sub.arabic_paragraphs.forEach((arItem, aIdx) => {
            const arType = (typeof arItem === 'object' && arItem !== null) ? (arItem.type || 'text') : 'text';
            const rawAr = (typeof arItem === 'object' && arItem !== null) ? (arItem.text || '') : String(arItem || '');
            const displayAr = fmtMuntalaqAr(rawAr);
            if (!displayAr) return;

            const row = document.createElement('div');
            row.className = `muntalaq-ar-para-row ar-type-${arType}`;
            row.setAttribute('data-ar-idx', String(aIdx));
            row.setAttribute('data-ar-tts', rawAr);

            const bar = document.createElement('div');
            bar.className = 'muntalaq-ar-para-bar';
            bar.setAttribute('dir', 'ltr');
            bar.innerHTML = `
              <button type="button" class="btn-listen-ar-para" data-ar-idx="${aIdx}" aria-label="Dengar bacaan Arab perenggan ${aIdx + 1}" title="Dengar bacaan suara Arab Fusha perenggan ini">
                <span>🔊</span><span>Dengar</span>
              </button>
            `;
            row.appendChild(bar);

            if (arType === 'heading2') {
              const h4 = document.createElement('h4');
              h4.className = 'muntalaq-ar-subheading';
              h4.setAttribute('dir', 'rtl');
              h4.textContent = displayAr;
              row.appendChild(h4);
            } else if (arType === 'quran') {
              const qEl = document.createElement('div');
              qEl.className = 'muntalaq-ar-quran-box';
              qEl.setAttribute('dir', 'rtl');
              qEl.textContent = displayAr;
              row.appendChild(qEl);
            } else if (arType === 'poetry') {
              const poEl = document.createElement('div');
              poEl.className = 'muntalaq-ar-poetry-box';
              poEl.setAttribute('dir', 'rtl');
              poEl.innerHTML = displayAr
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                .replace(/\n/g, '<br>');
              row.appendChild(poEl);
            } else if (arType === 'quote') {
              const bqEl = document.createElement('blockquote');
              bqEl.className = 'muntalaq-ar-quote-box';
              bqEl.setAttribute('dir', 'rtl');
              bqEl.innerHTML = displayAr
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                .replace(/\n/g, '<br>');
              row.appendChild(bqEl);
            } else {
              const pEl = document.createElement('p');
              pEl.className = 'muntalaq-ar-para';
              pEl.setAttribute('dir', 'rtl');
              pEl.textContent = displayAr;
              row.appendChild(pEl);
            }

            arCol.appendChild(row);
          });

          if (Array.isArray(sub.arabic_footnotes) && sub.arabic_footnotes.length > 0) {
            const arFnWrap = document.createElement('div');
            arFnWrap.className = 'muntalaq-ar-footnotes';
            arFnWrap.setAttribute('dir', 'rtl');
            arFnWrap.innerHTML = `
              <div class="muntalaq-ar-fn-title">الْهَوَامِشُ وَالْمَصَادِرُ</div>
              <ol class="muntalaq-ar-fn-list">
                ${sub.arabic_footnotes.map(afn => `<li>${fmtMuntalaqAr(afn.text || '')}</li>`).join('')}
              </ol>
            `;
            arCol.appendChild(arFnWrap);
          }
          if (sub.arabic_missing_note) {
            const pNote = document.createElement('div');
            pNote.className = 'bi-ar-missing-note bi-ar-partial-note';
            pNote.setAttribute('dir', 'ltr');
            pNote.innerHTML = sub.arabic_missing_note;
            arCol.appendChild(pNote);
          }
        } else {
          const noteText = sub.arabic_missing_note
            || 'Teks Arab selari bagi bab ini dijadualkan dalam Fasa Naik Taraf seterusnya. Pilih mod <strong>Selari M/A</strong> atau <strong>BM</strong> untuk membaca terjemahan penuh Bahasa Melayu.';
          arCol.innerHTML = `<div class="bi-ar-missing-note" dir="ltr">${noteText}</div>`;
        }
        biGrid.appendChild(arCol);
      }

      contentBody.appendChild(biGrid);

      if (showArCol && hasArabic) {
        const rateSel = contentBody.querySelector('#selReaderArRate');
        if (rateSel) {
          rateSel.addEventListener('change', (e) => {
            state.ttsRate = Number(e.target.value) || 0.95;
            localStorage.setItem('almuntalaq_tts_rate', String(state.ttsRate));
            if (ttsAudio && !ttsAudio.paused) ttsAudio.playbackRate = state.ttsRate;
          });
        }
        const playAllArBtn = contentBody.querySelector('#btnPlayAllArSubtopic');
        if (playAllArBtn) {
          playAllArBtn.addEventListener('click', () => {
            if (arSubtopicPlaylist.active || (state.speakingScope && state.speakingScope.type === 'para')) {
              stopArabicSpeech();
              return;
            }
            const list = getPlayableArParas();
            if (!list.length) {
              showToast('Tiada teks Arab untuk dibacakan.');
              return;
            }
            arSubtopicPlaylist.list = list;
            arSubtopicPlaylist.active = true;
            playArSubtopicPlaylistAt(0);
          });
        }
        contentBody.querySelectorAll('.btn-listen-ar-para').forEach(btn => {
          btn.addEventListener('click', () => {
            const idxStr = btn.getAttribute('data-ar-idx');
            const row = btn.closest('.muntalaq-ar-para-row');
            const rawAr = row ? row.getAttribute('data-ar-tts') : '';
            if (!rawAr) return;
            if (state.speakingScope && state.speakingScope.type === 'para' && String(state.speakingScope.id) === String(idxStr) && !arSubtopicPlaylist.active) {
              stopArabicSpeech();
              return;
            }
            hikmahPlaylist.active = false;
            arSubtopicPlaylist.active = false;
            speakArabicText(rawAr, { type: 'para', id: String(idxStr) });
          });
        });
      }

      if (hasArabic || (sub.paragraphs && sub.paragraphs.length > 0)) {

        // ==================== NOTA KAKI BAGI BAHAGIAN SUBTOPIK INI SAHAJA ====================
        if (state.langMode !== 'arab' && sub.footnotes && sub.footnotes.length > 0) {
          const fnSection = document.createElement('div');
          fnSection.className = 'chapter-footnotes-section';
          fnSection.id = 'chapterFootnotes';

          fnSection.innerHTML = `
            <div class="footnotes-title-bar">
              <div class="fn-title-group">
                <div class="fn-title-icon-wrap" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
                  </svg>
                </div>
                <div class="fn-title-text">
                  <h4>Nota Kaki & Rujukan Ilmiah</h4>
                  <span class="fn-arabic-subtitle">المراجع والهوامش</span>
                </div>
              </div>
              <span class="fn-total-pill">${sub.footnotes.length} Rujukan Bahagian Ini</span>
            </div>
            <div class="footnotes-list-box">
              ${sub.footnotes.map(fn => `
                <div id="fn-item-${fn.id}" class="footnote-card">
                  <div class="fn-card-topbar">
                    <button type="button" class="fn-card-badge-btn" data-fn-id="${fn.id}" aria-label="Kembali ke perenggan [${fn.id}] untuk sambung bacaan" title="Kembali ke perenggan [${fn.id}] (Klik untuk sambung bacaan)">
                      <span class="fn-islamic-star" aria-hidden="true">❖</span>
                      <svg class="fn-badge-arrow" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                        <path d="M7.5 5L2.5 10L7.5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M2.5 10H13.5C15.7091 10 17.5 11.7909 17.5 14V15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                      </svg>
                      <span class="fn-card-badge-num">[${fn.id}]</span>
                    </button>
                  </div>
                  <div class="fn-card-body">${formatFootnoteBody(fn.text)}</div>
                </div>
              `).join('')}
            </div>
          `;

          contentBody.appendChild(fnSection);
        }

        // 1. Attach interactive Click Handlers on in-text Footnote Citations (.fn-ref)
        contentBody.querySelectorAll('.fn-ref').forEach(el => {
          const fnId = el.getAttribute('data-fn-id');
          if (!el.id) {
            el.id = `fnref-${fnId}`;
          }
          el.setAttribute('role', 'button');
          el.setAttribute('tabindex', '0');
          el.title = el.getAttribute('title') || `Lihat Nota Kaki [${fnId}]`;

          el.addEventListener('click', (e) => {
            e.preventDefault();
            const targetFn = document.getElementById(`fn-item-${fnId}`);
            if (targetFn) {
              targetFn.scrollIntoView({ behavior: 'smooth', block: 'center' });
              targetFn.classList.remove('fn-highlight');
              void targetFn.offsetWidth; // trigger reflow for animation
              targetFn.classList.add('fn-highlight');
              setTimeout(() => targetFn.classList.remove('fn-highlight'), 3000);
            }
            const fnData = sub.footnotes ? sub.footnotes.find(f => f.id == fnId) : null;
            if (fnData) {
              showToast(`[${fnId}] ${fnData.text.replace(/\*/g, '')}`);
            }
          });
        });

        // 2. Attach Click Handlers to the Left Badge Button (.fn-card-badge-btn) to jump back to text
        contentBody.querySelectorAll('.fn-card-badge-btn, .fn-back-btn').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.preventDefault();
            const fnId = btn.getAttribute('data-fn-id');
            const targetRef = document.getElementById(`fnref-${fnId}`) || contentBody.querySelector(`.fn-ref[data-fn-id="${fnId}"]`);
            if (targetRef) {
              targetRef.scrollIntoView({ behavior: 'smooth', block: 'center' });

              targetRef.classList.remove('fn-ref-return-highlight');
              void targetRef.offsetWidth;
              targetRef.classList.add('fn-ref-return-highlight');
              setTimeout(() => targetRef.classList.remove('fn-ref-return-highlight'), 3200);

              const parentBlock = targetRef.closest('.reader-paragraph, .reader-quran-box, .quote-highlight-box, .arabic-text, p');
              if (parentBlock) {
                parentBlock.classList.remove('para-return-glow');
                void parentBlock.offsetWidth;
                parentBlock.classList.add('para-return-glow');
                setTimeout(() => parentBlock.classList.remove('para-return-glow'), 2500);
              }

              showToast(`Kembali ke perenggan [${fnId}] • Sila sambung bacaan 📖`);
            } else {
              showToast(`Perenggan rujukan [${fnId}] tidak ditemui pada paparan ini.`);
            }
          });
        });

      } else {
        contentBody.innerHTML = '<p class="text-muted">Tiada teks lanjutan bagi bahagian ini.</p>';
      }
    } else {
      // ==================== LAYER 2: RINGKASAN EKSKLUSIF SUBTOPIK INI ====================
      const summaryBox = document.createElement('div');
      summaryBox.className = 'summary-container';

      const hasSubSummary = sub.summary && sub.summary.trim() !== '';
      if (hasSubSummary) {
        summaryBox.innerHTML = `
          <div class="subtopic-summary-card-direct">
            <div class="sub-summary-direct-head">
              <span class="sub-summary-direct-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
              </span>
              <div>
                <h3 class="sub-summary-direct-title">Intipati Ringkasan Bahagian Ini</h3>
                <span class="sub-summary-direct-sub">${sub.title}</span>
              </div>
            </div>
            <div class="sub-summary-direct-body">
              ${formatMarkdownSummary(sub.summary)}
            </div>
          </div>
        `;
      }

      // Jika Subtopik 0 (Mukadimah Bab), tampilkan juga Rumusan Keseluruhan Bab
      if (state.currentSubtopic === 0 && ch.summary && ch.summary.trim() !== '') {
        const chSumWrap = document.createElement('div');
        chSumWrap.className = 'chapter-summary-direct-wrap';
        if (!hasSubSummary) chSumWrap.classList.add('is-solo');
        chSumWrap.innerHTML = `
          <div class="ch-summary-direct-head">
            <span class="ch-summary-direct-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
            </span>
            <div>
              <h3 class="ch-summary-direct-title">Rumusan Keseluruhan Bab (${ch.number})</h3>
              <span class="ch-summary-direct-sub">Dimensi Asas &amp; Pemetaan Fiqh Haraki</span>
            </div>
          </div>
          <div class="ch-summary-direct-body">
            ${formatMarkdownSummary(ch.summary)}
          </div>
        `;
        summaryBox.appendChild(chSumWrap);
      } else if (!hasSubSummary) {
        summaryBox.innerHTML = `
          <div style="text-align: center; padding: 2.5rem;">
            <p style="color: var(--gold-light); font-weight: 600; font-size: 1.1rem;">Ringkasan Bahagian Ini Sedang Dikemas Kini</p>
            <p style="color: var(--text-muted); font-size: 0.92rem;">Sahabat boleh membaca Versi Lengkap (Layer 1) sementara ringkasan dimantapkan sepenuhnya.</p>
          </div>
        `;
      }

      contentBody.appendChild(summaryBox);
    }

    // Paparan Jalur Mutiara Hikmah Bab Ini (jika ada mutiara hikmah berkaitan)
    const currentChQuotes = allHikmahQuotes.filter(q => q.chapterIndex === state.currentChapter);
    if (currentChQuotes.length > 0 && (state.layer === 'layer1' || state.layer === 'layer2')) {
      const chHikmahWrap = document.createElement('div');
      chHikmahWrap.className = 'chapter-hikmah-box';
      chHikmahWrap.innerHTML = `
        <div class="chapter-hikmah-title">
          <span>💎</span>
          <span>Mutiara Hikmah Bab Ini (${currentChQuotes.length} Mutiara Emas)</span>
          <div style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap;">
            ${(currentChQuotes[0].arabic || currentChQuotes[0].quote_ar) ? '<button type="button" class="hikmah-card-btn" id="btnSpeakSubHikmah" title="Dengar bacaan teks Arab mutiara bab ini">🔊 Dengar Arab</button>' : ''}
            <button type="button" class="hikmah-card-btn" id="btnViewChapterHikmah" style="color: var(--gold-light); border-color: rgba(212, 175, 55, 0.4);">
              Buka Semua Mutiara →
            </button>
          </div>
        </div>
        <div style="font-size: 0.95rem; line-height: 1.7; color: var(--text-main);">
          <span class="hikmah-speaker-pill" style="font-size: 0.78rem; margin-bottom: 6px;">👤 ${currentChQuotes[0].speaker}</span>
          <div style="margin-top: 6px;">${formatHikmahQuote(currentChQuotes[0].quote)}</div>
        </div>
      `;
      contentBody.appendChild(chHikmahWrap);

      const btnSpeakSub = chHikmahWrap.querySelector('#btnSpeakSubHikmah');
      const subAr = (currentChQuotes[0].arabic || currentChQuotes[0].quote_ar || '').trim();
      if (btnSpeakSub && subAr) {
        btnSpeakSub.addEventListener('click', () => {
          const sid = String(currentChQuotes[0].id || 'sub0');
          if (state.speakingScope && state.speakingScope.type === 'subtopic' && state.speakingScope.id === sid) {
            stopArabicSpeech();
            return;
          }
          hikmahPlaylist.active = false;
          speakArabicText(subAr, { type: 'subtopic', id: sid });
        });
      }
      const btnViewAll = chHikmahWrap.querySelector('#btnViewChapterHikmah');
      if (btnViewAll) {
        btnViewAll.addEventListener('click', () => {
          setLayer('layer3');
        });
      }
    }

    // Chapter-End Interactive Quiz Hook
    renderChapterEndQuiz(ch);

    // Update Bottom Navigation buttons (Navigasi Antara Subtopik)
    updateBottomNav();

    // Sorotan Carian Dalam Laman & Navigasi Baris (In-Page Search Highlight)
    if (state.activeSearchQuery && (state.layer === 'layer1' || state.layer === 'layer2')) {
      setTimeout(() => {
        let matchCount = highlightTextInElement(contentBody, state.activeSearchQuery);
        if (matchCount > 0) {
          showFloatingSearchToolbar(state.activeSearchQuery, matchCount);
          setTimeout(() => {
            focusSearchMatch(0);
          }, 180);
        } else {
          removeFloatingSearchToolbar();
        }
      }, 80);
    } else {
      removeFloatingSearchToolbar();
    }
  }

  // 7. Bottom Navigation (Prev / Next Subtopic - Persis al-Masar)
  function updateBottomNav() {
    if (['layer3', 'layer4', 'layer5', 'layer6', 'layer7'].includes(state.layer)) {
      prevChapterBtn.disabled = false;
      nextChapterBtn.disabled = false;
      prevChapterBtn.innerHTML = '← Baca Versi Lengkap';
      prevChapterBtn.title = 'Buka Versi Lengkap Bab Semasa';
      nextChapterBtn.innerHTML = 'Baca Ringkasan Bab →';
      nextChapterBtn.title = 'Buka Ringkasan Bab Semasa';
      return;
    }

    const ch = data.chapters[state.currentChapter];
    if (!ch || !ch.subtopics) return;

    // Tombol Sebelumnya (Previous)
    if (state.currentSubtopic > 0) {
      prevChapterBtn.disabled = false;
      const pSub = ch.subtopics[state.currentSubtopic - 1];
      prevChapterBtn.innerHTML = `← ${pSub.title}`;
      prevChapterBtn.title = pSub.title;
    } else if (state.currentChapter > 0) {
      const prevCh = data.chapters[state.currentChapter - 1];
      prevChapterBtn.disabled = false;
      prevChapterBtn.innerHTML = `← ${prevCh.number}: ${prevCh.title}`;
      prevChapterBtn.title = prevCh.title;
    } else {
      prevChapterBtn.disabled = true;
      prevChapterBtn.innerHTML = '← Permulaan Kitab';
    }

    // Tombol Seterusnya (Next)
    if (state.currentSubtopic < ch.subtopics.length - 1) {
      nextChapterBtn.disabled = false;
      const nSub = ch.subtopics[state.currentSubtopic + 1];
      nextChapterBtn.innerHTML = `${nSub.title} →`;
      nextChapterBtn.title = nSub.title;
    } else if (state.currentChapter < data.chapters.length - 1) {
      const nextCh = data.chapters[state.currentChapter + 1];
      nextChapterBtn.disabled = false;
      nextChapterBtn.innerHTML = `${nextCh.number}: ${nextCh.title} →`;
      nextChapterBtn.title = nextCh.title;
    } else {
      nextChapterBtn.disabled = true;
      nextChapterBtn.innerHTML = 'Tamat Kitab ✓';
    }
  }

  prevChapterBtn.addEventListener('click', () => {
    if (['layer3', 'layer4', 'layer5', 'layer6', 'layer7'].includes(state.layer)) {
      setLayer('layer1');
      return;
    }
    if (state.currentSubtopic > 0) {
      navigateTo(state.currentChapter, state.currentSubtopic - 1);
    } else if (state.currentChapter > 0) {
      const prevChIdx = state.currentChapter - 1;
      const prevCh = data.chapters[prevChIdx];
      const lastSubIdx = (prevCh.subtopics && prevCh.subtopics.length > 0) ? prevCh.subtopics.length - 1 : 0;
      navigateTo(prevChIdx, lastSubIdx);
    }
  });

  nextChapterBtn.addEventListener('click', () => {
    if (['layer3', 'layer4', 'layer5', 'layer6', 'layer7'].includes(state.layer)) {
      setLayer('layer2');
      return;
    }
    const ch = data.chapters[state.currentChapter];
    if (ch && state.currentSubtopic < ch.subtopics.length - 1) {
      navigateTo(state.currentChapter, state.currentSubtopic + 1);
    } else if (state.currentChapter < data.chapters.length - 1) {
      navigateTo(state.currentChapter + 1, 0);
    }
  });

  // ================= IN-PAGE SEARCH HIGHLIGHTING (Penyelidikan Lapangan) =================
  function highlightTextInElement(element, query) {
    if (!query || !element) return 0;
    removeHighlightsInElement(element);

    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const flexible = escaped.replace(/['\u2018\u2019\u02bb\u02bc`]/g, "['\\u2018\\u2019\\u02bb\\u02bc`]");
    const regex = new RegExp(`(${flexible})`, 'gi');
    const textNodes = [];
    const walk = document.createTreeWalker(
      element,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: function(node) {
          if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
          const parent = node.parentElement;
          if (parent && (
            parent.tagName === 'SCRIPT' ||
            parent.tagName === 'STYLE' ||
            parent.classList.contains('content-search-match') ||
            parent.classList.contains('chapter-hikmah-box') ||
            parent.closest('.chapter-hikmah-box') ||
            parent.closest('.btn-listen-ar-para') ||
            parent.closest('.muntalaq-ar-panel-hdr')
          )) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    let node;
    while ((node = walk.nextNode())) {
      if (regex.test(node.nodeValue)) {
        textNodes.push(node);
      }
      regex.lastIndex = 0;
    }

    let matchCount = 0;
    textNodes.forEach(tNode => {
      const parent = tNode.parentNode;
      if (!parent) return;
      const text = tNode.nodeValue;
      const parts = text.split(regex);

      const fragment = document.createDocumentFragment();
      for (let i = 0; i < parts.length; i++) {
        if (regex.test(parts[i])) {
          const mark = document.createElement('mark');
          mark.className = 'content-search-match';
          mark.setAttribute('data-match-idx', matchCount);
          mark.textContent = parts[i];
          fragment.appendChild(mark);
          matchCount++;
        } else if (parts[i]) {
          fragment.appendChild(document.createTextNode(parts[i]));
        }
        regex.lastIndex = 0;
      }
      parent.replaceChild(fragment, tNode);
    });

    return matchCount;
  }

  function removeHighlightsInElement(element) {
    if (!element) return;
    const marks = element.querySelectorAll('mark.content-search-match');
    marks.forEach(mark => {
      const parent = mark.parentNode;
      if (parent) {
        parent.replaceChild(document.createTextNode(mark.textContent), mark);
        parent.normalize();
      }
    });
  }

  function focusSearchMatch(idx) {
    const marks = contentBody.querySelectorAll('mark.content-search-match');
    if (!marks || marks.length === 0) return;

    marks.forEach(m => m.classList.remove('active-match'));

    const safeIdx = (idx + marks.length) % marks.length;
    state.activeMatchIndex = safeIdx;

    const targetMark = marks[safeIdx];
    if (targetMark) {
      targetMark.classList.add('active-match');

      // Auto-buka details / accordion jika match berada di dalamnya
      const parentDetails = targetMark.closest('details');
      if (parentDetails) {
        parentDetails.open = true;
      }

      // Auto-buka kotak sub-summary jika match berada di dalamnya
      const parentSubBox = targetMark.closest('.sub-summary-box');
      if (parentSubBox) {
        parentSubBox.style.display = 'block';
        const closeBtn = parentSubBox.querySelector('.btn-close-subsum');
        const parentH3 = parentSubBox.previousElementSibling;
        if (parentH3) {
          const tBtn = parentH3.querySelector('.btn-sub-summary-toggle');
          if (tBtn) tBtn.innerHTML = '✕ Tutup Ringkasan';
        }
      }

      targetMark.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    const countEl = document.getElementById('sfbCount');
    if (countEl) {
      countEl.textContent = `${safeIdx + 1}/${marks.length}`;
    }
  }

  function showFloatingSearchToolbar(query, totalMatches) {
    removeFloatingSearchToolbar();

    // Pastikan senarai hasil sentiasa diisi jika ada activeSearchQuery
    if ((!state.searchResults || state.searchResults.length === 0) && query) {
      performSearch(query);
    }
    const totalTopics = state.searchResults ? state.searchResults.length : 0;
    let curTopicIdx = state.currentSearchResultIndex;
    if (curTopicIdx < 0 && state.searchResults) {
      curTopicIdx = state.searchResults.findIndex(r => r.chIdx === state.currentChapter);
      if (curTopicIdx >= 0) state.currentSearchResultIndex = curTopicIdx;
    }

    const hasMultiTopics = totalTopics > 0;
    const topicLabel = hasMultiTopics ? `📋 Hasil (${Math.max(1, curTopicIdx + 1)}/${totalTopics})` : `📋 Hasil Carian`;

    const bar = document.createElement('div');
    bar.className = 'search-floating-bar';
    bar.id = 'searchFloatingBar';
    bar.innerHTML = `
      <div class="sfb-badge">
        <span class="sfb-icon">🔍</span>
        <span class="sfb-text">"<span class="sfb-query" title="${query}">${query}</span>"</span>
        <span class="sfb-count" id="sfbCount" title="Kedudukan baris dalam bab ini">1/${totalMatches}</span>
      </div>
      <div class="sfb-actions">
        <button class="sfb-btn" id="sfbPrevBtn" title="Baris Sebelumnya Dalam Bab Ini" aria-label="Baris Sebelumnya">▲</button>
        <button class="sfb-btn" id="sfbNextBtn" title="Baris Seterusnya Dalam Bab Ini" aria-label="Baris Seterusnya">▼</button>
        
        ${hasMultiTopics ? `
          <div class="sfb-divider"></div>
          <button class="sfb-topic-btn" id="sfbTopicListBtn" title="Buka Semula Senarai Semua ${totalTopics} Hasil Carian">${topicLabel}</button>
          <button class="sfb-btn" id="sfbPrevTopicBtn" title="Bab Hasil Carian Sebelumnya" aria-label="Bab Sebelumnya" ${curTopicIdx <= 0 ? 'disabled' : ''}>⏮</button>
          <button class="sfb-btn" id="sfbNextTopicBtn" title="Bab Hasil Carian Seterusnya" aria-label="Bab Seterusnya" ${curTopicIdx >= totalTopics - 1 ? 'disabled' : ''}>⏭</button>
        ` : ''}

        <div class="sfb-divider"></div>
        <button class="sfb-btn sfb-close-btn" id="sfbCloseBtn" title="Padam Sorotan & Tutup" aria-label="Padam Sorotan">✕</button>
      </div>
    `;

    document.body.appendChild(bar);

    const prevBtn = bar.querySelector('#sfbPrevBtn');
    const nextBtn = bar.querySelector('#sfbNextBtn');
    const topicListBtn = bar.querySelector('#sfbTopicListBtn');
    const prevTopicBtn = bar.querySelector('#sfbPrevTopicBtn');
    const nextTopicBtn = bar.querySelector('#sfbNextTopicBtn');
    const closeBtn = bar.querySelector('#sfbCloseBtn');

    if (prevBtn) {
      prevBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        focusSearchMatch(state.activeMatchIndex - 1);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        focusSearchMatch(state.activeMatchIndex + 1);
      });
    }

    if (topicListBtn) {
      topicListBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.searchResults && state.searchResults.length > 0) {
          renderSearchResults(state.searchResults, state.activeSearchQuery);
        } else if (state.activeSearchQuery) {
          performSearch(state.activeSearchQuery);
        }
        searchOverlay.classList.add('open');
      });
    }

    if (prevTopicBtn) {
      prevTopicBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.searchResults && curTopicIdx > 0) {
          const prevRes = state.searchResults[curTopicIdx - 1];
          state.currentSearchResultIndex = curTopicIdx - 1;
          navigateTo(prevRes.chIdx, prevRes.targetLayer);
        }
      });
    }

    if (nextTopicBtn) {
      nextTopicBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.searchResults && curTopicIdx < totalTopics - 1) {
          const nextRes = state.searchResults[curTopicIdx + 1];
          state.currentSearchResultIndex = curTopicIdx + 1;
          navigateTo(nextRes.chIdx, nextRes.targetLayer);
        }
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.activeSearchQuery = null;
        state.searchResults = [];
        state.currentSearchResultIndex = -1;
        searchInput.value = '';
        removeFloatingSearchToolbar();
        removeHighlightsInElement(contentBody);
      });
    }
  }

  function removeFloatingSearchToolbar() {
    const existing = document.getElementById('searchFloatingBar');
    if (existing) {
      existing.remove();
    }
  }

  // Markdown formatter for Layer 2
  function formatMarkdownSummary(raw) {
    let lines = raw.split('\n');
    let html = '';
    let inUl = false;

    lines.forEach(line => {
      let l = line.trim();
      if (!l) {
        if (inUl) { html += '</ul>'; inUl = false; }
        return;
      }

      // Check headings
      if (l.startsWith('### ')) {
        if (inUl) { html += '</ul>'; inUl = false; }
        html += `<h3 style="color: var(--gold-light); margin-top: 1.5rem; margin-bottom: 0.5rem;">${l.substring(4)}</h3>`;
      } else if (l.startsWith('#### ')) {
        if (inUl) { html += '</ul>'; inUl = false; }
        html += `<h4 style="color: var(--emerald-primary); margin-top: 1.2rem; margin-bottom: 0.4rem;">${l.substring(5)}</h4>`;
      } else if (l.startsWith('• ') || l.startsWith('- ') || l.startsWith('* ')) {
        if (!inUl) { html += '<ul style="padding-left: 1.5rem; margin-bottom: 1rem;">'; inUl = true; }
        let bulletContent = l.substring(2)
          .replace(/\*\*(.*?)\*\*/g, '<strong style="color: var(--gold-light);">$1</strong>');
        bulletContent = formatSmartItalicHtml(bulletContent);
        html += `<li style="margin-bottom: 8px;">${bulletContent}</li>`;
      } else if (l.startsWith('➤ ')) {
        if (inUl) { html += '</ul>'; inUl = false; }
        let itemContent = l.substring(2)
          .replace(/\*\*(.*?)\*\*/g, '<strong style="color: var(--gold-light);">$1</strong>');
        itemContent = formatSmartItalicHtml(itemContent);
        html += `<div style="background: rgba(41, 128, 185, 0.1); border-left: 3px solid var(--gold-primary); padding: 8px 12px; margin-bottom: 8px; border-radius: 4px;">➤ ${itemContent}</div>`;
      } else if (l.startsWith('—')) {
        if (inUl) { html += '</ul>'; inUl = false; }
        html += '<hr style="border: none; border-top: 1px solid var(--border-card); margin: 1.5rem 0;">';
      } else {
        if (inUl) { html += '</ul>'; inUl = false; }
        let pContent = l
          .replace(/\*\*(.*?)\*\*/g, '<strong style="color: var(--gold-light);">$1</strong>');
        pContent = formatSmartItalicHtml(pContent);
        html += `<p style="margin-bottom: 1rem; line-height: 1.8;">${pContent}</p>`;
      }
    });

    if (inUl) { html += '</ul>'; }
    return html;
  }

  function formatQuoteText(text) {
    if (!text) return '';
    // Protect HTML tags (especially footnote spans so title attributes are not corrupted)
    const tokens = [];
    let formatted = text.replace(/<[^>]+>/g, (match) => {
      tokens.push(match);
      return `___HTML_TOKEN_${tokens.length - 1}___`;
    });

    const names = [
      'Rasulullah SAW', 'Nabi SAW', 'Saidina Umar', 'Umar bin al-Khattab',
      'Mu‘az bin Jabal', 'Mu\'az bin Jabal', 'Ibnu Taimiyah',
      'Iqbal', 'Muhammad Iqbal', 'Imam Ahmad', 'Fudhail bin \'Iyadh',
      'Abdullah bin al-Mubarak', 'Yahya bin Mu\'aaz', 'Ibnu al-Qayyim',
      'Maimun bin Mahran', 'al-Syāṭibī', 'Hasan al-Banna', 'Hasan al-Hudhaibi', 'Sayyid Quṭb'
    ];
    names.forEach(name => {
      const regex = new RegExp(`(${name})`, 'gi');
      formatted = formatted.replace(regex, '<span class="tokoh-name" style="color: var(--gold-light); font-weight: 600;">$1</span>');
    });

    // Format quote brackets « ... »: only apply RTL Arabic styling if content is genuinely Arabic!
    formatted = formatted.replace(/«\s*(.*?)\s*»/g, (m, p1) => {
      const arCount = (p1.match(/[\u0600-\u06FF]/g) || []).length;
      const latCount = (p1.match(/[a-zA-Z]/g) || []).length;
      if (arCount > 0 && arCount >= latCount) {
        return `<span class="ar-quote" dir="rtl" style="font-style: normal !important; transform: none !important; font-family: 'Amiri', serif;">« ${p1} »</span>`;
      }
      return `« ${p1} »`;
    });

    // Restore protected HTML tags
    return formatted.replace(/___HTML_TOKEN_(\d+)___/g, (_, i) => tokens[parseInt(i, 10)]);
  }

  // 8. Layer Switcher (Lengkap vs Ringkasan vs Mutiara Hikmah)
  layerBtnLengkap.addEventListener('click', () => {
    setLayer('layer1');
  });

  layerBtnRingkasan.addEventListener('click', () => {
    setLayer('layer2');
  });

  if (layerBtnHikmah) {
    layerBtnHikmah.addEventListener('click', () => {
      setLayer('layer3');
    });
  }
  const layerBtnKuizEl = document.getElementById('btnLayerKuiz');
  if (layerBtnKuizEl) {
    layerBtnKuizEl.addEventListener('click', () => {
      setLayer('layer4');
    });
  }
  if (layerBtnModul) {
    layerBtnModul.addEventListener('click', () => setLayer('layer5'));
  }
  if (layerBtnGlosari) {
    layerBtnGlosari.addEventListener('click', () => setLayer('layer6'));
  }
  if (layerBtnArkib) {
    layerBtnArkib.addEventListener('click', () => setLayer('layer7'));
  }

  function syncLayerButtons(layer) {
    const map = [
      [layerBtnLengkap, 'layer1'],
      [layerBtnRingkasan, 'layer2'],
      [layerBtnModul, 'layer5'],
      [layerBtnHikmah, 'layer3'],
      [layerBtnGlosari, 'layer6'],
      [layerBtnKuiz, 'layer4'],
      [layerBtnArkib, 'layer7']
    ];
    map.forEach(([btn, key]) => {
      if (!btn) return;
      const isAct = (layer === key);
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
      if (isAct && btn.scrollIntoView) {
        try { btn.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (_) {}
      }
    });
  }

  // Papan kekunci arah untuk tablist .layer-switcher
  const layerTablistEl = document.querySelector('.layer-switcher[role="tablist"]');
  if (layerTablistEl) {
    const layerTabs = Array.from(layerTablistEl.querySelectorAll('[role="tab"]'));
    layerTablistEl.addEventListener('keydown', (e) => {
      const idx = layerTabs.indexOf(document.activeElement);
      if (idx < 0) return;
      let targetIdx = -1;
      if (e.key === 'ArrowRight') targetIdx = (idx + 1) % layerTabs.length;
      else if (e.key === 'ArrowLeft') targetIdx = (idx - 1 + layerTabs.length) % layerTabs.length;
      else if (e.key === 'Home') targetIdx = 0;
      else if (e.key === 'End') targetIdx = layerTabs.length - 1;
      if (targetIdx >= 0) {
        e.preventDefault();
        layerTabs[targetIdx].focus();
        layerTabs[targetIdx].click();
      }
    });
  }

  if (sidebarHikmahBtn) {
    sidebarHikmahBtn.addEventListener('click', () => {
      setLayer('layer3');
      if (state.mobileNavOpen) {
        toggleMobileNav();
      }
    });
  }

  function setLayer(layer) {
    if (layer !== state.layer) stopArabicSpeech();
    state.layer = layer;
    localStorage.setItem('almuntalaq_layer', layer);
    syncLayerButtons(layer);

    renderContent();
    let toastText = 'Mod Versi Lengkap diaktifkan';
    if (layer === 'layer2') toastText = 'Mod Ringkasan Eksklusif diaktifkan';
    if (layer === 'layer3') toastText = 'Mod Mutiara Hikmah Dakwah dibuka 💎';
    if (layer === 'layer4') toastText = 'Mod Kuiz 5 Jenis dibuka 📝';
    if (layer === 'layer5') toastText = 'Mod Modul & Peta Konsep dibuka 🗺️';
    if (layer === 'layer6') toastText = 'Mod Glosari Istilah dibuka 📚';
    if (layer === 'layer7') toastText = 'Mod Nota Kaki & Arkib Rujukan dibuka 🗂️';
    showToast(toastText);
  }

  // 9. Theme Toggle (Dark -> Light Kertas -> Sepia Malam)
  const THEME_CYCLE = ['dark', 'light', 'sepia'];
  const THEME_LABELS = { dark: 'Gelap Obsidian', light: 'Cerah Kertas', sepia: 'Sepia Malam' };
  themeToggleBtn.addEventListener('click', () => {
    const idx = THEME_CYCLE.indexOf(state.theme);
    state.theme = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
    applyThemeAttrs(state.theme);
    localStorage.setItem('almuntalaq_theme', state.theme);
    updateThemeIcon();
    showToast(`Tema ${THEME_LABELS[state.theme]} dipilih`);
  });

  function updateThemeIcon() {
    if (state.theme === 'dark') themeToggleBtn.innerHTML = '☀️';
    else if (state.theme === 'light') themeToggleBtn.innerHTML = '📜';
    else themeToggleBtn.innerHTML = '🌙';
  }

  // 10. Font Size Controls
  fontIncBtn.addEventListener('click', () => {
    if (state.fontSize < 1.45) {
      state.fontSize = +(state.fontSize + 0.08).toFixed(2);
      applyFontSize();
    }
  });

  fontDecBtn.addEventListener('click', () => {
    if (state.fontSize > 0.85) {
      state.fontSize = +(state.fontSize - 0.08).toFixed(2);
      applyFontSize();
    }
  });

  fontResetBtn.addEventListener('click', () => {
    state.fontSize = 1.05;
    applyFontSize();
  });

  function applyFontSize() {
    document.documentElement.style.setProperty('--font-base', `${state.fontSize}rem`);
    localStorage.setItem('almuntalaq_fontsize', state.fontSize);
  }

  // 11. Bookmarks
  function updateBookmarkBtnStatus() {
    const isBookmarked = state.bookmarks.includes(state.currentChapter);
    bookmarkBtn.innerHTML = isBookmarked ? '★ Disimpan' : '☆ Tanda Buku';
    bookmarkBtn.style.color = isBookmarked ? 'var(--gold-light)' : 'var(--text-muted)';
  }

  bookmarkBtn.addEventListener('click', () => {
    const chIdx = state.currentChapter;
    const pos = state.bookmarks.indexOf(chIdx);
    if (pos > -1) {
      state.bookmarks.splice(pos, 1);
      showToast('Tanda buku dipadam');
    } else {
      state.bookmarks.push(chIdx);
      showToast('Bab berjaya ditanda!');
    }
    localStorage.setItem('almuntalaq_bookmarks', JSON.stringify(state.bookmarks));
    updateBookmarkBtnStatus();
  });

  // 12. Copy Content (Dimatikan untuk teks bacaan bagi melindungi hak karya)
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      if (state.layer === 'layer3') {
        const item = allHikmahQuotes[currentFeaturedHikmahIndex] || allHikmahQuotes[0];
        copyHikmahToClipboard(item);
      }
    });
  }

  // =========================================================================
  // KESELAMATAN KANDUNGAN: SEKAT KLIK-KANAN, SALIN & PINTASAN KEYBOARD
  // =========================================================================
  document.addEventListener('contextmenu', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    e.preventDefault();
    showToast('Kandungan dilindungi. Sila baca secara terus dalam aplikasi 📖');
  });

  document.addEventListener('copy', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    e.preventDefault();
    showToast('Fungsi salin dimatikan bagi memelihara integriti naskhah ilmiah 🛡️');
  });

  document.addEventListener('cut', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    e.preventDefault();
  });

  document.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    // Sekat Ctrl+C, Ctrl+A, Ctrl+U, Ctrl+S, dsb. (dan Meta/Cmd pada Mac)
    if ((e.ctrlKey || e.metaKey) && ['c', 'C', 'a', 'A', 'u', 'U', 's', 'S'].includes(e.key)) {
      e.preventDefault();
      if (['c', 'C', 'a', 'A'].includes(e.key)) {
        showToast('Fungsi salin dimatikan bagi memelihara integriti naskhah ilmiah 🛡️');
      }
    }
  });

  // 13. Search Engine
  function normalizeSearchText(str) {
    return (str || '')
      .toLowerCase()
      .replace(MUNTALAQ_TASHKIL_RE, '')
      .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A')
      .replace(/[\u2018\u2019\u02bb\u02bc`]/g, "'");
  }

  function getApostropheRegex(query) {
    const cleanQ = String(query || '').replace(MUNTALAQ_TASHKIL_RE, '');
    if (/[\u0621-\u064A]/.test(cleanQ)) {
      const arTash = '[\\u0610-\\u061A\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]*';
      const pattern = Array.from(cleanQ).map(ch => {
        if ('اأإآٱ'.includes(ch)) return `[اأإآٱ]${arTash}`;
        if ('يى'.includes(ch)) return `[يى]${arTash}`;
        if ('ةه'.includes(ch)) return `[ةه]${arTash}`;
        if (/[\u0621-\u064A]/.test(ch)) return `${ch}${arTash}`;
        if (/\s/.test(ch)) return '\\s+';
        return ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }).join('');
      return new RegExp(`(${pattern})`, 'gi');
    }
    const escaped = (query || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const flexible = escaped.replace(/['\u2018\u2019\u02bb\u02bc`]/g, "['\\u2018\\u2019\\u02bb\\u02bc`]");
    return new RegExp(`(${flexible})`, 'gi');
  }

  searchInput.addEventListener('input', (e) => {
    const query = e.target.value.trim().toLowerCase();
    if (query.length < 2) {
      searchOverlay.classList.remove('open');
      return;
    }
    performSearch(query);
  });

  function performSearch(query) {
    const results = [];
    const normQuery = normalizeSearchText(query);
    if (!normQuery) return;

    data.chapters.forEach((ch, chIdx) => {
      // Cari dalam setiap subtopik
      if (ch.subtopics && ch.subtopics.length > 0) {
        ch.subtopics.forEach((sub, sIdx) => {
          let foundInSub = false;

          // 1. Semak perenggan subtopik (Layer 1)
          if (sub.paragraphs) {
            for (let pObj of sub.paragraphs) {
              const pStr = (typeof pObj === 'string') ? pObj : (pObj.text || '');
              const normPStr = normalizeSearchText(pStr);
              if (normPStr.includes(normQuery)) {
                const cleanStr = pStr.replace(/<[^>]+>/g, '');
                const normCleanStr = normalizeSearchText(cleanStr);
                const startIdx = Math.max(0, normCleanStr.indexOf(normQuery) - 35);
                const snippet = cleanStr.substring(startIdx, startIdx + 130);
                results.push({
                  chIdx,
                  subIdx: sIdx,
                  targetLayer: 'layer1',
                  layerLabel: 'Versi Penuh',
                  title: `${ch.number} • ${sub.title}`,
                  snippet: highlightText(snippet, query)
                });
                foundInSub = true;
                break;
              }
            }
          }

          // 1b. Padanan teks Arab jika belum ditemui dalam perenggan BM
          if (!foundInSub && sub.arabic_paragraphs) {
            for (let ap of sub.arabic_paragraphs) {
              const apRaw = (typeof ap === 'object' && ap !== null) ? (ap.text || '') : String(ap || '');
              const normAp = normalizeSearchText(apRaw);
              if (normAp.includes(normQuery)) {
                const arVis = fmtMuntalaqAr(apRaw);
                const normVis = normalizeSearchText(arVis);
                const startIdx = Math.max(0, normVis.indexOf(normQuery) - 25);
                const snippet = arVis.substring(startIdx, startIdx + 120);
                results.push({
                  chIdx,
                  subIdx: sIdx,
                  targetLayer: 'layer1',
                  layerLabel: 'Teks Arab',
                  title: `${ch.number} • ${sub.title}`,
                  snippet: `<span dir="rtl">${highlightText(snippet, query)}</span>`
                });
                foundInSub = true;
                break;
              }
            }
          }

          // 2. Semak tajuk subtopik (BM & Arab) jika belum jumpa
          if (!foundInSub && (normalizeSearchText(sub.title).includes(normQuery) || (sub.title_ar && normalizeSearchText(sub.title_ar).includes(normQuery)))) {
            const matchedArTitle = sub.title_ar && normalizeSearchText(sub.title_ar).includes(normQuery);
            results.push({
              chIdx,
              subIdx: sIdx,
              targetLayer: 'layer1',
              layerLabel: matchedArTitle ? 'Teks Arab' : 'Versi Penuh',
              title: `${ch.number} • ${sub.title}`,
              snippet: matchedArTitle
                ? `<span dir="rtl">${highlightText(fmtMuntalaqAr(sub.title_ar), query)}</span>`
                : `Tajuk sepadan: ${highlightText(sub.title, query)}`
            });
            foundInSub = true;
          }

          // 3. Semak ringkasan subtopik (Layer 2) jika belum jumpa
          if (!foundInSub && sub.summary && normalizeSearchText(sub.summary).includes(normQuery)) {
            const normSubSum = normalizeSearchText(sub.summary);
            const startIdx = Math.max(0, normSubSum.indexOf(normQuery) - 30);
            const snippet = sub.summary.substring(startIdx, startIdx + 120);
            results.push({
              chIdx,
              subIdx: sIdx,
              targetLayer: 'layer2',
              layerLabel: 'Ringkasan',
              title: `${ch.number} • ${sub.title}`,
              snippet: highlightText(snippet, query)
            });
          }
        });
      }
    });

    // 4. Semak Glosari Istilah & Tokoh Ulama
    (EXTRAS.glossary || []).forEach((g) => {
      const hay = `${g.term} ${g.ar} ${g.def}`.replace(/<[^>]+>/g, '');
      if (normalizeSearchText(hay).includes(normQuery)) {
        results.push({
          chIdx: g.targetCh || 0,
          subIdx: g.targetSt || 0,
          targetLayer: 'layer6',
          layerLabel: 'Glosari',
          title: `📚 Glosari: ${g.term}`,
          snippet: highlightText(`${g.ar} — ${g.def.replace(/<[^>]+>/g, '')}`.slice(0, 140), query),
          extraQuery: g.term
        });
      }
    });

    (EXTRAS.scholars || []).forEach((s) => {
      const hay = `${s.name} ${s.nameAr} ${s.mainWorks} ${s.bio}`.replace(/\*/g, '');
      if (normalizeSearchText(hay).includes(normQuery)) {
        results.push({
          chIdx: 0,
          subIdx: 0,
          targetLayer: 'layer7',
          layerLabel: 'Arkib Tokoh',
          title: `🗂️ Tokoh Rujukan: ${s.name}`,
          snippet: highlightText(`${s.dates} — ${s.mainWorks.replace(/\*/g, '')}`, query),
          extraQuery: s.name
        });
      }
    });

    state.searchResults = results;
    state.activeSearchQuery = query;
    renderSearchResults(results, query);
  }

  function highlightText(text, query) {
    if (!text || !query) return text || '';
    const regex = getApostropheRegex(query);
    return text.replace(regex, '<mark style="background: var(--gold-primary); color: #000; padding: 1px 4px; border-radius: 3px;">$1</mark>');
  }

  function renderSearchResults(results, query) {
    searchResultsList.innerHTML = '';
    searchCountBadge.textContent = `${results.length} padanan untuk "${query}"`;

    if (results.length === 0) {
      searchResultsList.innerHTML = `
        <div style="text-align: center; padding: 2rem; color: var(--text-muted);">
          Tiada hasil dijumpai untuk carian ini.
        </div>
      `;
    } else {
      results.forEach((res, rIdx) => {
        const isCurrentReading = (res.chIdx === state.currentChapter && !['layer6', 'layer7'].includes(res.targetLayer));
        const isLayer1 = (res.targetLayer === 'layer1');
        const isArabicRes = (res.layerLabel === 'Teks Arab');
        const badgeClass = isArabicRes ? 'badge-arabic' : (isLayer1 ? 'badge-layer1' : 'badge-layer2');
        const badgeText = res.layerLabel === 'Glosari'
          ? '📚 Glosari'
          : (res.layerLabel === 'Arkib Tokoh'
            ? '🗂️ Tokoh & Arkib'
            : (isArabicRes ? '🕌 Teks Arab' : (isLayer1 ? '📖 Versi Penuh' : '📑 Ringkasan')));

        const item = document.createElement('div');
        item.className = 'search-result-item' + (isCurrentReading ? ' active-reading' : '');
        item.style.padding = '12px';
        item.style.borderBottom = '1px solid var(--border-card)';
        item.style.cursor = 'pointer';
        item.innerHTML = `
          <div class="search-result-title" style="color: var(--gold-light); font-weight: 600; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px;">
            <span>${res.title}</span>
            <div style="display: flex; align-items: center; gap: 6px;">
              <span class="search-layer-badge ${badgeClass}">${badgeText}</span>
              ${isCurrentReading ? '<span class="search-result-current-badge">Sedang Dibaca 📖</span>' : ''}
            </div>
          </div>
          <div class="search-result-snippet" style="color: var(--text-light); font-size: 0.9rem; margin-top: 6px;">...${res.snippet}...</div>
        `;
        item.addEventListener('click', () => {
          searchOverlay.classList.remove('open');
          state.activeSearchQuery = query.trim();
          state.activeMatchIndex = 0;
          state.searchResults = results;
          state.currentSearchResultIndex = rIdx;
          searchInput.value = query.trim();
          
          // Default ke targetLayer (Versi Penuh didahulukan); sokong juga hasil Glosari/Arkib
          const chosenLayer = res.targetLayer || 'layer1';
          if (chosenLayer === 'layer6') {
            extrasState.glossaryQuery = query.trim();
            setLayer('layer6');
            return;
          }
          if (chosenLayer === 'layer7') {
            extrasState.arkibView = 'scholars';
            extrasState.arkibQuery = query.trim();
            setLayer('layer7');
            return;
          }
          if (res.layerLabel === 'Teks Arab' && state.langMode === 'melayu') {
            state.langMode = 'bilingual';
            localStorage.setItem('almuntalaq_lang_mode', 'bilingual');
            applyMuntalaqLangUi();
          }
          navigateTo(res.chIdx, res.subIdx || 0, chosenLayer);
        });
        searchResultsList.appendChild(item);
      });
    }

    searchOverlay.classList.add('open');
  }

  closeSearchBtn.addEventListener('click', () => {
    searchOverlay.classList.remove('open');
  });

  // 14. Mobile Drawer Toggle
  function toggleMobileNav(force) {
    state.mobileNavOpen = typeof force === 'boolean' ? force : !state.mobileNavOpen;
    appSidebar.classList.toggle('open-mobile', state.mobileNavOpen);
  }

  mobileMenuBtn.addEventListener('click', () => toggleMobileNav());

  // Close search when pressing ESC
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      searchOverlay.classList.remove('open');
      toggleMobileNav(false);
    }
  });

  // Brand & Footer Home buttons reset to frontpage
  const footerHomeBtn = document.getElementById('footerHomeBtn');
  if (footerHomeBtn) {
    footerHomeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      goHomeToFrontpage();
    });
  }
  const brandHomeEl = document.getElementById('brandHomeBtn');
  if (brandHomeEl) {
    brandHomeEl.style.cursor = 'pointer';
    brandHomeEl.addEventListener('click', (e) => {
      if (mobileMenuBtn && (e.target === mobileMenuBtn || mobileMenuBtn.contains(e.target))) return;
      goHomeToFrontpage();
    });
  }

  // ==========================================================================
  // ENJIN BACAAN ARAB FUSHA + MUTIARA HIKMAH DAKWAH (LAYER 3 LOGIC)
  // ==========================================================================
  function getVoiceScore(v) {
    const name = (v.name || '').toLowerCase();
    const lang = (v.lang || '').toLowerCase().replace('_', '-');
    const isOnline = /online|natural/.test(name);
    if (/hamed/.test(name) && isOnline) return 1;
    if (/zariyah|salma|shakir|bassel|hamdan|omar|layla/.test(name) && isOnline) return 2;
    if (isOnline) return 3;
    if (/maged|tarik|laila/.test(name)) return 4;
    if (/google/.test(name)) return 5;
    if (/hamed/.test(name)) return 6;
    if (/naayf|zariyah|salma|shakir/.test(name)) return 7;
    if (lang === 'ar-sa') return 8;
    return 9;
  }

  function getArabicVoices() {
    if (!('speechSynthesis' in window)) return [];
    return (window.speechSynthesis.getVoices() || [])
      .filter(v => {
        const lang = (v.lang || '').toLowerCase().replace('_', '-');
        const name = (v.name || '').toLowerCase();
        return lang.startsWith('ar') || /arabic|hamed|zariyah|shakir|naayf|tariq|salma/.test(name);
      })
      .sort((a, b) => getVoiceScore(a) - getVoiceScore(b));
  }

  function pickArabicVoice() {
    const list = getArabicVoices();
    if (!list.length) return null;
    if (state.arVoice) {
      const match = list.find(v => v.name === state.arVoice);
      if (match) return match;
    }
    return list[0];
  }

  function stripTtsHarakat(text) {
    return String(text || '').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
  }

  function isBasmalahText(text) {
    const plain = stripTtsHarakat(text).replace(/[^\u0621-\u064A\s]/g, '').trim();
    return plain === 'بسم الله الرحمن الرحيم' || plain === 'بسم الله الرحمان الرحيم';
  }

  function cleanTtsArabic(raw, isOnlineNeural = false) {
    let s = String(raw || '')
      .replace(/\u0640\u0670/g, 'ا')
      .replace(/\u0640\u0654/g, 'ئ')
      .replace(/\u0640\u0655/g, 'إ')
      .replace(/[\u0640\u0653\u06D6-\u06ED\u06DD﴿﴾۝«»*•\[\]()]/g, ' ')
      .replace(/\u0671/g, '\u0627')
      .replace(/إِلَ?\u0670ه/g, 'إِلَاه')
      .replace(/\u0649\u0670/g, '\u0649')
      .replace(/([\u064B-\u0650])\u0651/g, '\u0651$1')
      .replace(/\u0627\u0644\u0631\u0651\u064E\u062D\u0652\u0645\u064E?\u0670\u0646([\u064E\u064F\u0650]?)/g, isOnlineNeural ? 'الرَّحْمَن$1' : 'الرَّحْمَان$1')
      .replace(/\u064E?\u0670/g, '\u064E')
      .replace(/\u0627\u064B/g, '\u064B\u0627')
      .replace(/\.{2,}|…|—|–/g, '، ')
      .replace(/([،؛:؟!.])([^\s])/g, '$1 $2')
      .replace(/\s+/g, ' ')
      .trim();

    if (isBasmalahText(s)) {
      s = isOnlineNeural
        ? 'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمْ.'
        : 'بِسْمِ اللَّهِ الرَّحْمَانِ الرَّحِيمْ.';
    }

    if (!isOnlineNeural) {
      s = s
        .replace(/\u0629\u064B(?=\s+[\u0621-\u064A])/g, '\u062A\u064B\u0627')
        .replace(/\u0629([\u064E\u064F\u0650\u064C\u064D])(?=\s+[\u0621-\u064A])/g, '\u062A$1');
    }
    return s;
  }

  function splitSpeechChunks(text, isOnlineNeural = false) {
    const cleaned = cleanTtsArabic(text, isOnlineNeural);
    if (!cleaned) return [];
    const parts = cleaned.split(/(?<=[.!?؟،؛:])\s+/);
    const out = [];
    for (const p of parts) {
      if (p.length <= 155) {
        out.push(p);
      } else {
        let buf = '';
        for (const w of p.split(' ')) {
          if ((buf + ' ' + w).length > 150) {
            if (buf) out.push(buf.trim());
            buf = w;
          } else {
            buf = buf ? `${buf} ${w}` : w;
          }
        }
        if (buf) out.push(buf.trim());
      }
    }
    return out;
  }

  function clearHikmahPlaylistTimer() {
    if (hikmahPlaylist.timer) {
      clearTimeout(hikmahPlaylist.timer);
      hikmahPlaylist.timer = null;
    }
    if (arSubtopicPlaylist.timer) {
      clearTimeout(arSubtopicPlaylist.timer);
      arSubtopicPlaylist.timer = null;
    }
  }

  function getPlayableArParas() {
    const out = [];
    document.querySelectorAll('.muntalaq-ar-para-row[data-ar-idx]').forEach(row => {
      const idx = row.getAttribute('data-ar-idx');
      const text = row.getAttribute('data-ar-tts') || '';
      if (text.trim()) out.push({ id: idx, text });
    });
    return out;
  }

  function playArSubtopicPlaylistAt(pos) {
    if (!arSubtopicPlaylist.list.length) return;
    const bounded = Math.max(0, Math.min(pos, arSubtopicPlaylist.list.length - 1));
    arSubtopicPlaylist.index = bounded;
    const item = arSubtopicPlaylist.list[bounded];
    const row = document.querySelector(`.muntalaq-ar-para-row[data-ar-idx="${CSS.escape(String(item.id))}"]`);
    if (row) {
      try { row.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
    }
    speakArabicText(item.text, { type: 'para', id: String(item.id) }, () => {
      if (!arSubtopicPlaylist.active) return;
      const nxt = arSubtopicPlaylist.index + 1;
      if (nxt >= arSubtopicPlaylist.list.length) {
        arSubtopicPlaylist.active = false;
        syncHikmahAudioUI();
        showToast('Selesai membacakan semua perenggan Arab bahagian ini.');
        return;
      }
      clearHikmahPlaylistTimer();
      arSubtopicPlaylist.timer = setTimeout(() => {
        if (arSubtopicPlaylist.active) playArSubtopicPlaylistAt(nxt);
      }, 450);
    });
  }

  function syncHikmahAudioUI() {
    const sc = state.speakingScope;
    const featBtn = document.getElementById('btnSpeakFeaturedHikmah');
    if (featBtn) {
      const on = Boolean(sc && sc.type === 'featured');
      featBtn.classList.toggle('speaking', on);
      featBtn.innerHTML = on ? '<span>⏹</span><span>Henti Arab</span>' : '<span>🔊</span><span>Dengar Arab</span>';
    }
    const subBtn = document.getElementById('btnSpeakSubHikmah');
    if (subBtn) {
      const on = Boolean(sc && sc.type === 'subtopic');
      subBtn.classList.toggle('speaking', on);
      subBtn.textContent = on ? '⏹ Henti' : '🔊 Dengar Arab';
    }
    document.querySelectorAll('.muntalaq-ar-para-row[data-ar-idx]').forEach(row => {
      const aid = row.getAttribute('data-ar-idx');
      const on = Boolean(sc && sc.type === 'para' && String(sc.id) === String(aid));
      row.classList.toggle('is-speaking', on);
      const btn = row.querySelector('.btn-listen-ar-para');
      if (btn) {
        btn.classList.toggle('speaking', on);
        btn.innerHTML = on ? '<span>⏹</span><span>Henti</span>' : '<span>🔊</span><span>Dengar</span>';
      }
    });
    const playAllArBtn = document.getElementById('btnPlayAllArSubtopic');
    if (playAllArBtn) {
      const activeAr = arSubtopicPlaylist.active || Boolean(sc && sc.type === 'para');
      playAllArBtn.classList.toggle('speaking', activeAr);
      playAllArBtn.textContent = activeAr ? '⏹ Henti Bacaan' : '▶ Dengar Semua';
    }
    document.querySelectorAll('.hikmah-card[data-quote-id]').forEach(card => {
      const qid = card.getAttribute('data-quote-id');
      const on = Boolean(sc && sc.type === 'card' && String(sc.id) === String(qid));
      card.classList.toggle('is-speaking', on);
      const btn = card.querySelector('.btn-listen-card');
      if (btn) {
        btn.classList.toggle('speaking', on);
        btn.innerHTML = on ? '<span>⏹</span><span>Henti</span>' : '<span>🔊</span><span>Dengar</span>';
      }
    });

    const total = document.querySelectorAll('.hikmah-card[data-quote-id][data-has-ar="1"]').length;
    const playAllBtn = document.getElementById('btnPlayAllHikmah');
    const prevBtn = document.getElementById('btnPrevHikmahAudio');
    const nextBtn = document.getElementById('btnNextHikmahAudio');
    const statusEl = document.getElementById('hikmahAudioStatus');
    if (playAllBtn) {
      const active = hikmahPlaylist.active || Boolean(sc && sc.type === 'card');
      playAllBtn.classList.toggle('speaking', active);
      playAllBtn.textContent = active ? '⏹ Henti Bacaan' : `▶ Dengar Semua (${total})`;
    }
    if (prevBtn) prevBtn.disabled = !total;
    if (nextBtn) nextBtn.disabled = !total;
    if (statusEl) {
      if (hikmahPlaylist.active && hikmahPlaylist.list.length) {
        const cur = hikmahPlaylist.list[hikmahPlaylist.index];
        statusEl.textContent = `Sedang membaca #${hikmahPlaylist.index + 1}/${hikmahPlaylist.list.length} (Mutiara #${cur.id})`;
      } else if (sc && sc.type === 'card') {
        statusEl.textContent = `Sedang membaca Mutiara #${sc.id}`;
      } else {
        statusEl.textContent = `${total} mutiara Arab bertasykil sedia didengar`;
      }
    }
  }

  var R2_AUDIO_BASE = 'https://pub-b787df2470f24616a37ee7897414a45b.r2.dev/02-al-muntalaq';
  var r2AudioKeys = new Set();
  var ttsAudio = null;

  function getTtsAudio() {
    if (!ttsAudio) {
      ttsAudio = new Audio();
      ttsAudio.preload = 'auto';
    }
    return ttsAudio;
  }

  function audioHashKey(raw) {
    const s = String(raw || '').replace(/\s+/g, ' ').trim();
    let h1 = 0x811c9dc5;
    let h2 = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
    }
    return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
  }

  async function loadR2AudioManifest() {
    try {
      const resp = await fetch(`${R2_AUDIO_BASE}/manifest.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!resp.ok) return;
      const payload = await resp.json();
      if (payload && Array.isArray(payload.keys)) {
        r2AudioKeys = new Set(payload.keys);
        renderHikmahVoiceBar();
      }
    } catch (_) {}
  }

  function stopR2Audio() {
    if (!ttsAudio) return;
    ttsAudio.onended = null;
    ttsAudio.onerror = null;
    try {
      ttsAudio.pause();
      if (ttsAudio.getAttribute('src')) {
        ttsAudio.removeAttribute('src');
        ttsAudio.load();
      }
    } catch (_) {}
  }

  function stopArabicSpeech() {
    clearHikmahPlaylistTimer();
    hikmahPlaylist.active = false;
    arSubtopicPlaylist.active = false;
    state.ttsSessionId++;
    state.speakingScope = null;
    currentArabicUtterance = null;
    stopR2Audio();
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    syncHikmahAudioUI();
  }

  function speakArabicText(arText, scope, onDone = null) {
    const key = audioHashKey(arText);
    const hasR2 = Boolean(key && r2AudioKeys.has(key));
    if (!hasR2 && !('speechSynthesis' in window)) {
      showToast('Pelayar ini tidak menyokong bacaan suara Arab.');
      return;
    }
    const voice = pickArabicVoice();
    const synth = ('speechSynthesis' in window) ? window.speechSynthesis : null;
    const wasBusy = synth ? (synth.speaking || synth.pending) : false;
    clearHikmahPlaylistTimer();
    state.ttsSessionId++;
    stopR2Audio();
    if (synth) {
      try { synth.cancel(); } catch (_) {}
      try { if (synth.paused) synth.resume(); } catch (_) {}
    }

    const myId = state.ttsSessionId;
    if (hasR2) {
      state.speakingScope = scope;
      syncHikmahAudioUI();
      const audio = getTtsAudio();
      audio.src = `${R2_AUDIO_BASE}/${key}.mp3`;
      audio.playbackRate = state.ttsRate || 0.95;
      audio.onended = () => {
        if (myId === state.ttsSessionId) {
          state.speakingScope = null;
          syncHikmahAudioUI();
          if (typeof onDone === 'function') onDone();
        }
      };
      audio.onerror = () => {
        if (myId !== state.ttsSessionId) return;
        if (synth && getArabicVoices().length) {
          startSynth();
          return;
        }
        stopArabicSpeech();
        showToast('Gagal memuat audio Arab dari R2 — semak sambungan internet.');
      };
      const p = audio.play();
      if (p && typeof p.catch === 'function') p.catch(() => { if (audio.onerror) audio.onerror(); });
      return;
    }

    const startSynth = () => {
      if (!synth) { stopArabicSpeech(); return; }
      const isOnlineNeural = !!(voice && /online|natural/i.test(voice.name || ''));
      const chunks = splitSpeechChunks(arText, isOnlineNeural);
      if (!chunks.length) {
        state.speakingScope = null;
        syncHikmahAudioUI();
        return;
      }
      state.speakingScope = scope;
      syncHikmahAudioUI();

      let ci = 0;
      const next = () => {
        if (myId !== state.ttsSessionId || ci >= chunks.length) {
          currentArabicUtterance = null;
          if (myId === state.ttsSessionId) {
            state.speakingScope = null;
            syncHikmahAudioUI();
            if (typeof onDone === 'function') onDone();
          }
          return;
        }
        const chunkText = chunks[ci++];
        const u = new SpeechSynthesisUtterance(chunkText);
        currentArabicUtterance = u;
        if (voice) u.voice = voice;
        u.lang = (voice && voice.lang) ? voice.lang : 'ar-SA';
        u.rate = isBasmalahText(chunkText) ? Math.min(state.ttsRate, 0.88) : state.ttsRate;
        u.onend = next;
        u.onerror = e => {
          if (currentArabicUtterance === u) currentArabicUtterance = null;
          if (myId !== state.ttsSessionId) return;
          if (e && (e.error === 'canceled' || e.error === 'interrupted')) return;
          stopArabicSpeech();
          showToast('Suara Arab gagal dimainkan. Guna Chrome, Firefox atau Edge (elak Samsung/Mi Browser) & aktifkan pek Arabic di Tetapan TTS telefon.');
        };
        try { if (synth.paused) synth.resume(); } catch (_) {}
        synth.speak(u);
      };
      if (wasBusy) { setTimeout(next, 60); } else { next(); }
    };
    startSynth();
  }

  function getPlayableHikmahItems() {
    const out = [];
    document.querySelectorAll('.hikmah-card[data-quote-id][data-has-ar="1"]').forEach(card => {
      out.push({
        id: card.getAttribute('data-quote-id'),
        text: card.getAttribute('data-ar-text') || ''
      });
    });
    return out;
  }

  function playHikmahPlaylistAt(pos) {
    if (!hikmahPlaylist.list.length) return;
    const bounded = Math.max(0, Math.min(pos, hikmahPlaylist.list.length - 1));
    hikmahPlaylist.index = bounded;
    const item = hikmahPlaylist.list[bounded];
    const card = document.querySelector(`.hikmah-card[data-quote-id="${CSS.escape(String(item.id))}"]`);
    if (card) {
      try { card.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
    }
    speakArabicText(item.text, { type: 'card', id: String(item.id) }, () => {
      if (!hikmahPlaylist.active) return;
      const nxt = hikmahPlaylist.index + 1;
      if (nxt >= hikmahPlaylist.list.length) {
        hikmahPlaylist.active = false;
        syncHikmahAudioUI();
        showToast('Selesai membacakan semua mutiara hikmah pilihan.');
        return;
      }
      clearHikmahPlaylistTimer();
      hikmahPlaylist.timer = setTimeout(() => {
        if (hikmahPlaylist.active) playHikmahPlaylistAt(nxt);
      }, 650);
    });
  }

  function renderHikmahVoiceBar(barEl) {
    const bar = barEl || document.getElementById('hikmahVoiceBar');
    if (!bar) return;
    const hasR2 = r2AudioKeys.size > 0;
    if (!('speechSynthesis' in window) && !hasR2) {
      bar.style.display = 'none';
      return;
    }
    bar.style.display = 'flex';
    const voices = getArabicVoices();
    const chosen = pickArabicVoice();
    const total = getPlayableHikmahItems().length;
    const rateOpts = [0.85, 0.95, 1.1].map(r =>
      `<option value="${r}" ${state.ttsRate === r ? 'selected' : ''}>${r === 0.85 ? 'Perlahan' : r === 0.95 ? 'Biasa' : 'Pantas'} (${r}x)</option>`
    ).join('');
    const voiceHtml = (voices.length || hasR2)
      ? `<span>🎙️ <strong>Suara Arab:</strong></span>
         <select id="selMuntalaqArVoice" aria-label="Pilih suara Arab">${voices.length
           ? voices.map(v => {
               const lbl = v.name.replace(/Microsoft |Online \(Natural\) - /g, '');
               const sel = chosen && v.name === chosen.name ? 'selected' : '';
               return `<option value="${v.name.replace(/"/g, '&quot;')}" ${sel}>${lbl} (${v.lang})</option>`;
             }).join('')
           : `<option value="">Audio Awan R2 (Hamed ar-SA · ${r2AudioKeys.size} segmen)</option>`}</select>
         <select id="selMuntalaqArRate" aria-label="Kelajuan bacaan">${rateOpts}</select>`
      : '<span>ℹ️ Tip: Guna pelayar Chrome, Firefox atau Edge (elak Samsung/Mi Browser) &amp; aktifkan pek Arab di Tetapan TTS telefon.</span>';

    bar.innerHTML = `
      <div class="hikmah-voice-controls">
        <button type="button" class="hikmah-card-btn" id="btnPrevHikmahAudio" title="Mutiara sebelumnya">⏮</button>
        <button type="button" class="hikmah-card-btn" id="btnPlayAllHikmah" style="color:var(--gold-light);border-color:rgba(212,175,55,0.45);">▶ Dengar Semua (${total})</button>
        <button type="button" class="hikmah-card-btn" id="btnNextHikmahAudio" title="Mutiara seterusnya">⏭</button>
      </div>
      <span class="hikmah-audio-status" id="hikmahAudioStatus"></span>
      ${voiceHtml}
    `;

    document.getElementById('selMuntalaqArVoice')?.addEventListener('change', e => {
      state.arVoice = e.target.value;
      localStorage.setItem('almuntalaq_ar_voice', state.arVoice);
    });
    document.getElementById('selMuntalaqArRate')?.addEventListener('change', e => {
      state.ttsRate = Number(e.target.value) || 0.95;
      localStorage.setItem('almuntalaq_tts_rate', String(state.ttsRate));
      if (ttsAudio && !ttsAudio.paused) ttsAudio.playbackRate = state.ttsRate;
    });
    document.getElementById('btnPlayAllHikmah')?.addEventListener('click', () => {
      if (hikmahPlaylist.active || (state.speakingScope && state.speakingScope.type === 'card')) {
        stopArabicSpeech();
        return;
      }
      const list = getPlayableHikmahItems();
      if (!list.length) {
        showToast('Tiada teks Arab untuk dibacakan.');
        return;
      }
      hikmahPlaylist.list = list;
      hikmahPlaylist.active = true;
      playHikmahPlaylistAt(0);
    });
    document.getElementById('btnPrevHikmahAudio')?.addEventListener('click', () => {
      const list = getPlayableHikmahItems();
      if (!list.length) return;
      hikmahPlaylist.list = list;
      const pos = hikmahPlaylist.active ? Math.max(0, hikmahPlaylist.index - 1) : 0;
      hikmahPlaylist.active = true;
      playHikmahPlaylistAt(pos);
    });
    document.getElementById('btnNextHikmahAudio')?.addEventListener('click', () => {
      const list = getPlayableHikmahItems();
      if (!list.length) return;
      hikmahPlaylist.list = list;
      const pos = hikmahPlaylist.active ? Math.min(list.length - 1, hikmahPlaylist.index + 1) : 0;
      hikmahPlaylist.active = true;
      playHikmahPlaylistAt(pos);
    });
    syncHikmahAudioUI();
  }

  let currentFeaturedHikmahIndex = Math.floor(Math.random() * (allHikmahQuotes.length || 1));
  let activeHikmahCategory = 'all';
  let hikmahSearchQuery = '';

  function renderHikmahView(container) {
    if (!allHikmahQuotes || allHikmahQuotes.length === 0) {
      container.innerHTML = '<p class="text-muted" style="text-align:center; padding: 2rem;">Koleksi mutiara hikmah sedang dikemas kini.</p>';
      return;
    }

    const wrap = document.createElement('div');
    wrap.className = 'hikmah-container';

    // 1. Featured Hero Random Quote Card
    const heroCardEl = document.createElement('div');
    heroCardEl.className = 'hikmah-hero-card';
    heroCardEl.id = 'hikmahFeaturedCard';
    wrap.appendChild(heroCardEl);

    // 2. Toolbar (Search & Filter Chips)
    const toolbarEl = document.createElement('div');
    toolbarEl.className = 'hikmah-toolbar';
    toolbarEl.innerHTML = `
      <div class="hikmah-search-wrap">
        <span class="hikmah-search-icon">🔍</span>
        <input type="text" class="hikmah-search-input" id="hikmahSearchInput" placeholder="Cari kata hikmah, nama tokoh, dalil, atau bab..." value="${hikmahSearchQuery}">
      </div>
      <div class="hikmah-filter-chips" id="hikmahFilterChips">
        <button class="hikmah-chip-btn ${activeHikmahCategory === 'all' ? 'active' : ''}" data-cat="all">Semua (${allHikmahQuotes.length})</button>
        <button class="hikmah-chip-btn ${activeHikmahCategory === 'sahabat' ? 'active' : ''}" data-cat="sahabat">Sahabat & Khulafa' RA</button>
        <button class="hikmah-chip-btn ${activeHikmahCategory === 'banna' ? 'active' : ''}" data-cat="banna">Imam Hasan Al-Banna</button>
        <button class="hikmah-chip-btn ${activeHikmahCategory === 'qutb' ? 'active' : ''}" data-cat="qutb">Sayyid Quṭb</button>
        <button class="hikmah-chip-btn ${activeHikmahCategory === 'salaf' ? 'active' : ''}" data-cat="salaf">Aimmah & Ulama Salaf</button>
        <button class="hikmah-chip-btn ${activeHikmahCategory === 'syair' ? 'active' : ''}" data-cat="syair">Syair Perjuangan</button>
        <button class="hikmah-chip-btn ${activeHikmahCategory === 'hadis' ? 'active' : ''}" data-cat="hadis">Hadis & Athar</button>
        <button class="hikmah-chip-btn ${activeHikmahCategory === 'rasyid' ? 'active' : ''}" data-cat="rasyid">Syeikh al-Rāsyid</button>
      </div>
    `;
    wrap.appendChild(toolbarEl);

    // 2b. Arabic TTS Voice & Playlist Bar
    const voiceBarEl = document.createElement('div');
    voiceBarEl.className = 'hikmah-voice-bar';
    voiceBarEl.id = 'hikmahVoiceBar';
    wrap.appendChild(voiceBarEl);

    // 3. Grid List of Quotes
    const gridEl = document.createElement('div');
    gridEl.className = 'hikmah-grid';
    gridEl.id = 'hikmahGrid';
    wrap.appendChild(gridEl);

    container.appendChild(wrap);

    // Render Featured Quote, Grid, and Voice Bar
    updateFeaturedCard(heroCardEl);
    updateHikmahGrid(gridEl);
    renderHikmahVoiceBar(voiceBarEl);

    // Attach Search listener
    const searchInputEl = toolbarEl.querySelector('#hikmahSearchInput');
    searchInputEl.addEventListener('input', (e) => {
      hikmahSearchQuery = e.target.value.toLowerCase().trim();
      updateHikmahGrid(gridEl);
      renderHikmahVoiceBar(voiceBarEl);
    });

    // Attach Filter Chips listeners
    toolbarEl.querySelectorAll('.hikmah-chip-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        toolbarEl.querySelectorAll('.hikmah-chip-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeHikmahCategory = btn.getAttribute('data-cat');
        updateHikmahGrid(gridEl);
        renderHikmahVoiceBar(voiceBarEl);
      });
    });
  }

  function updateFeaturedCard(cardEl) {
    if (!cardEl) cardEl = document.getElementById('hikmahFeaturedCard');
    if (!cardEl) return;

    const item = allHikmahQuotes[currentFeaturedHikmahIndex] || allHikmahQuotes[0];

    cardEl.innerHTML = `
      <div class="hikmah-hero-header">
        <div class="hikmah-tag-group">
          <span class="hikmah-hero-badge">💎 MUTIARA HIKMAH PILIHAN</span>
          <span class="hikmah-speaker-pill">👤 ${item.speaker}</span>
        </div>
        <span style="font-size: 0.8rem; color: var(--gold-light); font-weight: 600;">#${currentFeaturedHikmahIndex + 1} daripada ${allHikmahQuotes.length}</span>
      </div>

      <div class="hikmah-hero-quote">
        ${formatHikmahQuote(item.quote)}
      </div>

      <div class="hikmah-hero-source">
        <span>📚 Sumber:</span>
        <strong>${item.chapterNumber} — ${item.chapterTitle}</strong>
      </div>

      <div class="hikmah-actions-row">
        ${(item.arabic || item.quote_ar) ? '<button type="button" class="hikmah-action-btn hikmah-btn-secondary" id="btnSpeakFeaturedHikmah"><span>🔊</span><span>Dengar Arab</span></button>' : ''}
        <button class="hikmah-action-btn hikmah-btn-primary" id="btnNextRandomHikmah">
          <span>🔄</span>
          <span>Jana Hikmah Lain (Rawak)</span>
        </button>
        <button class="hikmah-action-btn hikmah-btn-secondary" id="btnCopyFeaturedHikmah">
          <span>📋</span>
          <span>Salin Hikmah</span>
        </button>
        <button class="hikmah-action-btn hikmah-btn-emerald" id="btnReadChapterFeatured">
          <span>📖</span>
          <span>Buka Bab Lengkap</span>
        </button>
      </div>
    `;

    // Action button listeners
    const btnSpeakFeat = cardEl.querySelector('#btnSpeakFeaturedHikmah');
    const featAr = (item.arabic || item.quote_ar || '').trim();
    if (btnSpeakFeat && featAr) {
      btnSpeakFeat.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.speakingScope && state.speakingScope.type === 'featured') {
          stopArabicSpeech();
          return;
        }
        hikmahPlaylist.active = false;
        speakArabicText(featAr, { type: 'featured', id: String(item.id || currentFeaturedHikmahIndex) });
      });
    }

    const btnNext = cardEl.querySelector('#btnNextRandomHikmah');
    if (btnNext) {
      btnNext.addEventListener('click', () => {
        let nextIdx = Math.floor(Math.random() * allHikmahQuotes.length);
        if (nextIdx === currentFeaturedHikmahIndex && allHikmahQuotes.length > 1) {
          nextIdx = (nextIdx + 1) % allHikmahQuotes.length;
        }
        currentFeaturedHikmahIndex = nextIdx;
        updateFeaturedCard(cardEl);
      });
    }

    const btnCopy = cardEl.querySelector('#btnCopyFeaturedHikmah');
    if (btnCopy) {
      btnCopy.addEventListener('click', () => {
        copyHikmahToClipboard(item);
      });
    }

    const btnRead = cardEl.querySelector('#btnReadChapterFeatured');
    if (btnRead) {
      btnRead.addEventListener('click', () => {
        navigateTo(item.chapterIndex);
        setLayer('layer1');
      });
    }
  }

  function filterHikmahQuotes() {
    return allHikmahQuotes.filter(item => {
      // 1. Search query match
      if (hikmahSearchQuery) {
        const textToSearch = `${item.speaker} ${item.quote} ${item.chapterNumber} ${item.chapterTitle}`.toLowerCase();
        if (!textToSearch.includes(hikmahSearchQuery)) {
          return false;
        }
      }

      // 2. Category match
      if (activeHikmahCategory === 'sahabat') {
        return item.category === 'sahabat' || item.speaker.toLowerCase().includes('ra');
      } else if (activeHikmahCategory === 'banna') {
        return item.speaker.toLowerCase().includes('banna');
      } else if (activeHikmahCategory === 'qutb') {
        return item.speaker.toLowerCase().includes('qutb');
      } else if (activeHikmahCategory === 'salaf') {
        return item.category === 'salaf' || item.category === 'ulama';
      } else if (activeHikmahCategory === 'syair') {
        return item.category === 'syair';
      } else if (activeHikmahCategory === 'hadis') {
        return item.category === 'hadis';
      } else if (activeHikmahCategory === 'rasyid') {
        return item.speaker.toLowerCase().includes('rasyid');
      }

      return true; // 'all'
    });
  }

  function updateHikmahGrid(gridEl) {
    if (!gridEl) gridEl = document.getElementById('hikmahGrid');
    if (!gridEl) return;

    const filtered = filterHikmahQuotes();
    gridEl.innerHTML = '';

    if (filtered.length === 0) {
      gridEl.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 3rem 1rem; color: var(--text-muted);">
          <div style="font-size: 2.2rem; margin-bottom: 0.5rem;">🔍</div>
          <p style="font-weight: 600; color: var(--gold-light);">Tiada kata hikmah ditemui bagi carian ini</p>
          <small>Sila cuba kata kunci lain atau pilih tab 'Semua'.</small>
        </div>
      `;
      syncHikmahAudioUI();
      return;
    }

    filtered.forEach(item => {
      const card = document.createElement('div');
      card.className = 'hikmah-card';
      const quoteId = String(item.id || '');
      const arRaw = (item.arabic || item.quote_ar || '').trim();
      card.setAttribute('data-quote-id', quoteId);
      card.setAttribute('data-has-ar', arRaw ? '1' : '0');
      if (arRaw) card.setAttribute('data-ar-text', arRaw);

      card.innerHTML = `
        <div>
          <div class="hikmah-card-top">
            <span class="hikmah-card-speaker">👤 ${item.speaker}</span>
            <span class="hikmah-card-index">#${item.id}</span>
          </div>
          <div class="hikmah-card-body">
            ${formatHikmahQuote(item.quote)}
          </div>
        </div>
        <div class="hikmah-card-footer">
          <span class="hikmah-card-chapter" title="Buka bab ini">${item.chapterNumber}</span>
          <div class="hikmah-card-actions">
            ${arRaw ? '<button type="button" class="hikmah-card-btn btn-listen-card" title="Dengar bacaan teks Arab Fusha"><span>🔊</span><span>Dengar</span></button>' : ''}
            <button type="button" class="hikmah-card-btn btn-copy-card" title="Salin kata hikmah ini">
              <span>📋</span>
              <span>Salin</span>
            </button>
            <button type="button" class="hikmah-card-btn btn-read-card" title="Buka bab lengkap">
              <span>📖</span>
              <span>Bab</span>
            </button>
          </div>
        </div>
      `;

      // Listen listener (Arabic TTS)
      const listenBtn = card.querySelector('.btn-listen-card');
      if (listenBtn && arRaw) {
        listenBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (state.speakingScope && state.speakingScope.type === 'card' && String(state.speakingScope.id) === quoteId) {
            stopArabicSpeech();
            return;
          }
          hikmahPlaylist.active = false;
          speakArabicText(arRaw, { type: 'card', id: quoteId });
        });
      }

      // Copy listener
      card.querySelector('.btn-copy-card').addEventListener('click', () => {
        copyHikmahToClipboard(item);
      });

      // Read Chapter listener
      card.querySelector('.btn-read-card').addEventListener('click', () => {
        navigateTo(item.chapterIndex);
        setLayer('layer1');
      });

      card.querySelector('.hikmah-card-chapter').addEventListener('click', () => {
        navigateTo(item.chapterIndex);
        setLayer('layer1');
      });

      gridEl.appendChild(card);
    });
    syncHikmahAudioUI();
  }

  function formatHikmahQuote(text) {
    if (!text) return '';
    let formatted = text;

    // Bersihkan sebarang aksara sesat '>' atau '&gt;' di permulaan baris
    formatted = formatted.replace(/^[ \t]*(?:>|&gt;)[ \t]*/gm, '');

    // 1. Sorot teks Arab « ... » dengan jajaran RTL & Amiri Gold sempurna
    // Gunakan [\s\S]*? agar dapat memadankan bait syair berbilang baris
    formatted = formatted.replace(/«\s*([\s\S]*?)\s*»/g, (match, p1) => {
      const rawLines = p1.split('\n')
        .map(l => l.replace(/^[ \t]*(?:>|&gt;)[ \t]*/, '').trim())
        .filter(Boolean);

      const arCount = (p1.match(/[\u0600-\u06FF]/g) || []).length;
      const latCount = (p1.match(/[a-zA-Z]/g) || []).length;

      if (arCount > 0 && arCount >= latCount) {
        if (rawLines.length > 1) {
          const linesHtml = rawLines
            .map(line => `<div class="ar-verse-line" dir="rtl" style="direction: rtl !important; text-align: right !important;">${line}</div>`)
            .join('');
          return `<div class="ar-quote ar-poem-quote" dir="rtl" style="direction: rtl !important; text-align: right !important;">${linesHtml}</div>`;
        } else {
          return `<div class="ar-quote" dir="rtl" style="direction: rtl !important; text-align: right !important;">${rawLines[0] || p1}</div>`;
        }
      }
      return `« ${p1} »`;
    });

    // 2. Terjemahan petikan Melayu: “...” atau "“...”"
    formatted = formatted.replace(/(?:^|\n)\s*["“]\s*“?([\s\S]*?)”\s*["”]?\s*(?=\n|$)/g, (m, p1) => {
      return `<div class="hikmah-trans-text">“${p1.trim()}”</div>`;
    });
    // Fallback untuk sebarang baki “...”
    formatted = formatted.replace(/“\s*([\s\S]*?)\s*”/g, '<div class="hikmah-trans-text">“$1”</div>');

    // 3. Panggilan Fiqh Tarbawi Haraki / Fiqh Haraki
    formatted = formatted.replace(/⚔️\s*(?:<em>)?\s*(?:Fiqh Tarbawi Haraki|Fiqh Haraki):\s*(?:<\/em>)?\s*([\s\S]*)$/i, (m, p1) => {
      return `<div class="hikmah-fiqh-box"><span class="hikmah-fiqh-badge">⚔️ Fiqh Haraki</span><div class="hikmah-fiqh-text">${p1.trim()}</div></div>`;
    });

    // 4. Penyelarasan baris baharu
    formatted = formatted.replace(/\n\n/g, '<div style="margin-top: 0.65rem;"></div>');
    return formatted;
  }

  function copyHikmahToClipboard(item) {
    const textToCopy = `💎 ${allHikmahQuotes.length} MUTIARA KATA\n(Hadis Nabi SAW + Tokoh & Pejuang)\n` +
      `👤 ${item.speaker}\n` +
      `━━━━━━━━━━━━━━━━━━━\n\n` +
      `"${item.quote}"\n\n` +
      `📚 Sumber: ${item.chapterNumber} - ${item.chapterTitle}\n` +
      `🌟 Kitab Al-Muntalaq — Syeikh Muhammad Ahmad al-Rasyid\n` +
      `🌐 https://al-muntalaq-dakwah.netlify.app/?v=2`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(textToCopy).then(() => {
        showToast('Kata hikmah berjaya disalin! Sedia untuk dikongsi 💎');
      }).catch(() => {
        fallbackCopyText(textToCopy);
      });
    } else {
      fallbackCopyText(textToCopy);
    }
  }

  function fallbackCopyText(text) {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-9999px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      document.execCommand('copy');
      showToast('Kata hikmah berjaya disalin! Sedia untuk dikongsi 💎');
    } catch (err) {
      showToast('Gagal menyalin teks');
    }
    document.body.removeChild(textArea);
  }

  // Toast Helper
  let toastTimer = null;
  
  // Helper to format text with proper Italic for Latin book titles, keeping Arabic upright
  function formatSmartItalicHtml(str) {
    if (!str) return '';
    return str.replace(/\*(.*?)\*/g, (match, p1) => {
      const arCount = (p1.match(/[\u0600-\u06FF]/g) || []).length;
      const latinCount = (p1.match(/[a-zA-Z]/g) || []).length;
      if (arCount > 0 && arCount >= latinCount) {
        return `<span class="arabic-ref-title" dir="rtl" style="font-style: normal !important; transform: none !important; font-family: 'Amiri', serif;">${p1}</span>`;
      }
      return `<em class="book-ref-title">${p1}</em>`;
    });
  }

  // Helper to format Footnote text with proper Italic book titles and bold
  function formatFootnoteBody(text) {
    if (!text) return '';
    const bolded = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    return formatSmartItalicHtml(bolded);
  }

  function showToast(msg) {
    if (!toast || !toastMsg) return;
    toastMsg.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2800);
  }

  if ('speechSynthesis' in window) {
    window.speechSynthesis.addEventListener('voiceschanged', () => {
      if (state.layer === 'layer3') renderHikmahVoiceBar();
    });
  }

  // =========================================================================
  // ENJIN KUIZ INTERAKTIF 5 JENIS (SEIMBANG + SKEMA JAWAPAN TERKUNCI)
  // =========================================================================
  function saveQuizState() {
    try { localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(quizState)); } catch (e) {}
  }

  function escapeQuizHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getQuizGroups() { return Array.isArray(window.ALMUNTALAQ_QUIZ_GROUPS) ? window.ALMUNTALAQ_QUIZ_GROUPS : []; }
  function getAllQuizItems() { return Array.isArray(window.ALMUNTALAQ_QUIZ) ? window.ALMUNTALAQ_QUIZ : []; }

  function getGroupItemsWithIndex(groupId) {
    const all = getAllQuizItems();
    const out = [];
    for (let i = 0; i < all.length; i++) {
      if (all[i].groupId === groupId) out.push({ item: all[i], idx: i });
    }
    return out;
  }

  function getGroupStats(groupId) {
    const list = getGroupItemsWithIndex(groupId);
    let answered = 0, correct = 0;
    list.forEach(({ idx }) => {
      if (Object.prototype.hasOwnProperty.call(quizState.answers, idx)) {
        answered++;
        if (quizState.answers[idx]) correct++;
      }
    });
    return { total: list.length, answered, correct };
  }

  function getOverallStats() {
    const all = getAllQuizItems();
    let answered = 0, correct = 0;
    for (let i = 0; i < all.length; i++) {
      if (Object.prototype.hasOwnProperty.call(quizState.answers, i)) {
        answered++;
        if (quizState.answers[i]) correct++;
      }
    }
    const pct = all.length ? Math.round((correct / all.length) * 100) : 0;
    return { total: all.length, answered, correct, pct };
  }

  function openQuizLockModal(answered, total) {
    const modal = document.getElementById('quizLockModal');
    const prog = document.getElementById('quizLockProgress');
    if (prog) prog.textContent = `${answered} / ${total} soalan dijawab`;
    if (modal) {
      modal.style.display = 'flex';
      modal.classList.add('show');
    }
  }

  function closeQuizLockModal() {
    const modal = document.getElementById('quizLockModal');
    if (modal) {
      modal.classList.remove('show');
      modal.style.display = 'none';
    }
  }

  const quizLockCloseBtn = document.getElementById('quizLockCloseBtn');
  const quizLockModalEl = document.getElementById('quizLockModal');
  if (quizLockCloseBtn) quizLockCloseBtn.addEventListener('click', closeQuizLockModal);
  if (quizLockModalEl) quizLockModalEl.addEventListener('click', (e) => {
    if (e.target === quizLockModalEl) closeQuizLockModal();
  });

  const TRANSLIT_CONSONANTS = [
    ['ا / أ / إ', '— (awal) / ’', 'Aḥmad, Islām, al-Qur’ān, al-a‘lā'],
    ['ب', 'b', 'bāb, bay‘ah, al-Bannā'],
    ['ت', 't', 'tarbiyah, al-tahdhīb, tawḥīd'],
    ['ث', 'th', 'al-Thawrī, thawābit, ḥadīth'],
    ['ج', 'j', 'jihād, al-Jawzī, jamā‘ī'],
    ['ح', 'ḥ', 'al-ḥaqq, ḥarakī, Muḥammad'],
    ['خ', 'kh', 'khātimah, al-khāṭir, akhlāq'],
    ['د', 'd', 'da‘wah, al-dīn, mad‘ū'],
    ['ذ', 'dh', 'dhikr, al-tahdhīb, al-nadhīr'],
    ['ر', 'r', 'al-Rāsyid, al-Rāfi‘ī, rasā’il'],
    ['ز', 'z', 'al-zuhd, zamān, zakāh'],
    ['س', 's', 'al-sa‘ādah, siyāsah, sakīnah'],
    ['ش', 'sy', 'al-syahīd, syarī‘ah, syūrā'],
    ['ص', 'ṣ', 'ṣabr, maṣlaḥah, ikhlāṣ'],
    ['ض', 'ḍ', 'al-Qaraḍāwī, al-Fuḍayl, farḍ'],
    ['ط', 'ṭ', 'al-munṭalaq, ṭā‘ah, al-khāṭir'],
    ['ظ', 'ẓ', 'niẓām, ẓāhir, muḥāfaẓah'],
    ['ع', '‘', 'al-da‘wah, jamā‘ī, al-‘Asqalānī'],
    ['غ', 'gh', 'al-Ghazālī, ghuluw, ghāyah'],
    ['ف', 'f', 'al-fatāwā, fiqh, futūr'],
    ['ق', 'q', 'al-Qayyim, al-qalam, al-Qur’ān'],
    ['ك', 'k', 'kitāb, al-Kailānī, al-Kubrā'],
    ['ل', 'l', 'li-llāh, al-‘adl, al-lughah'],
    ['م', 'm', 'al-munṭalaq, al-Mawdūdī, majmū‘āt'],
    ['ن', 'n', 'al-nūr, nafs, al-naṣr'],
    ['هـ', 'h', 'himmah, hidāyah, hijrah'],
    ['و', 'w', 'waḥy, watan, wafā’'],
    ['ي', 'y', 'islāmiyyah, yaqīn, al-Kailānī'],
    ['ة', 'h / t', 'islāmiyyah (waqaf) · majmū‘at al-rasā’il (iḍāfah)'],
    ['ء', '’', 'al-Qur’ān, rasā’il, ‘ulamā’'],
  ];

  function renderTranslitModal() {
    const body = document.getElementById('translitModalBody');
    if (!body) return;
    const half = Math.ceil(TRANSLIT_CONSONANTS.length / 2);
    const renderRows = (rows) => rows.map(([ar, rumi, ex]) => `
      <tr>
        <td class="translit-ar-glyph" dir="rtl" lang="ar">${escapeQuizHtml(ar)}</td>
        <td><span class="translit-rumi-code">${escapeQuizHtml(rumi)}</span></td>
        <td><em>${escapeQuizHtml(ex)}</em></td>
      </tr>
    `).join('');
    body.innerHTML = `
      <div class="translit-intro">
        <h2>Piawaian Transliterasi Arab–Rumi <em>Al-Munṭalaq</em></h2>
        <div class="translit-intro-p">Aplikasi ini menggunakan sistem transliterasi ilmiah <strong>Akademik Nusantara / JAKIM–DBP</strong> (berasaskan jadual Library of Congress dengan penyesuaian konsonan Melayu seperti <strong>sy</strong> bagi <em>ش</em>), agar bacaan istilah landasan dakwah, tokoh ulama dan kitab rujukan kekal tepat serta seragam.</div>
      </div>
      <div>
        <h3 class="translit-section-title">1. Jadual Padanan Konsonan Arab – Rumi (30 Huruf &amp; Tanda)</h3>
        <div class="translit-two-col">
          <div class="translit-table-wrap"><table class="translit-table"><thead><tr><th>Huruf</th><th>Rumi</th><th>Contoh dalam Aplikasi</th></tr></thead><tbody>${renderRows(TRANSLIT_CONSONANTS.slice(0, half))}</tbody></table></div>
          <div class="translit-table-wrap"><table class="translit-table"><thead><tr><th>Huruf</th><th>Rumi</th><th>Contoh dalam Aplikasi</th></tr></thead><tbody>${renderRows(TRANSLIT_CONSONANTS.slice(half))}</tbody></table></div>
        </div>
      </div>
      <div>
        <h3 class="translit-section-title">2. Vokal Pendek, Vokal Panjang (Mad), Diftong &amp; Syaddah</h3>
        <div class="translit-table-wrap">
          <table class="translit-table">
            <thead><tr><th>Kategori</th><th>Tanda / Gabungan</th><th>Padanan Rumi</th><th>Contoh Penggunaan</th></tr></thead>
            <tbody>
              <tr><td>Vokal Pendek</td><td><span class="translit-ar-glyph" dir="rtl" lang="ar">فَتْحَة · كَسْرَة · ضَمَّة</span></td><td><span class="translit-rumi-code">a · i · u</span></td><td><em>munṭalaq, fiqh, futūr</em></td></tr>
              <tr><td>Vokal Panjang (Mad)</td><td><span class="translit-ar-glyph" dir="rtl" lang="ar">ا / ى · ي · و</span></td><td><span class="translit-rumi-code">ā · ī · ū</span></td><td><em>al-fatāwā, al-syahīd, al-muslimūn</em></td></tr>
              <tr><td>Diftong</td><td><span class="translit-ar-glyph" dir="rtl" lang="ar">ـَوْ · ـَيْ</span></td><td><span class="translit-rumi-code">aw · ay</span></td><td><em>al-Mawdūdī, bay‘ah, al-Qayyim</em></td></tr>
              <tr><td>Syaddah / Tasydīd</td><td>Huruf berganda</td><td><span class="translit-rumi-code">qq, yy, -iyy / -iyyah</span></td><td><em>al-ḥaqq, al-Qayyim, islāmiyyah</em></td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <div>
        <h3 class="translit-section-title">3. Kaedah Penulisan &amp; Penyelarasan Bahasa Melayu</h3>
        <ul class="translit-rules-list">
          <li><strong>Kata Sandang (<em>Alif-Lām</em> / الـ):</strong> Ditulis secara seragam dengan <strong>al-</strong> tanpa asimilasi syamsiah demi menjaga akar kata Arab (cth: <em>al-Da‘wah</em>, <em>al-Tarbiyah</em>, <em>al-Syahīd</em>, <em>al-Sa‘ādah</em>).</li>
          <li><strong>Pembezaan <em>‘Ayn</em> (‘) dan <em>Hamzah</em> (’):</strong> Konsonan <strong>ع</strong> diwakili koma terbalik membuka (<strong>‘</strong>, cth: <em>jamā‘ī</em>, <em>mad‘ū</em>, <em>al-Rāfi‘ī</em>), manakala hamzah tengah/akhir <strong>ء</strong> diwakili apostrof menutup (<strong>’</strong>, cth: <em>al-Qur’ān</em>, <em>rasā’il</em>).</li>
          <li><strong>Kata Pinjaman DBP vs Istilah Teknikal:</strong> Kata serapan baku DBP dikekalkan selesa dibaca dalam prosa Melayu (<em>al-Quran, hadis, solat, jihad, dakwah, tarbiah</em>), manakala judul, nama tokoh dan istilah khusus Arab menggunakan transliterasi penuh.</li>
        </ul>
      </div>
    `;
  }

  window.openTranslitModal = function () {
    renderTranslitModal();
    const modal = document.getElementById('translitModal');
    if (modal) {
      modal.style.display = 'flex';
      modal.classList.add('show');
      document.body.style.overflow = 'hidden';
    }
  };

  window.closeTranslitModal = function () {
    const modal = document.getElementById('translitModal');
    if (modal) {
      modal.classList.remove('show');
      modal.style.display = 'none';
      document.body.style.overflow = '';
    }
  };

  const translitModalEl = document.getElementById('translitModal');
  if (translitModalEl) {
    translitModalEl.addEventListener('click', (e) => {
      if (e.target === translitModalEl) window.closeTranslitModal();
    });
  }

  function typeLabel(t) {
    if (t === 'single') return '1. MCQ Jawapan Tunggal';
    if (t === 'multi') return '2. MCQ Multi Jawapan';
    if (t === 'match') return '3. Padanan A - B';
    if (t === 'tf') return '4. Betul / Salah';
    if (t === 'fill') return '5. Isi Tempat Kosong';
    return 'Soalan';
  }

  function formatOfficialAnswer(q) {
    if (q.type === 'single') return q.opts[q.ans] || '';
    if (q.type === 'multi') return (q.ans || []).map(i => q.opts[i]).filter(Boolean).join('; ');
    if (q.type === 'tf') return q.ans ? 'BETUL' : 'SALAH';
    if (q.type === 'match') return (q.pairs || []).map(p => `${p.a} -> ${p.b}`).join(' | ');
    if (q.type === 'fill') return (q.blanks || []).map((b, i) => `[${i + 1}] ${b.opts[b.ans]}`).join('; ');
    return '';
  }

  function buildSchemaBoxHtml(groupId) {
    const list = getGroupItemsWithIndex(groupId);
    let rows = '';
    list.forEach(({ item }, n) => {
      rows += `<div class="quiz-schema-row"><strong>S${n + 1} (${escapeQuizHtml(item.topic || typeLabel(item.type))}):</strong> ${escapeQuizHtml(formatOfficialAnswer(item))}<div style="opacity:0.88;margin-top:2px;">Huraian: ${escapeQuizHtml(item.exp || '')}</div></div>`;
    });
    return `<div class="quiz-schema-box" id="quizSchemaBox"><div class="quiz-schema-title">🔓 Skema Jawapan Rasmi Bahagian Ini (${list.length} Soalan)</div>${rows}</div>`;
  }

  function renderQuizCardsInto(containerEl, groupId, rerenderFn) {
    const list = getGroupItemsWithIndex(groupId);
    const matchTemp = {};

    list.forEach(({ item: q, idx }, n) => {
      const card = document.createElement('div');
      card.className = 'quiz-card';
      card.setAttribute('data-qidx', String(idx));

      const isDone = Object.prototype.hasOwnProperty.call(quizState.answers, idx);
      const isOk = !!quizState.answers[idx];
      const userResp = quizState.responses[idx];

      let bodyHtml = `<div class="quiz-card-head"><span class="quiz-num-badge">Soalan ${n + 1}</span><span class="quiz-type-badge">${typeLabel(q.type)}</span></div>`;
      if (q.topic) bodyHtml += `<div class="quiz-topic-label">${escapeQuizHtml(q.topic)}</div>`;
      if (q.type !== 'fill') bodyHtml += `<div class="quiz-q-text">${escapeQuizHtml(q.q)}</div>`;

      if (q.type === 'single') {
        bodyHtml += '<div class="quiz-opts">';
        q.opts.forEach((opt, oi) => {
          let cls = 'quiz-opt-btn';
          if (isDone) {
            if (oi === q.ans) cls += ' correct';
            else if (userResp === oi) cls += ' wrong';
          }
          bodyHtml += `<button type="button" class="${cls}" data-action="single" data-opt="${oi}" ${isDone ? 'disabled' : ''}>${String.fromCharCode(65 + oi)}. ${escapeQuizHtml(opt)}</button>`;
        });
        bodyHtml += '</div>';
      } else if (q.type === 'tf') {
        bodyHtml += `<div class="quiz-tf-row">`;
        [{ val: true, label: 'BETUL' }, { val: false, label: 'SALAH' }].forEach(opt => {
          let cls = 'quiz-tf-btn';
          if (isDone) {
            if (opt.val === q.ans) cls += ' correct';
            else if (userResp === opt.val) cls += ' wrong';
          }
          bodyHtml += `<button type="button" class="${cls}" data-action="tf" data-val="${opt.val}" ${isDone ? 'disabled' : ''}>${opt.label}</button>`;
        });
        bodyHtml += `</div>`;
      } else if (q.type === 'multi') {
        const picked = Array.isArray(userResp) ? userResp : [];
        bodyHtml += '<div class="quiz-opts">';
        q.opts.forEach((opt, oi) => {
          let cls = 'quiz-multi-item';
          const chk = picked.includes(oi) ? 'checked' : '';
          if (isDone) {
            if (q.ans.includes(oi)) cls += ' correct';
            else if (picked.includes(oi)) cls += ' wrong';
          }
          bodyHtml += `<label class="${cls}"><input type="checkbox" value="${oi}" ${chk} ${isDone ? 'disabled' : ''}> <span>${escapeQuizHtml(opt)}</span></label>`;
        });
        bodyHtml += '</div>';
        if (!isDone) {
          bodyHtml += `<div style="margin-top:0.65rem;"><button type="button" class="fq-btn primary" data-action="check-multi">✓ Semak Pilihan</button></div>`;
        }
      } else if (q.type === 'fill') {
        const savedVals = Array.isArray(userResp) ? userResp : [];
        const rawTpl = Array.isArray(q.parts) ? q.parts.join(' ') : String(q.template || q.q || '');
        const parts = rawTpl.split(/(\[\d+\]|\{\d+\})/);
        let fillHtml = '';
        if (q.q && Array.isArray(q.parts)) {
          fillHtml += `<div class="quiz-q-text" style="margin-bottom:0.45rem;">${escapeQuizHtml(q.q)}</div>`;
        }
        parts.forEach(part => {
          const m = /^[\[{](\d+)[\]}]$/.exec(part);
          if (m) {
            const bi = parseInt(m[1], 10);
            const blank = (q.blanks || [])[bi];
            if (blank) {
              let selCls = 'quiz-fill-select';
              if (isDone) {
                selCls += (savedVals[bi] === blank.ans) ? ' correct' : ' wrong';
              }
              fillHtml += `<select class="${selCls}" data-blank="${bi}" ${isDone ? 'disabled' : ''}><option value="">-- pilih --</option>`;
              blank.opts.forEach((o, oi) => {
                const selectedAttr = (isDone && savedVals[bi] === oi) ? 'selected' : '';
                fillHtml += `<option value="${oi}" ${selectedAttr}>${escapeQuizHtml(o)}</option>`;
              });
              fillHtml += `</select>`;
            }
          } else {
            fillHtml += escapeQuizHtml(part);
          }
        });
        bodyHtml += `<div class="quiz-fill-wrap">${fillHtml}</div>`;
        if (!isDone) {
          bodyHtml += `<button type="button" class="fq-btn primary" data-action="check-fill">✓ Semak Isian</button>`;
        }
      } else if (q.type === 'match') {
        const pairs = q.pairs || [];
        const bIndices = pairs.map((_, bi) => bi);
        const rotatedB = bIndices.map((_, k) => (k + 1) % bIndices.length);
        const solvedMap = (userResp && typeof userResp === 'object') ? userResp : {};
        matchTemp[idx] = { selA: null, pairsMap: Object.assign({}, solvedMap) };

        let colA = `<div class="quiz-match-col-title">Kotak A (Konsep / Premis)</div>`;
        pairs.forEach((p, ai) => {
          const paired = Object.prototype.hasOwnProperty.call(solvedMap, ai);
          colA += `<button type="button" class="quiz-match-chip ${isDone || paired ? 'matched' : ''}" data-match-side="A" data-ai="${ai}" ${isDone || paired ? 'disabled' : ''}>${ai + 1}. ${escapeQuizHtml(p.a)}</button>`;
        });

        let colB = `<div class="quiz-match-col-title">Kotak B (Padanan Tepat)</div>`;
        const usedBs = new Set(Object.values(solvedMap));
        rotatedB.forEach((bi) => {
          const pairedB = isDone || usedBs.has(bi);
          colB += `<button type="button" class="quiz-match-chip ${pairedB ? 'matched' : ''}" draggable="${!pairedB}" data-match-side="B" data-bi="${bi}" ${pairedB ? 'disabled' : ''}>${escapeQuizHtml(pairs[bi].b)}</button>`;
        });
        bodyHtml += `<div class="quiz-match-grid"><div>${colA}</div><div>${colB}</div></div>`;
      }

      const expCls = isDone ? (isOk ? 'quiz-exp show ok' : 'quiz-exp show err') : 'quiz-exp';
      const expPrefix = isDone ? (isOk ? '✅ Tepat! ' : '❌ Kurang tepat. ') : '';
      bodyHtml += `<div class="${expCls}">${isDone ? expPrefix + escapeQuizHtml(q.exp || '') : ''}</div>`;

      card.innerHTML = bodyHtml;

      if (!isDone) {
        if (q.type === 'single') {
          card.querySelectorAll('[data-action="single"]').forEach(btn => {
            btn.addEventListener('click', () => {
              const keepY = window.scrollY;
              const oi = parseInt(btn.getAttribute('data-opt'), 10);
              quizState.responses[idx] = oi;
              quizState.answers[idx] = (oi === q.ans);
              saveQuizState();
              rerenderFn();
              requestAnimationFrame(() => window.scrollTo(0, keepY));
            });
          });
        } else if (q.type === 'tf') {
          card.querySelectorAll('[data-action="tf"]').forEach(btn => {
            btn.addEventListener('click', () => {
              const keepY = window.scrollY;
              const val = (btn.getAttribute('data-val') === 'true');
              quizState.responses[idx] = val;
              quizState.answers[idx] = (val === q.ans);
              saveQuizState();
              rerenderFn();
              requestAnimationFrame(() => window.scrollTo(0, keepY));
            });
          });
        } else if (q.type === 'multi') {
          const checkBtn = card.querySelector('[data-action="check-multi"]');
          if (checkBtn) {
            checkBtn.addEventListener('click', () => {
              const checked = Array.from(card.querySelectorAll('input[type="checkbox"]:checked')).map(i => parseInt(i.value, 10)).sort((a, b) => a - b);
              if (checked.length === 0) {
                showToast('Sila tandakan sekurang-kurangnya satu jawapan sebelum menyemak.');
                return;
              }
              const keepY = window.scrollY;
              const ansSorted = (q.ans || []).slice().sort((a, b) => a - b);
              const ok = checked.length === ansSorted.length && checked.every((v, k) => v === ansSorted[k]);
              quizState.responses[idx] = checked;
              quizState.answers[idx] = ok;
              saveQuizState();
              rerenderFn();
              requestAnimationFrame(() => window.scrollTo(0, keepY));
            });
          }
        } else if (q.type === 'fill') {
          const checkFillBtn = card.querySelector('[data-action="check-fill"]');
          if (checkFillBtn) {
            checkFillBtn.addEventListener('click', () => {
              const selects = Array.from(card.querySelectorAll('select.quiz-fill-select'));
              const chosen = selects.map(s => s.value === '' ? -1 : parseInt(s.value, 10));
              if (chosen.some(v => v < 0)) {
                showToast('Sila lengkapkan semua tempat kosong sebelum menyemak.');
                return;
              }
              const keepY = window.scrollY;
              const ok = (q.blanks || []).every((b, bi) => chosen[bi] === b.ans);
              quizState.responses[idx] = chosen;
              quizState.answers[idx] = ok;
              saveQuizState();
              rerenderFn();
              requestAnimationFrame(() => window.scrollTo(0, keepY));
            });
          }
        } else if (q.type === 'match') {
          const pairs = q.pairs || [];
          const handlePairAttempt = (ai, bi, btnA, btnB) => {
            if (ai === bi) {
              matchTemp[idx].pairsMap[ai] = bi;
              matchTemp[idx].selA = null;
              if (btnA) { btnA.classList.remove('selected'); btnA.classList.add('matched'); btnA.disabled = true; }
              if (btnB) { btnB.classList.add('matched'); btnB.disabled = true; btnB.setAttribute('draggable', 'false'); }
              if (Object.keys(matchTemp[idx].pairsMap).length === pairs.length) {
                const keepY = window.scrollY;
                quizState.responses[idx] = Object.assign({}, matchTemp[idx].pairsMap);
                quizState.answers[idx] = true;
                saveQuizState();
                rerenderFn();
                requestAnimationFrame(() => window.scrollTo(0, keepY));
              }
            } else {
              if (btnB) {
                btnB.classList.add('wrong-flash');
                setTimeout(() => btnB.classList.remove('wrong-flash'), 450);
              }
              showToast('Padanan belum tepat — cuba padankan dengan konsep yang sepadan.');
            }
          };

          card.querySelectorAll('[data-match-side="A"]').forEach(btnA => {
            const ai = parseInt(btnA.getAttribute('data-ai'), 10);
            btnA.addEventListener('click', () => {
              card.querySelectorAll('[data-match-side="A"]').forEach(el => el.classList.remove('selected'));
              matchTemp[idx].selA = ai;
              btnA.classList.add('selected');
            });
            btnA.addEventListener('dragover', (e) => { e.preventDefault(); });
            btnA.addEventListener('drop', (e) => {
              e.preventDefault();
              const biStr = e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
              const bi = parseInt(biStr, 10);
              if (!isNaN(bi)) {
                const btnB = card.querySelector(`[data-match-side="B"][data-bi="${bi}"]`);
                handlePairAttempt(ai, bi, btnA, btnB);
              }
            });
          });

          card.querySelectorAll('[data-match-side="B"]').forEach(btnB => {
            const bi = parseInt(btnB.getAttribute('data-bi'), 10);
            btnB.addEventListener('dragstart', (e) => {
              if (e.dataTransfer) e.dataTransfer.setData('text/plain', String(bi));
            });
            btnB.addEventListener('click', () => {
              const selA = matchTemp[idx].selA;
              if (selA === null || selA === undefined) {
                showToast('Pilih satu item daripada Kotak A dahulu.');
                return;
              }
              const btnA = card.querySelector(`[data-match-side="A"][data-ai="${selA}"]`);
              handlePairAttempt(selA, bi, btnA, btnB);
            });
          });
        }
      }

      containerEl.appendChild(card);
    });
  }

  function renderQuizDashboard(contentBody) {
    const groups = getQuizGroups();
    if (!groups.length) {
      contentBody.innerHTML = '<div class="quiz-dash-card">Data kuiz belum dimuatkan.</div>';
      return;
    }
    if (!groups.some(g => g.id === quizState.activeGroupId)) {
      quizState.activeGroupId = groups[0].id;
    }

    const overall = getOverallStats();
    const activeGroup = groups.find(g => g.id === quizState.activeGroupId) || groups[0];
    const gStat = getGroupStats(activeGroup.id);
    const unlocked = gStat.total > 0 && gStat.answered >= gStat.total;
    const isSchemaOpen = unlocked && !!quizState.schemaOpen[activeGroup.id];

    const dash = document.createElement('div');
    dash.id = 'quizDashboard';
    dash.className = 'quiz-dash-card';

    let chipsHtml = '';
    groups.forEach(g => {
      const st = getGroupStats(g.id);
      const activeCls = g.id === activeGroup.id ? 'active' : '';
      chipsHtml += `<button type="button" class="quiz-group-chip ${activeCls}" data-group-id="${g.id}"><div class="quiz-group-chip-top"><span>${escapeQuizHtml(g.short)}</span><span>${st.correct}/${st.total}</span></div><div class="quiz-group-chip-title">${escapeQuizHtml(g.title)}</div></button>`;
    });

    dash.innerHTML = `
      <div class="quiz-dash-top">
        <div>
          <div class="quiz-dash-title">📊 Kemajuan Keseluruhan Kuiz Al-Munṭalaq</div>
          <div class="quiz-dash-sub">5 Jenis Soalan Seimbang • Dijawab: ${overall.answered} / ${overall.total} soalan</div>
        </div>
        <div class="quiz-dash-score-pill" id="quizOverallScore">${overall.correct} / ${overall.total} (${overall.pct}%)</div>
      </div>
      <div class="quiz-dash-bar-wrap"><div class="quiz-dash-bar-fill" style="width:${overall.pct}%"></div></div>
      <div class="quiz-group-grid">${chipsHtml}</div>
    `;
    contentBody.appendChild(dash);

    const gPct = gStat.total ? Math.round((gStat.correct / gStat.total) * 100) : 0;
    const metaBox = document.createElement('div');
    metaBox.id = 'quizActiveMeta';
    metaBox.className = 'quiz-active-meta';
    metaBox.innerHTML = `
      <div>
        <div class="quiz-active-title">${escapeQuizHtml(activeGroup.title)}</div>
        <div class="quiz-active-stat">Skor Bahagian: <strong>${gStat.correct} / ${gStat.total} (${gPct}%)</strong> • Dijawab: ${gStat.answered} / ${gStat.total}</div>
      </div>
      <div class="quiz-actions-row">
        <button type="button" class="fq-btn ${unlocked ? 'schema-open' : 'schema-locked'}" id="btnToggleQuizSchema" aria-disabled="${!unlocked}">
          ${unlocked ? (isSchemaOpen ? '🔓 Tutup Skema Jawapan' : '🔓 Buka Skema Jawapan') : '🔒 Buka Skema Jawapan'}
        </button>
        <button type="button" class="fq-btn" id="btnResetActiveQuizGroup">↺ Set Semula Bahagian</button>
      </div>
    `;
    contentBody.appendChild(metaBox);

    if (isSchemaOpen) {
      const schemaWrap = document.createElement('div');
      schemaWrap.innerHTML = buildSchemaBoxHtml(activeGroup.id);
      contentBody.appendChild(schemaWrap.firstChild);
    }

    const qContainer = document.createElement('div');
    qContainer.id = 'quizContainer';
    contentBody.appendChild(qContainer);
    renderQuizCardsInto(qContainer, activeGroup.id, () => {
      contentBody.innerHTML = '';
      renderQuizDashboard(contentBody);
    });

    dash.querySelectorAll('.quiz-group-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const keepY = window.scrollY;
        quizState.activeGroupId = btn.getAttribute('data-group-id');
        saveQuizState();
        contentBody.innerHTML = '';
        renderQuizDashboard(contentBody);
        requestAnimationFrame(() => window.scrollTo(0, keepY));
      });
    });

    const schemaBtn = metaBox.querySelector('#btnToggleQuizSchema');
    if (schemaBtn) {
      schemaBtn.addEventListener('click', () => {
        if (!unlocked) {
          openQuizLockModal(gStat.answered, gStat.total);
          return;
        }
        const keepY = window.scrollY;
        quizState.schemaOpen[activeGroup.id] = !quizState.schemaOpen[activeGroup.id];
        saveQuizState();
        contentBody.innerHTML = '';
        renderQuizDashboard(contentBody);
        requestAnimationFrame(() => window.scrollTo(0, keepY));
      });
    }

    const resetBtn = metaBox.querySelector('#btnResetActiveQuizGroup');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        const keepY = window.scrollY;
        getGroupItemsWithIndex(activeGroup.id).forEach(({ idx }) => {
          delete quizState.answers[idx];
          delete quizState.responses[idx];
        });
        quizState.schemaOpen[activeGroup.id] = false;
        saveQuizState();
        contentBody.innerHTML = '';
        renderQuizDashboard(contentBody);
        showToast('Bahagian kuiz berjaya ditetapkan semula.');
        requestAnimationFrame(() => window.scrollTo(0, keepY));
      });
    }
  }

  function renderChapterEndQuiz(ch) {
    const mount = document.getElementById('readerEndQuiz');
    if (!mount) return;
    if (!ch || (state.layer !== 'layer1' && state.layer !== 'layer2')) {
      mount.innerHTML = '';
      return;
    }
    const groups = getQuizGroups();
    const grp = groups.find(g => Array.isArray(g.chIndices) && g.chIndices.includes(state.currentChapter));
    if (!grp) {
      mount.innerHTML = '';
      return;
    }

    const gStat = getGroupStats(grp.id);
    const gPct = gStat.total ? Math.round((gStat.correct / gStat.total) * 100) : 0;
    const isLastSub = ch.subtopics && state.currentSubtopic >= ch.subtopics.length - 1;
    const isOpen = Object.prototype.hasOwnProperty.call(quizState.endBoxOpen, grp.id) ? !!quizState.endBoxOpen[grp.id] : isLastSub;
    const unlocked = gStat.total > 0 && gStat.answered >= gStat.total;
    const isSchemaOpen = unlocked && !!quizState.schemaOpen[grp.id];

    mount.innerHTML = '';
    const box = document.createElement('section');
    box.className = 'chapter-end-quiz-box';
    box.innerHTML = `
      <div class="chapter-end-quiz-head">
        <div>
          <div class="chapter-end-quiz-title">📝 Kuiz Pengukuhan Bahagian: ${escapeQuizHtml(grp.title)}</div>
          <div class="chapter-end-quiz-sub">Skor: <strong>${gStat.correct} / ${gStat.total} (${gPct}%)</strong> • Dijawab: ${gStat.answered} / ${gStat.total} • 5 Jenis Soalan</div>
        </div>
        <div class="quiz-actions-row">
          <button type="button" class="fq-btn ${unlocked ? 'schema-open' : 'schema-locked'}" id="btnReaderEndSchema" aria-disabled="${!unlocked}">
            ${unlocked ? (isSchemaOpen ? '🔓 Tutup Skema' : '🔓 Buka Skema Jawapan') : '🔒 Skema Jawapan'}
          </button>
          <button type="button" class="fq-btn primary" id="btnToggleReaderEndQuiz">${isOpen ? '▲ Sembunyikan Kuiz' : `▼ Buka Kuiz (${gStat.total} Soalan)`}</button>
        </div>
      </div>
    `;
    mount.appendChild(box);

    if (isOpen) {
      if (isSchemaOpen) {
        const scWrap = document.createElement('div');
        scWrap.style.marginTop = '0.9rem';
        scWrap.innerHTML = buildSchemaBoxHtml(grp.id);
        box.appendChild(scWrap);
      }
      const listEl = document.createElement('div');
      listEl.style.marginTop = '0.95rem';
      box.appendChild(listEl);
      renderQuizCardsInto(listEl, grp.id, () => renderChapterEndQuiz(ch));
    }

    const schemaBtn = box.querySelector('#btnReaderEndSchema');
    if (schemaBtn) {
      schemaBtn.addEventListener('click', () => {
        if (!unlocked) {
          openQuizLockModal(gStat.answered, gStat.total);
          return;
        }
        const keepY = window.scrollY;
        quizState.schemaOpen[grp.id] = !quizState.schemaOpen[grp.id];
        saveQuizState();
        renderChapterEndQuiz(ch);
        requestAnimationFrame(() => window.scrollTo(0, keepY));
      });
    }

    const toggleBtn = box.querySelector('#btnToggleReaderEndQuiz');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        const keepY = window.scrollY;
        quizState.endBoxOpen[grp.id] = !isOpen;
        saveQuizState();
        renderChapterEndQuiz(ch);
        requestAnimationFrame(() => window.scrollTo(0, keepY));
      });
    }
  }

  // Initial setup
  renderSidebar();
  if (['layer3', 'layer4', 'layer5', 'layer6', 'layer7'].includes(state.layer)) {
    setLayer(state.layer);
  } else {
    setLayer(state.layer);
    navigateTo(0, 0, null, { skipScroll: true });
  }


  

  // === Open / Close Peradaban Spotlight Modal (Ummah Fadhilah & PBI) ===
  function togglePeradabanModal(show) {
    const modal = document.getElementById('modalPeradabanSpotlight');
    if (!modal) return;
    if (show) {
      modal.classList.add('show');
      modal.style.setProperty('display', 'flex', 'important');
      document.body.style.overflow = 'hidden';
      const bodyEl = modal.querySelector('.peradaban-modal-body, .tarbiah-modal-body');
      if (bodyEl) bodyEl.scrollTop = 0;
    } else {
      modal.classList.remove('show');
      modal.style.setProperty('display', 'none', 'important');
      document.body.style.overflow = '';
    }
    if (show && typeof state !== 'undefined' && state.mobileNavOpen) {
      if (typeof toggleMobileNav === 'function') {
        try { toggleMobileNav(false); } catch (e) { toggleMobileNav(); }
      }
    }
  }

  window.openPeradabanModal = () => togglePeradabanModal(true);
  window.closePeradabanModal = () => togglePeradabanModal(false);
  window.togglePeradabanModal = togglePeradabanModal;

  const peradabanSidebarTrigger = document.getElementById('sidebarPeradabanBtn');
  if (peradabanSidebarTrigger) {
    peradabanSidebarTrigger.addEventListener('click', (e) => {
      e.preventDefault();
      togglePeradabanModal(true);
    });
  }
  const peradabanHeaderTrigger = document.getElementById('btnHeaderPeradaban');
  if (peradabanHeaderTrigger) {
    peradabanHeaderTrigger.addEventListener('click', (e) => {
      e.preventDefault();
      togglePeradabanModal(true);
    });
  }
  const peradabanCloseX = document.getElementById('btnClosePeradabanModal');
  if (peradabanCloseX) {
    peradabanCloseX.addEventListener('click', (e) => {
      e.preventDefault();
      togglePeradabanModal(false);
    });
  }
  const peradabanCloseFooter = document.getElementById('btnPeradabanModalCloseFooter');
  if (peradabanCloseFooter) {
    peradabanCloseFooter.addEventListener('click', (e) => {
      e.preventDefault();
      togglePeradabanModal(false);
    });
  }
  const peradabanModalEl = document.getElementById('modalPeradabanSpotlight');
  if (peradabanModalEl) {
    peradabanModalEl.addEventListener('click', (e) => {
      if (e.target === peradabanModalEl) togglePeradabanModal(false);
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeQuizLockModal();
      if (typeof window.closeTranslitModal === 'function') window.closeTranslitModal();
      const modal = document.getElementById('modalPeradabanSpotlight');
      if (modal && (modal.classList.contains('show') || modal.style.display === 'flex')) {
        togglePeradabanModal(false);
      }
    }
  });

  // ==========================================================================
  // PAPARAN TAMBAHAN: MODUL & PETA, GLOSARI ISTILAH, NOTA & ARKIB
  // ==========================================================================
  function escExtrasHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtExtrasRich(str) {
    let html = escExtrasHtml(str).replace(/\*([^*]+)\*/g, '<em>$1</em>');
    if (typeof formatSmartItalicHtml === 'function') {
      html = formatSmartItalicHtml(html);
    }
    return html;
  }

  function openPosterLightbox(inf) {
    const dlg = document.getElementById('posterLightbox');
    if (!dlg || !inf) return;
    const img = document.getElementById('posterLightboxImg');
    const title = document.getElementById('posterLightboxTitle');
    const cap = document.getElementById('posterLightboxCaption');
    if (img) {
      img.src = inf.src;
      img.alt = inf.title.replace(/<[^>]+>/g, '');
    }
    if (title) title.innerHTML = inf.title;
    if (cap) cap.innerHTML = inf.caption;
    if (typeof dlg.showModal === 'function') {
      if (!dlg.open) dlg.showModal();
    } else {
      dlg.setAttribute('open', '');
    }
  }

  const posterDlgEl = document.getElementById('posterLightbox');
  const closePosterBtn = document.getElementById('closePosterLightbox');
  if (closePosterBtn && posterDlgEl) {
    closePosterBtn.addEventListener('click', () => {
      if (typeof posterDlgEl.close === 'function') posterDlgEl.close();
      else posterDlgEl.removeAttribute('open');
    });
  }
  if (posterDlgEl) {
    posterDlgEl.addEventListener('click', (e) => {
      if (e.target === posterDlgEl) {
        if (typeof posterDlgEl.close === 'function') posterDlgEl.close();
        else posterDlgEl.removeAttribute('open');
      }
    });
  }

  // ---------- LAYER 5: MODUL & PETA ----------
  function renderModulPetaView(container) {
    const phases = ['all', 'Fasa 1 · Tapak Iman', 'Fasa 2 · Kesedaran & Jama‘ī', 'Fasa 3 · Tanẓīm & Panji', 'Fasa 4 · Pengasas & Fokus'];
    const hero = document.createElement('div');
    hero.className = 'extras-hero-card';
    hero.innerHTML = `
      <h3>🗺️ Peta Konsep, 6 Poster Infografik &amp; 18 Modul Bahagian</h3>
      <p>Gambaran besar struktur kitab <em>Al-Munṭalaq</em> daripada Mukadimah hingga Bab 17 merentasi 4 fasa pembinaan du‘āt. Klik poster untuk zum penuh atau tekan butang modul untuk terus membaca bab berkenaan.</p>
    `;
    container.appendChild(hero);

    const posterHeading = document.createElement('div');
    posterHeading.className = 'extras-section-title';
    posterHeading.innerHTML = '<span>🖼️ Galeri Poster Peta Konsep (6 Infografik SVG)</span>';
    container.appendChild(posterHeading);

    const postersGrid = document.createElement('div');
    postersGrid.className = 'posters-grid';
    const posters = EXTRAS.infographics || [];
    postersGrid.innerHTML = posters.map((inf, idx) => `
      <article class="extras-card poster-card">
        <img src="${escExtrasHtml(inf.src)}" alt="${escExtrasHtml(inf.title.replace(/&amp;/g, '&'))}" loading="lazy" data-poster-idx="${idx}" />
        <h4>${inf.title}</h4>
        <p>${inf.caption}</p>
        <div class="extras-card-actions">
          <button type="button" class="hikmah-card-btn" data-zoom-poster="${idx}">🔍 Zum Penuh</button>
          <button type="button" class="hikmah-card-btn" data-jump-ch="${inf.targetCh}" data-jump-st="${inf.targetSt}">📖 Buka Bab</button>
        </div>
      </article>
    `).join('');
    container.appendChild(postersGrid);

    postersGrid.querySelectorAll('[data-zoom-poster], img[data-poster-idx]').forEach(el => {
      el.addEventListener('click', () => {
        const idx = parseInt(el.dataset.zoomPoster ?? el.dataset.posterIdx, 10);
        if (posters[idx]) openPosterLightbox(posters[idx]);
      });
    });
    postersGrid.querySelectorAll('[data-jump-ch]').forEach(btn => {
      btn.addEventListener('click', () => {
        navigateTo(parseInt(btn.dataset.jumpCh, 10), parseInt(btn.dataset.jumpSt || '0', 10), 'layer1');
      });
    });

    const modHeading = document.createElement('div');
    modHeading.className = 'extras-section-title';
    modHeading.innerHTML = '<span>📚 18 Modul Bahagian Kitab (Mukadimah – Bab 17)</span>';
    container.appendChild(modHeading);

    const filterBar = document.createElement('div');
    filterBar.className = 'hikmah-filter-chips';
    filterBar.style.marginBottom = '1rem';
    filterBar.innerHTML = phases.map(ph => `
      <button type="button" class="hikmah-chip-btn ${extrasState.phase === ph ? 'active' : ''}" data-phase="${escExtrasHtml(ph)}">
        ${ph === 'all' ? `Semua (${(EXTRAS.modules || []).length})` : escExtrasHtml(ph)}
      </button>
    `).join('');
    container.appendChild(filterBar);

    const modsGrid = document.createElement('div');
    modsGrid.className = 'extras-grid-2';
    container.appendChild(modsGrid);

    function paintModules() {
      const list = (EXTRAS.modules || []).filter(m => extrasState.phase === 'all' || m.phase === extrasState.phase);
      modsGrid.innerHTML = list.map(m => `
        <article class="extras-card">
          <div class="extras-card-meta">
            <span class="extras-badge">MODUL ${escExtrasHtml(m.num)} · ${escExtrasHtml(m.pages)}</span>
            <span class="extras-badge extras-badge-emerald">${escExtrasHtml(m.phase)}</span>
          </div>
          <p class="extras-card-ar" dir="rtl" lang="ar">${escExtrasHtml(fmtMuntalaqAr(m.titleAr))}</p>
          <h4>${escExtrasHtml(m.title)}</h4>
          <p>${fmtExtrasRich(m.desc)}</p>
          <div class="extras-card-actions">
            <button type="button" class="hikmah-card-btn" data-jump-ch="${m.targetCh}" data-jump-st="${m.targetSt}">Terokai Bahagian →</button>
          </div>
        </article>
      `).join('');

      modsGrid.querySelectorAll('[data-jump-ch]').forEach(btn => {
        btn.addEventListener('click', () => {
          navigateTo(parseInt(btn.dataset.jumpCh, 10), parseInt(btn.dataset.jumpSt || '0', 10), 'layer1');
        });
      });
    }

    filterBar.querySelectorAll('[data-phase]').forEach(btn => {
      btn.addEventListener('click', () => {
        extrasState.phase = btn.dataset.phase;
        filterBar.querySelectorAll('[data-phase]').forEach(b => b.classList.toggle('active', b === btn));
        paintModules();
      });
    });

    paintModules();
  }

  // ---------- LAYER 6: GLOSARI ISTILAH ----------
  function renderGlosariView(container) {
    const allTerms = EXTRAS.glossary || [];
    const cats = ['all', ...Array.from(new Set(allTerms.map(t => t.cat)))];

    const hero = document.createElement('div');
    hero.className = 'extras-hero-card';
    hero.innerHTML = `
      <h3>📚 Glosari Istilah Haraki &amp; Tarbawi — Al-Munṭalaq</h3>
      <p>Himpunan ${allTerms.length} istilah kunci merangkumi fiqh dakwah, pembinaan jiwa, amal jamā‘ī, dan kepimpinan rijāl lengkap dengan teks Arab bertasykil, bacaan suara, dan rujukan bab.</p>
    `;
    container.appendChild(hero);

    const toolbar = document.createElement('div');
    toolbar.className = 'extras-toolbar';
    toolbar.innerHTML = `
      <search class="extras-search-wrap">
        <label for="glossaryFilterInput" class="sr-only">Cari istilah glosari Arab atau Rumi</label>
        <span class="extras-search-icon" aria-hidden="true">🔍</span>
        <input id="glossaryFilterInput" type="search" class="hikmah-search-input" placeholder="Cari istilah Arab (contoh: التوسع), Rumi, atau huraian..." value="${escExtrasHtml(extrasState.glossaryQuery)}" autocomplete="off" />
      </search>
      <div class="hikmah-filter-chips" id="glossaryCatChips">
        ${cats.map(c => `<button type="button" class="hikmah-chip-btn ${extrasState.glossaryCat === c ? 'active' : ''}" data-cat="${escExtrasHtml(c)}">${c === 'all' ? `Semua (${allTerms.length})` : escExtrasHtml(c)}</button>`).join('')}
      </div>
    `;
    container.appendChild(toolbar);

    const countEl = document.createElement('div');
    countEl.className = 'extras-count-meta';
    container.appendChild(countEl);

    const grid = document.createElement('div');
    grid.className = 'extras-grid-2';
    container.appendChild(grid);

    function paintGlossary() {
      const q = normalizeSearchText(extrasState.glossaryQuery);
      const filtered = allTerms.filter(item => {
        if (extrasState.glossaryCat !== 'all' && item.cat !== extrasState.glossaryCat) return false;
        if (!q) return true;
        return normalizeSearchText(item.ar).includes(q)
          || normalizeSearchText(item.term).includes(q)
          || normalizeSearchText(item.def).includes(q)
          || normalizeSearchText(item.cat).includes(q);
      });

      countEl.textContent = `Memaparkan ${filtered.length} daripada ${allTerms.length} istilah`;
      if (!filtered.length) {
        grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:2rem;color:var(--text-muted);">Tiada istilah sepadan dengan kata kunci carian anda.</div>';
        return;
      }

      grid.innerHTML = filtered.map((item, idx) => `
        <article class="extras-card">
          <div class="extras-card-meta">
            <span class="extras-badge">${escExtrasHtml(item.cat)}</span>
            <span class="extras-badge extras-badge-emerald">${escExtrasHtml((data.chapters[item.targetCh] || {}).number || 'BAB')}</span>
          </div>
          <div class="extras-card-ar-row">
            <button type="button" class="btn-listen-ar-para" data-speak-glos="${idx}" title="Dengar bacaan Arab istilah ini" aria-label="Dengar bacaan Arab ${escExtrasHtml(item.term)}">🔊</button>
            <p class="extras-card-ar" dir="rtl" lang="ar">${escExtrasHtml(fmtMuntalaqAr(item.ar))}</p>
          </div>
          <h4>${escExtrasHtml(item.term)}</h4>
          <p>${item.def}</p>
          <div class="extras-card-actions">
            <button type="button" class="hikmah-card-btn" data-jump-ch="${item.targetCh}" data-jump-st="${item.targetSt}">📖 Lihat dalam Bab →</button>
          </div>
        </article>
      `).join('');

      grid.querySelectorAll('[data-speak-glos]').forEach(btn => {
        btn.addEventListener('click', () => {
          const item = filtered[parseInt(btn.dataset.speakGlos, 10)];
          if (item && typeof speakArabicText === 'function') {
            speakArabicText(item.ar, btn);
          }
        });
      });
      grid.querySelectorAll('[data-jump-ch]').forEach(btn => {
        btn.addEventListener('click', () => {
          navigateTo(parseInt(btn.dataset.jumpCh, 10), parseInt(btn.dataset.jumpSt || '0', 10), 'layer1');
        });
      });
    }

    const searchInputEl = toolbar.querySelector('#glossaryFilterInput');
    if (searchInputEl) {
      searchInputEl.addEventListener('input', (e) => {
        extrasState.glossaryQuery = e.target.value;
        paintGlossary();
      });
    }
    toolbar.querySelectorAll('[data-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        extrasState.glossaryCat = btn.dataset.cat;
        toolbar.querySelectorAll('[data-cat]').forEach(b => b.classList.toggle('active', b === btn));
        paintGlossary();
      });
    });

    paintGlossary();
  }

  // ---------- LAYER 7: NOTA & ARKIB ----------
  function buildAllFootnotesIndex() {
    const out = [];
    (data.chapters || []).forEach((ch, chIdx) => {
      (ch.subtopics || []).forEach((sub, subIdx) => {
        (sub.footnotes || []).forEach((fn) => {
          out.push({
            id: fn.id,
            text: fn.text,
            chIdx,
            subIdx,
            chNum: ch.number,
            subTitle: sub.title
          });
        });
      });
    });
    return out;
  }

  function renderArkibView(container) {
    const allFootnotes = buildAllFootnotesIndex();
    const allScholars = EXTRAS.scholars || [];
    const allBib = EXTRAS.bibliography || [];

    const hero = document.createElement('div');
    hero.className = 'extras-hero-card';
    hero.innerHTML = `
      <h3>🗂️ Nota Kaki Takhrij, Tokoh Ulama &amp; Bibliografi Rujukan</h3>
      <p>Arkib sumber ilmiah lengkap kitab <em>Al-Munṭalaq</em>: ${allFootnotes.length} nota kaki rujukan teks, ${allScholars.length} profil tokoh klasik serta pemikir moden, dan ${allBib.length} kategori bibliografi kitab.</p>
    `;
    container.appendChild(hero);

    const toolbar = document.createElement('div');
    toolbar.className = 'extras-toolbar';
    toolbar.innerHTML = `
      <search class="extras-search-wrap">
        <label for="arkibSearchInput" class="sr-only">Cari nota kaki, tokoh ulama, atau kitab rujukan</label>
        <span class="extras-search-icon" aria-hidden="true">🔍</span>
        <input id="arkibSearchInput" type="search" class="hikmah-search-input" placeholder="Cari nombor nota, nama tokoh (cth: Ibnu Taimiyah), atau kitab..." value="${escExtrasHtml(extrasState.arkibQuery)}" autocomplete="off" />
      </search>
      <div class="extras-filter-row">
        <div class="extras-seg-group" id="arkibViewSeg" role="group" aria-label="Pilih Paparan Arkib">
          <button type="button" class="hikmah-chip-btn ${extrasState.arkibView === 'footnotes' ? 'active' : ''}" data-aview="footnotes">Nota Kaki (${allFootnotes.length})</button>
          <button type="button" class="hikmah-chip-btn ${extrasState.arkibView === 'scholars' ? 'active' : ''}" data-aview="scholars">Tokoh Ulama (${allScholars.length})</button>
          <button type="button" class="hikmah-chip-btn ${extrasState.arkibView === 'bibliography' ? 'active' : ''}" data-aview="bibliography">Bibliografi (${allBib.length})</button>
        </div>
        <div class="extras-seg-group" id="arkibEraSeg" role="group" aria-label="Tapis Era Tokoh" style="${extrasState.arkibView === 'scholars' ? '' : 'display:none;'}">
          <button type="button" class="hikmah-chip-btn ${extrasState.arkibEra === 'all' ? 'active' : ''}" data-era="all">Semua</button>
          <button type="button" class="hikmah-chip-btn ${extrasState.arkibEra === 'klasik' ? 'active' : ''}" data-era="klasik">Klasik</button>
          <button type="button" class="hikmah-chip-btn ${extrasState.arkibEra === 'moden' ? 'active' : ''}" data-era="moden">Moden</button>
        </div>
      </div>
    `;
    container.appendChild(toolbar);

    const countEl = document.createElement('div');
    countEl.className = 'extras-count-meta';
    container.appendChild(countEl);

    const box = document.createElement('div');
    container.appendChild(box);

    function paintArkib() {
      const qRaw = (extrasState.arkibQuery || '').trim();
      const q = normalizeSearchText(qRaw);

      if (extrasState.arkibView === 'footnotes') {
        const filtered = allFootnotes.filter(fn => {
          if (!q) return true;
          return String(fn.id) === qRaw
            || normalizeSearchText(fn.text).includes(q)
            || normalizeSearchText(fn.subTitle).includes(q)
            || normalizeSearchText(fn.chNum).includes(q);
        });
        countEl.textContent = `Memaparkan ${filtered.length} daripada ${allFootnotes.length} nota kaki takhrij`;
        box.className = 'extras-fn-list';
        if (!filtered.length) {
          box.innerHTML = '<div style="text-align:center;padding:2rem;color:var(--text-muted);">Tiada nota kaki sepadan.</div>';
          return;
        }
        box.innerHTML = filtered.map(fn => `
          <article class="extras-fn-card">
            <div class="extras-card-meta">
              <span class="extras-badge">Nota [${fn.id}]</span>
              <span class="extras-badge extras-badge-emerald">${escExtrasHtml(fn.chNum)} · ${escExtrasHtml(fn.subTitle)}</span>
            </div>
            <div class="extras-fn-text">${fmtExtrasRich(fn.text)}</div>
            <div>
              <button type="button" class="hikmah-card-btn" data-jump-ch="${fn.chIdx}" data-jump-st="${fn.subIdx}">📖 Baca Subtopik →</button>
            </div>
          </article>
        `).join('');
        box.querySelectorAll('[data-jump-ch]').forEach(btn => {
          btn.addEventListener('click', () => {
            navigateTo(parseInt(btn.dataset.jumpCh, 10), parseInt(btn.dataset.jumpSt || '0', 10), 'layer1');
          });
        });
        return;
      }

      if (extrasState.arkibView === 'scholars') {
        const filtered = allScholars.filter(s => {
          if (extrasState.arkibEra !== 'all' && s.era !== extrasState.arkibEra) return false;
          if (!q) return true;
          return normalizeSearchText(s.name).includes(q)
            || normalizeSearchText(s.nameAr).includes(q)
            || normalizeSearchText(s.field).includes(q)
            || normalizeSearchText(s.mainWorks).includes(q)
            || normalizeSearchText(s.bio).includes(q)
            || normalizeSearchText(s.contribution).includes(q);
        });
        countEl.textContent = `Memaparkan ${filtered.length} daripada ${allScholars.length} tokoh ulama & pemikir rujukan`;
        box.className = 'extras-grid-2';
        if (!filtered.length) {
          box.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:2rem;color:var(--text-muted);">Tiada tokoh ulama sepadan.</div>';
          return;
        }
        box.innerHTML = filtered.map((s, idx) => `
          <article class="extras-card">
            <div class="extras-card-meta">
              <span class="extras-badge ${s.era === 'klasik' ? '' : 'extras-badge-emerald'}">${s.era === 'klasik' ? 'Ulama Klasik' : 'Tokoh Moden'}</span>
              <span class="extras-badge">${escExtrasHtml(s.dates)}</span>
            </div>
            <div class="extras-card-ar-row">
              <button type="button" class="btn-listen-ar-para" data-speak-sch="${idx}" title="Dengar sebutan nama Arab tokoh" aria-label="Dengar sebutan Arab ${escExtrasHtml(s.name)}">🔊</button>
              <p class="extras-card-ar" dir="rtl" lang="ar">${escExtrasHtml(fmtMuntalaqAr(s.nameAr))}</p>
            </div>
            <h4>${escExtrasHtml(s.name)}</h4>
            <p style="font-size:0.82rem;color:var(--gold-light);font-weight:600;">${escExtrasHtml(s.field)} · ${escExtrasHtml(s.citations)}</p>
            <p><strong>Karya Dipetik:</strong> ${fmtExtrasRich(s.mainWorks)}</p>
            <p>${fmtExtrasRich(s.bio)}</p>
            <p><strong>Sumbangan dalam Al-Munṭalaq:</strong> ${fmtExtrasRich(s.contribution)}</p>
          </article>
        `).join('');
        box.querySelectorAll('[data-speak-sch]').forEach(btn => {
          btn.addEventListener('click', () => {
            const s = filtered[parseInt(btn.dataset.speakSch, 10)];
            if (s && typeof speakArabicText === 'function') {
              speakArabicText(s.nameAr, btn);
            }
          });
        });
        return;
      }

      const filteredCats = allBib.map(cat => {
        const books = (cat.books || []).filter(bk => {
          if (!q) return true;
          return normalizeSearchText(bk.title).includes(q)
            || normalizeSearchText(bk.author).includes(q)
            || normalizeSearchText(cat.category).includes(q);
        });
        return { ...cat, books };
      }).filter(cat => cat.books.length > 0);

      const totalBooks = filteredCats.reduce((acc, c) => acc + c.books.length, 0);
      countEl.textContent = `Memaparkan ${totalBooks} karya rujukan merentas ${filteredCats.length} kategori`;
      box.className = 'extras-grid-2';
      if (!filteredCats.length) {
        box.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:2rem;color:var(--text-muted);">Tiada kitab atau karya rujukan sepadan.</div>';
        return;
      }
      box.innerHTML = filteredCats.map(cat => `
        <article class="extras-card">
          <p class="extras-card-ar" dir="rtl" lang="ar">${escExtrasHtml(fmtMuntalaqAr(cat.categoryAr))}</p>
          <h4>${escExtrasHtml(cat.category)}</h4>
          <ol class="bib-ordered-list">
            ${cat.books.map(bk => `<li><strong>${escExtrasHtml(bk.title)}</strong> — ${fmtExtrasRich(bk.author)}</li>`).join('')}
          </ol>
        </article>
      `).join('');
    }

    const searchInputEl = toolbar.querySelector('#arkibSearchInput');
    const eraSegEl = toolbar.querySelector('#arkibEraSeg');
    if (searchInputEl) {
      searchInputEl.addEventListener('input', (e) => {
        extrasState.arkibQuery = e.target.value;
        paintArkib();
      });
    }
    toolbar.querySelectorAll('[data-aview]').forEach(btn => {
      btn.addEventListener('click', () => {
        extrasState.arkibView = btn.dataset.aview;
        toolbar.querySelectorAll('[data-aview]').forEach(b => b.classList.toggle('active', b === btn));
        if (eraSegEl) eraSegEl.style.display = extrasState.arkibView === 'scholars' ? '' : 'none';
        paintArkib();
      });
    });
    toolbar.querySelectorAll('[data-era]').forEach(btn => {
      btn.addEventListener('click', () => {
        extrasState.arkibEra = btn.dataset.era;
        toolbar.querySelectorAll('[data-era]').forEach(b => b.classList.toggle('active', b === btn));
        paintArkib();
      });
    });

    paintArkib();
  }

  loadR2AudioManifest();
});
