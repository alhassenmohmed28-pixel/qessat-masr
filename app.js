
/* =========================================
   QESSAT MASR
   Complete App + Offline Stories Cache
   Supabase + Auth + Admin + Stories
   Reading Fonts + Automatic Sync
   Secret Story Completion Surprise
========================================= */

const SUPABASE_URL = 'https://bhudyegwlztfslhkbdjf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_TcmwO6zoiB2UbpkbAIjofA_UGxcBLgD';

const $ = id => document.getElementById(id);

let lang = 'ar';
let currentUser = null;
let isAdmin = false;
let allStories = [];
let currentFolder = null;
let currentStory = null;
let explorerOpen = false;

/* إعدادات القراءة */
let readerFont = localStorage.getItem('readerFont') || 'Cairo';
let readerFontSize = Number(localStorage.getItem('readerFontSize')) || 20;

/* إعدادات التخزين الأوفلاين */
const STORIES_CACHE_KEY = 'qessat_masr_stories_v1';
let storiesSyncing = false;

/* نظام إنجاز القصص */
const READ_STORIES_KEY = 'qessat_masr_read_stories_v1';
const SECRET_UNLOCK_KEY = 'qessat_masr_secret_unlocked_v1';

/* منع تكرار تشغيل تسجيل الشيخ */
let introPlayed = false;

const READER_FONTS = [
  { name: 'Cairo', ar: 'كايرو' },
  { name: 'Amiri', ar: 'أميري' },
  { name: 'Tajawal', ar: 'تجوّل' }
];

const FOLDERS = [
  { id: 'ancient', ar: 'مصر القديمة', en: 'Ancient Egypt', icon: '𓂀' },
  { id: 'greek', ar: 'العصر اليوناني والروماني', en: 'Greek and Roman Egypt', icon: '⌘' },
  { id: 'coptic', ar: 'مصر القبطية', en: 'Coptic Egypt', icon: '✥' },
  { id: 'islamic', ar: 'مصر الإسلامية', en: 'Islamic Egypt', icon: '☾' },
  { id: 'modern', ar: 'العصر الحديث', en: 'Modern Egypt', icon: '⚜' },
  { id: 'figures', ar: 'شخصيات مصرية', en: 'Egyptian Figures', icon: '✦' }
];

if (!window.supabase) {
  alert('مكتبة Supabase غير محملة. راجع index.html');
  throw new Error('Supabase library missing');
}

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

function showError(message) {
  console.error(message);
  alert(message);
}

function text(ar, en) {
  return lang === 'ar' ? ar : en;
}

/* =========================================
   نظام إنجاز القصص
========================================= */

function getReadStories() {
  try {
    const value = JSON.parse(
      localStorage.getItem(READ_STORIES_KEY) || '[]'
    );

    return Array.isArray(value) ? value.map(String) : [];
  } catch {
    return [];
  }
}

function checkSecretUnlock() {
  const published = allStories.filter(
    story => story && story.id != null
  );

  const read = getReadStories();

  const unlocked = published.length > 0 &&
    published.every(story => read.includes(String(story.id)));

  if (unlocked) {
    localStorage.setItem(SECRET_UNLOCK_KEY, 'true');
  }

  return unlocked;
}

function markStoryAsRead(story) {
  if (!story || story.id == null) return false;

  const readStories = getReadStories();
  const id = String(story.id);

  if (!readStories.includes(id)) {
    readStories.push(id);

    try {
      localStorage.setItem(
        READ_STORIES_KEY,
        JSON.stringify(readStories)
      );
    } catch (error) {
      console.warn('Could not save reading progress:', error);
    }
  }

  const wasUnlocked =
    localStorage.getItem(SECRET_UNLOCK_KEY) === 'true';

  const unlocked = checkSecretUnlock();

  if (unlocked && !wasUnlocked) {
    showSecretSurprise();
  }

  updateReadingStatus();

  return unlocked;
}

function updateReadingStatus() {
  const status = $('readingProgressStatus');

  if (!status) return;

  const published = allStories.filter(
    story => story && story.id != null
  );

  const read = getReadStories();

  const completed = published.filter(
    story => read.includes(String(story.id))
  ).length;

  status.textContent = text(
    `أنهيت ${completed} من ${published.length} قصة`,
    `Completed ${completed} of ${published.length} stories`
  );
}

function showSecretSurprise() {
  if ($('secretSurprise')) return;

  const overlay = document.createElement('div');
  overlay.id = 'secretSurprise';

  overlay.style.cssText = `
    position:fixed;
    inset:0;
    z-index:100001;
    overflow-y:auto;
    display:flex;
    align-items:center;
    justify-content:center;
    padding:20px;
    background:rgba(0,0,0,.97);
    color:#f5ead1;
    text-align:center;
    font-family:inherit;
  `;

  overlay.innerHTML = `
    <div style="
      width:100%;
      max-width:600px;
      padding:30px 20px;
      border:1px solid #c9a45d;
      border-radius:22px;
      background:linear-gradient(145deg,#292014,#100e0a);
      box-shadow:0 0 45px rgba(201,164,93,.2);
    ">
      <div style="font-size:70px">𓂀</div>
      <p style="color:#d8b66e;letter-spacing:3px">QESSAT MASR</p>

      <h1 style="color:#e6c681">
        ${text('سر مصر الأخير', 'The Last Secret of Egypt')}
      </h1>

      <p style="font-size:18px;line-height:2">
        ${text(
          'لقد أكملت رحلتك بين عصور مصر وحضارتها، وقرأت جميع حكايات المكتبة. والآن أصبحت واحدًا من حراس أسرار مصر!',
          'You completed your journey through Egypt’s eras and read every story in the library. You are now a Guardian of Egypt’s Secrets!'
        )}
      </p>

      <div style="
        margin:25px 0;
        padding:20px;
        border:1px solid #b99755;
        border-radius:15px;
        background:#17130d;
      ">
        <div style="font-size:48px">🏆</div>
        <h2 style="color:#e6c681">
          ${text('حارس أسرار مصر', 'Guardian of Egypt’s Secrets')}
        </h2>
        <p>
          ${text(
            'لقب خاص للقارئ الذي أكمل جميع الحكايات.',
            'A special title for readers who complete every story.'
          )}
        </p>
      </div>

      <h2 style="color:#e6c681">
        ${text('السر الذي لا ينتهي', 'The Secret That Never Ends')}
      </h2>

      <p style="font-size:18px;line-height:2">
        ${text(
          'ليس سر مصر في الذهب أو القصور وحدها، بل في حضارة تركت أثرها عبر آلاف السنين، وفي شعب يحمل حكايات أرضه من جيل إلى جيل. مصر ليست مجرد تاريخ نقرأه، بل حكاية مستمرة تُكتب كل يوم.',
          'Egypt’s secret is not only in gold or palaces, but in a civilization whose legacy spans thousands of years, and in a people who carry the stories of their land from one generation to the next. Egypt is not just history we read; it is a continuing story written every day.'
        )}
      </p>

      <button id="closeSecretSurprise" class="gold-btn"
        style="width:100%;padding:15px;margin-top:20px">
        ${text('العودة إلى حكايات مصر', 'Return to Egypt’s Stories')}
      </button>
    </div>
  `;

  document.body.appendChild(overlay);

  $('closeSecretSurprise').onclick = () => overlay.remove();
}

/* =========================================
   أدوات التخزين الأوفلاين
========================================= */

function getCachedStories() {
  try {
    const saved = localStorage.getItem(STORIES_CACHE_KEY);

    if (!saved) return null;

    const stories = JSON.parse(saved);

    return Array.isArray(stories) ? stories : null;

  } catch (error) {
    console.warn('Offline cache read error:', error);
    return null;
  }
}

function saveCachedStories(stories) {
  try {
    localStorage.setItem(
      STORIES_CACHE_KEY,
      JSON.stringify(stories)
    );

    return true;

  } catch (error) {
    console.warn('Offline cache save error:', error);
    return false;
  }
}

/* =========================================
   أدوات إعدادات القراءة
========================================= */

function changeReaderFont(font) {
  if (!READER_FONTS.some(item => item.name === font)) return;

  readerFont = font;
  localStorage.setItem('readerFont', font);
  applyReaderSettings();
}

function changeReaderFontSize(amount) {
  readerFontSize = Math.max(
    16,
    Math.min(32, readerFontSize + amount)
  );

  localStorage.setItem('readerFontSize', readerFontSize);
  applyReaderSettings();
}

function applyReaderSettings() {
  const content = $('readerText');

  if (content) {
    content.style.fontFamily = `'${readerFont}', sans-serif`;
    content.style.fontSize = `${readerFontSize}px`;
  }

  const sizeLabel = $('readerSizeLabel');

  if (sizeLabel) {
    sizeLabel.textContent = `${readerFontSize}px`;
  }

  const fontSelect = $('readerFontSelect');

  if (fontSelect) {
    fontSelect.value = readerFont;
  }
}

function createReaderControls() {
  const controls = document.createElement('div');

  controls.className = 'reader-controls';

  controls.innerHTML = `
    <div class="reader-font-control">
      <label for="readerFontSelect">
        ${text('نوع الخط', 'Font')}
      </label>

      <select id="readerFontSelect">
        <option value="Cairo">كايرو</option>
        <option value="Amiri">أميري</option>
        <option value="Tajawal">تجوّل</option>
      </select>
    </div>

    <div class="reader-size-control">
      <button type="button" id="readerDecrease">−</button>
      <span id="readerSizeLabel"></span>
      <button type="button" id="readerIncrease">+</button>
    </div>
  `;

  return controls;
}

/* =========================================
   السنة
========================================= */

if ($('year')) {
  $('year').textContent = new Date().getFullYear();
}

/* =========================================
   تسجيل الشيخ
========================================= */

const audio = $('introAudio');

/* =========================================
   دخول الموقع وتشغيل التسجيل
========================================= */

const splash = $('splash');
const app = $('app');
const enterBtn = $('enterBtn');

if (enterBtn) {
  enterBtn.addEventListener('click', async () => {
    splash?.classList.add('hidden');
    app?.classList.remove('hidden');

    window.scrollTo(0, 0);

    if (audio && !introPlayed) {
      introPlayed = true;

      try {
        audio.currentTime = 0;
        await audio.play();
      } catch (error) {
        console.warn('Intro audio playback failed:', error);
        introPlayed = false;
      }
    }

    await loadStories();
  });
}

/* =========================================
   تغيير اللغة
========================================= */

const langBtn = $('langBtn');

function updateLanguage() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

  document.querySelectorAll('[data-ar]').forEach(element => {
    const value = element.dataset[lang];
    if (value) element.textContent = value;
  });

  if (langBtn) {
    langBtn.textContent = lang === 'ar' ? 'EN' : 'عربي';
  }

  updateLoginButton();

  if (explorerOpen) {
    renderExplorer();
  }

  updateReadingStatus();
}

if (langBtn) {
  langBtn.addEventListener('click', () => {
    lang = lang === 'ar' ? 'en' : 'ar';
    updateLanguage();
  });
}

/* =========================================
   تسجيل الدخول
========================================= */

const loginDialog = $('loginDialog');
const loginBtn = $('loginBtn');

function showLogin() {
  if (!loginDialog) {
    showError('نافذة تسجيل الدخول غير موجودة');
    return;
  }

  loginDialog.innerHTML = `
    <form class="dialog-card" id="authForm">
      <button type="button" class="close-btn" id="closeAuth">×</button>

      <p class="eyebrow">QESSAT MASR</p>
      <h2>${text('تسجيل الدخول', 'Login')}</h2>

      <label>
        ${text('البريد الإلكتروني', 'Email')}
        <input id="authEmail" type="email" required>
      </label>

      <label>
        ${text('كلمة المرور', 'Password')}
        <input id="authPassword" type="password" minlength="6" required>
      </label>

      <button class="gold-btn" type="submit">
        ${text('تسجيل الدخول', 'Login')}
      </button>

      <button class="outline-btn" type="button" id="registerBtn">
        ${text('إنشاء حساب جديد', 'Create Account')}
      </button>

      <p id="authMessage"></p>
    </form>
  `;

  loginDialog.showModal();

  $('closeAuth').onclick = () => loginDialog.close();

  $('registerBtn').onclick = async () => {
    const email = $('authEmail').value.trim();
    const password = $('authPassword').value;
    const message = $('authMessage');

    if (!email || password.length < 6) {
      message.textContent = text(
        'اكتب بريدًا صحيحًا وكلمة مرور من 6 أحرف على الأقل',
        'Enter a valid email and a password of at least 6 characters'
      );
      return;
    }

    message.textContent = text('جارٍ إنشاء الحساب...', 'Creating account...');

    const { error } = await db.auth.signUp({ email, password });

    message.textContent = error
      ? text('خطأ: ', 'Error: ') + error.message
      : text(
          'تم إنشاء الحساب. راجع بريدك إذا طُلب التأكيد.',
          'Account created. Check your email if confirmation is required.'
        );
  };

  $('authForm').onsubmit = async event => {
    event.preventDefault();

    const email = $('authEmail').value.trim();
    const password = $('authPassword').value;
    const message = $('authMessage');

    message.textContent = text('جارٍ تسجيل الدخول...', 'Signing in...');

    const { data, error } = await db.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      message.textContent = text('تعذر الدخول: ', 'Login failed: ') + error.message;
      return;
    }

    currentUser = data.user;

    await checkAdmin();

    loginDialog.close();
    updateLoginButton();

    if (isAdmin) {
      showAdminPanel();
    } else {
      alert(text('تم تسجيل الدخول بنجاح', 'Login successful'));
    }
  };
}

/* =========================================
   زر الحساب
========================================= */

if (loginBtn) {
  loginBtn.addEventListener('click', () => {
    if (!currentUser) {
      showLogin();
    } else if (isAdmin) {
      showAdminPanel();
    } else {
      showUserMenu();
    }
  });
}

/* =========================================
   التحقق من المدير
========================================= */

async function checkAdmin() {
  const { data: authData, error: authError } = await db.auth.getUser();

  if (authError || !authData.user) {
    currentUser = null;
    isAdmin = false;
    return;
  }

  currentUser = authData.user;

  const { data, error } = await db
    .from('admin_users')
    .select('user_id')
    .eq('user_id', currentUser.id)
    .maybeSingle();

  isAdmin = !error && !!data;
}

/* =========================================
   تحديث زر الحساب
========================================= */

function updateLoginButton() {
  if (!loginBtn) return;

  if (!currentUser) {
    loginBtn.textContent = text('تسجيل الدخول', 'Log in');
  } else if (isAdmin) {
    loginBtn.textContent = text('لوحة التحكم', 'Admin Panel');
  } else {
    loginBtn.textContent = text('حسابي', 'My Account');
  }
}

/* =========================================
   قائمة المستخدم
========================================= */

function showUserMenu() {
  loginDialog.innerHTML = `
    <div class="dialog-card">
      <button class="close-btn" id="closeUser">×</button>

      <h2>${text('حسابك', 'Your Account')}</h2>
      <p id="userEmail"></p>

      <button class="gold-btn" id="logoutBtn">
        ${text('تسجيل الخروج', 'Log out')}
      </button>
    </div>
  `;

  $('userEmail').textContent = currentUser.email;

  loginDialog.showModal();

  $('closeUser').onclick = () => loginDialog.close();
  $('logoutBtn').onclick = logoutUser;
}

/* =========================================
   تسجيل الخروج
========================================= */

async function logoutUser() {
  const { error } = await db.auth.signOut();

  if (error) {
    showError(error.message);
    return;
  }

  currentUser = null;
  isAdmin = false;

  updateLoginButton();

  loginDialog?.close();
  $('adminPanel')?.remove();

  alert(text('تم تسجيل الخروج', 'Logged out successfully'));
}

/* =========================================
   لوحة الإدارة
========================================= */

function showAdminPanel() {
  if (!isAdmin || !app) {
    alert(text('هذه الصفحة للمدير فقط', 'Admin access only'));
    return;
  }

  let panel = $('adminPanel');

  if (!panel) {
    panel = document.createElement('section');
    panel.id = 'adminPanel';
    panel.className = 'section';
    app.appendChild(panel);
  }

  panel.innerHTML = `
    <div class="section-heading">
      <p class="eyebrow">${text('الإدارة', 'Administration')}</p>
      <h2>${text('لوحة التحكم', 'Admin Panel')}</h2>
    </div>

    <form id="storyForm" class="dialog-card">
      <h3>${text('إضافة حكاية جديدة', 'Add New Story')}</h3>

      <label>
        ${text('عنوان القصة بالعربية', 'Arabic Story Title')}
        <input id="storyTitleAr" required>
      </label>

      <label>
        ${text('عنوان القصة بالإنجليزية', 'English Story Title')}
        <input id="storyTitleEn">
      </label>

      <label>
        ${text('محتوى القصة بالعربية', 'Arabic Story Content')}
        <textarea id="storyContentAr" required rows="6"></textarea>
      </label>

      <label>
        ${text('محتوى القصة بالإنجليزية', 'English Story Content')}
        <textarea id="storyContentEn" rows="6"></textarea>
      </label>

      <label>
        ${text('اختر مجلد القصة', 'Choose Story Folder')}
        <select id="storyCategory" required>
          ${FOLDERS.map(folder => `
            <option value="${folder.ar}">${folderTitle(folder)}</option>
          `).join('')}
        </select>
      </label>

      <label>
        ${text('رابط صورة الغلاف', 'Cover Image URL')}
        <input id="storyImage" type="url">
      </label>

      <label>
        <input id="storyPublished" type="checkbox">
        ${text('نشر القصة مباشرة', 'Publish immediately')}
      </label>

      <button class="gold-btn" type="submit">
        ${text('حفظ القصة', 'Save Story')}
      </button>

      <p id="storyMessage"></p>
    </form>

    <h3>${text('إدارة القصص', 'Manage Stories')}</h3>

    <div id="adminStories">
      ${text('جارٍ تحميل القصص...', 'Loading stories...')}
    </div>

    <button type="button" class="outline-btn" id="refreshStories">
      ${text('تحديث القصص', 'Refresh Stories')}
    </button>

    <button type="button" class="outline-btn" id="adminLogout">
      ${text('تسجيل الخروج', 'Log out')}
    </button>
  `;

  $('storyForm').onsubmit = saveStory;
  $('adminLogout').onclick = logoutUser;
  $('refreshStories').onclick = loadAdminStories;

  panel.scrollIntoView({ behavior: 'smooth' });

  loadAdminStories();
}

/* =========================================
   حفظ قصة جديدة
========================================= */

async function saveStory(event) {
  event.preventDefault();

  if (!isAdmin) {
    alert('غير مسموح');
    return;
  }

  const message = $('storyMessage');

  message.textContent = text('جارٍ حفظ القصة...', 'Saving story...');

  const story = {
    title_ar: $('storyTitleAr').value.trim(),
    title_en: $('storyTitleEn').value.trim(),
    content_ar: $('storyContentAr').value.trim(),
    content_en: $('storyContentEn').value.trim(),
    category: $('storyCategory').value,
    cover_image: $('storyImage').value.trim() || null,
    published: $('storyPublished').checked
  };

  const { error } = await db.from('stories').insert([story]);

  if (error) {
    message.textContent = text('فشل الحفظ: ', 'Save failed: ') + error.message;
    return;
  }

  message.textContent = text('تم حفظ القصة بنجاح', 'Story saved successfully');

  $('storyForm').reset();

  await loadAdminStories();
  await loadStories();
}

/* =========================================
   تحميل القصص المنشورة + الأوفلاين
========================================= */

async function loadStories() {
  if (storiesSyncing) return;

  const cachedStories = getCachedStories();

  if (cachedStories !== null) {
    allStories = cachedStories;
    renderStories();
    checkSecretUnlock();
  }

  if (!navigator.onLine) {
    console.log('Offline mode: cached stories displayed');
    return;
  }

  storiesSyncing = true;

  try {
    const { data, error } = await db
      .from('stories')
      .select('*')
      .eq('published', true)
      .order('created_at', { ascending: false });

    if (error) throw error;

    allStories = data || [];

    saveCachedStories(allStories);

    renderStories();
    checkSecretUnlock();

    console.log('Stories synchronized successfully');

  } catch (error) {
    console.error('Stories synchronization failed:', error);

    if (cachedStories !== null) {
      allStories = cachedStories;
      renderStories();
      checkSecretUnlock();
    }

  } finally {
    storiesSyncing = false;
  }
}

/* =========================================
   مزامنة تلقائية عند رجوع الإنترنت
========================================= */

window.addEventListener('online', () => {
  console.log('Internet restored. Updating stories...');
  loadStories();
});

/* =========================================
   أدوات اللغة والقصص
========================================= */

function storyTitle(story) {
  return lang === 'ar'
    ? (story.title_ar || story.title_en || '')
    : (story.title_en || story.title_ar || '');
}

function storyContent(story) {
  return lang === 'ar'
    ? (story.content_ar || story.content_en || '')
    : (story.content_en || story.content_ar || '');
}

/* =========================================
   معالجة روابط الصور
========================================= */

function getImageCandidates(url) {
  if (!url || typeof url !== 'string') return [];

  const value = url.trim();

  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase();

    if (
      host === 'drive.google.com' ||
      host === 'www.drive.google.com' ||
      host === 'drive.usercontent.google.com'
    ) {
      const pathMatch = parsed.pathname.match(/\/file\/d\/([^/]+)/i);

      const fileId = pathMatch
        ? pathMatch[1]
        : parsed.searchParams.get('id');

      if (fileId) {
        const id = encodeURIComponent(fileId);

        return [
          `https://drive.google.com/thumbnail?id=${id}&sz=w1200`,
          `https://lh3.googleusercontent.com/d/${id}`,
          `https://drive.google.com/uc?export=view&id=${id}`,
          `https://drive.google.com/uc?export=download&id=${id}`
        ];
      }
    }

  } catch (error) {
    console.warn('Image URL could not be parsed:', error);
  }

  return [value];
}

function setImageWithFallback(image, url) {
  const candidates = getImageCandidates(url);

  if (!candidates.length) {
    image.remove();
    return;
  }

  let currentIndex = 0;

  image.onerror = () => {
    currentIndex++;

    if (currentIndex < candidates.length) {
      image.src = candidates[currentIndex];
    } else {
      console.warn('All image URLs failed:', url);
      image.remove();
    }
  };

  image.src = candidates[currentIndex];
}

/* =========================================
   المجلدات
========================================= */

function folderTitle(folder) {
  return lang === 'ar' ? folder.ar : folder.en;
}

function getFolderStories(folder) {
  return allStories.filter(story => {
    const category = (story.category || '').trim();

    return category === folder.ar ||
      category === folder.en ||
      category === folder.id;
  });
}

/* =========================================
   إنشاء شاشة القصص
========================================= */

function createExplorer() {
  if ($('storyExplorer')) return;

  const style = document.createElement('style');
  style.id = 'storyExplorerStyle';

  style.textContent = `
    #storyExplorer {
      position: fixed;
      inset: 0;
      z-index: 99999;
      background: #17130d;
      color: #f5ead1;
      overflow-y: auto;
      display: none;
      font-family: inherit;
    }

    #storyExplorer.active {
      display: block;
    }

    #storyExplorer .explorer-header {
      position: sticky;
      top: 0;
      z-index: 5;
      background: rgba(23,19,13,.98);
      border-bottom: 1px solid rgba(212,175,100,.3);
      padding: 15px 18px;
      display: flex;
      align-items: center;
      gap: 15px;
    }

    #storyExplorer .explorer-back {
      border: 1px solid #b99755;
      background: transparent;
      color: #e6c681;
      border-radius: 10px;
      padding: 10px 16px;
      cursor: pointer;
      font-size: 15px;
    }

    #storyExplorer .explorer-title {
      color: #e6c681;
      font-size: 19px;
      margin: 0;
    }

    #storyExplorer .explorer-content {
      max-width: 950px;
      margin: auto;
      padding: 22px;
    }

    #storyExplorer .explorer-story-list {
      display: grid;
      grid-template-columns: repeat(auto-fit,minmax(230px,1fr));
      gap: 18px;
    }

    #storyExplorer .explorer-story-card {
      background: #262016;
      border: 1px solid rgba(212,175,100,.25);
      border-radius: 15px;
      overflow: hidden;
      cursor: pointer;
      transition: .2s;
    }

    #storyExplorer .explorer-story-card:hover {
      border-color: #d5b36c;
      transform: translateY(-3px);
    }

    #storyExplorer .explorer-story-card img {
      display: block;
      width: 100%;
      height: 175px;
      object-fit: cover;
      background: #302719;
    }

    #storyExplorer .explorer-story-info {
      padding: 15px;
    }

    #storyExplorer .explorer-story-info h3 {
      color: #e6c681;
      margin: 0 0 10px;
    }

    #storyExplorer .explorer-story-info p {
      color: #d4c9b2;
      line-height: 1.7;
      margin: 0;
    }

    #storyExplorer .explorer-reader {
      max-width: 850px;
      margin: auto;
      padding: 20px;
    }

    #storyExplorer .reader-cover {
      display: block;
      width: 100%;
      max-height: 440px;
      object-fit: cover;
      border-radius: 16px;
      margin: 0 auto 25px;
      background: #302719;
    }

    #storyExplorer .reader-title {
      color: #e6c681;
      font-size: clamp(25px,5vw,38px);
      line-height: 1.5;
      margin: 15px 0;
    }

    #storyExplorer .reader-category {
      color: #bda16c;
      margin-bottom: 20px;
    }

    #storyExplorer .reader-controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px;
      margin-bottom: 20px;
      background: #262016;
      border: 1px solid rgba(212,175,100,.3);
      border-radius: 14px;
    }

    #storyExplorer .reader-font-control {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    #storyExplorer .reader-font-control label {
      color: #e6c681;
    }

    #storyExplorer .reader-font-control select {
      background: #17130d;
      color: #f5ead1;
      border: 1px solid #b99755;
      border-radius: 9px;
      padding: 9px;
      font: inherit;
    }

    #storyExplorer .reader-size-control {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    #storyExplorer .reader-size-control button {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      border: 1px solid #b99755;
      background: #17130d;
      color: #e6c681;
      font-size: 24px;
      cursor: pointer;
    }

    #storyExplorer #readerSizeLabel {
      color: #f5ead1;
      min-width: 45px;
      text-align: center;
    }

    #storyExplorer .reader-text {
      color: #f0e6d4;
      font-size: 20px;
      line-height: 2.1;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      padding-bottom: 25px;
    }

    #storyExplorer .reader-completion {
      display: block;
      width: 100%;
      padding: 15px;
      margin: 20px 0 35px;
      border: 1px solid #c9a45d;
      border-radius: 12px;
      background: linear-gradient(145deg,#302719,#17130d);
      color: #e6c681;
      font: inherit;
      font-size: 16px;
      cursor: pointer;
    }

    #storyExplorer .reader-completion:disabled {
      opacity: .7;
      cursor: default;
    }

    #storyExplorer .reader-progress {
      color: #d8b66e;
      text-align: center;
      margin: 12px 0;
      font-size: 14px;
    }

    #storyExplorer .explorer-empty {
      text-align: center;
      padding: 55px 15px;
      color: #d5c39e;
      line-height: 2;
    }

    #eras .era-grid .era-card {
      cursor: pointer;
    }

    @media(max-width:600px) {
      #storyExplorer .explorer-content,
      #storyExplorer .explorer-reader {
        padding: 15px;
      }

      #storyExplorer .reader-cover {
        max-height: 300px;
      }

      #storyExplorer .reader-controls {
        align-items: stretch;
      }

      #storyExplorer .reader-font-control {
        justify-content: space-between;
      }
    }
  `;

  document.head.appendChild(style);

  const explorer = document.createElement('div');
  explorer.id = 'storyExplorer';
  explorer.dir = lang === 'ar' ? 'rtl' : 'ltr';

  document.body.appendChild(explorer);
}

/* =========================================
   فتح مجلد
========================================= */

function openFolder(folder) {
  if (!folder) return;

  currentFolder = folder;
  currentStory = null;
  explorerOpen = true;

  createExplorer();

  $('storyExplorer').classList.add('active');

  renderExplorer();

  window.scrollTo(0, 0);
}

/* =========================================
   إغلاق شاشة القصص
========================================= */

function closeExplorer() {
  explorerOpen = false;
  currentFolder = null;
  currentStory = null;

  $('storyExplorer')?.classList.remove('active');
}

/* =========================================
   عرض المجلد أو القصة
========================================= */

function renderExplorer() {
  const explorer = $('storyExplorer');

  if (!explorer || !currentFolder) return;

  explorer.dir = lang === 'ar' ? 'rtl' : 'ltr';

  if (currentStory) {
    renderReader();
    return;
  }

  const stories = getFolderStories(currentFolder);

  explorer.innerHTML = `
    <div class="explorer-header">
      <button class="explorer-back" id="explorerBack">
        ${text('← رجوع', '← Back')}
      </button>

      <h2 class="explorer-title">${folderTitle(currentFolder)}</h2>
    </div>

    <div class="explorer-content">
      <div class="explorer-story-list" id="explorerStoryList"></div>
    </div>
  `;

  $('explorerBack').onclick = closeExplorer;

  const list = $('explorerStoryList');

  if (!stories.length) {
    list.innerHTML = `
      <div class="explorer-empty">
        <div style="font-size:45px">📜</div>
        <h3>
          ${text(
            'لا توجد قصص في هذا المجلد حتى الآن',
            'No stories in this folder yet'
          )}
        </h3>
      </div>
    `;
    return;
  }

  const readStories = getReadStories();

  stories.forEach(story => {
    const card = document.createElement('article');
    card.className = 'explorer-story-card';
    card.tabIndex = 0;
    card.setAttribute('role', 'button');

    if (story.cover_image) {
      const image = document.createElement('img');
      image.alt = storyTitle(story);
      image.loading = 'lazy';

      setImageWithFallback(image, story.cover_image);

      card.appendChild(image);
    }

    const info = document.createElement('div');
    info.className = 'explorer-story-info';

    const title = document.createElement('h3');
    title.textContent = storyTitle(story);

    const preview = document.createElement('p');
    const content = storyContent(story);

    preview.textContent = content.length > 110
      ? content.slice(0, 110) + '...'
      : content;

    info.append(title, preview);

    if (readStories.includes(String(story.id))) {
      const badge = document.createElement('p');
      badge.textContent = text('✓ تمت القراءة', '✓ Read');
      badge.style.color = '#d8b66e';
      badge.style.marginTop = '10px';
      info.appendChild(badge);
    }

    card.appendChild(info);

    card.onclick = () => openStory(story);

    card.onkeydown = event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openStory(story);
      }
    };

    list.appendChild(card);
  });
}

/* =========================================
   فتح القصة
========================================= */

function openStory(story) {
  if (!story) return;

  currentStory = story;

  renderReader();
}

/* =========================================
   إنهاء قراءة القصة
========================================= */

function completeCurrentStory() {
  if (!currentStory) return;

  const completed = markStoryAsRead(currentStory);
  const button = $('completeStoryBtn');

  if (button) {
    button.disabled = true;
    button.textContent = text(
      '✓ تم تسجيل إكمال القصة',
      '✓ Story marked as completed'
    );
  }

  if (completed) {
    console.log('All published stories completed.');
  }
}

/* =========================================
   قارئ القصة
========================================= */

function renderReader() {
  const explorer = $('storyExplorer');

  if (!explorer || !currentStory) return;

  explorer.innerHTML = `
    <div class="explorer-header">
      <button class="explorer-back" id="readerBack">
        ${text('← رجوع للقصص', '← Back to stories')}
      </button>

      <h2 class="explorer-title">
        ${text('قراءة القصة', 'Read Story')}
      </h2>
    </div>

    <article class="explorer-reader" id="readerContent"></article>
  `;

  $('readerBack').onclick = () => {
    currentStory = null;
    renderExplorer();
  };

  const reader = $('readerContent');
  const story = currentStory;

  if (story.cover_image) {
    const image = document.createElement('img');
    image.className = 'reader-cover';
    image.alt = storyTitle(story);

    setImageWithFallback(image, story.cover_image);

    reader.appendChild(image);
  }

  const title = document.createElement('h1');
  title.className = 'reader-title';
  title.textContent = storyTitle(story);

  const category = document.createElement('div');
  category.className = 'reader-category';
  category.textContent = folderTitle(currentFolder);

  const controls = createReaderControls();

  const content = document.createElement('div');
  content.className = 'reader-text';
  content.id = 'readerText';
  content.textContent = storyContent(story);

  const progress = document.createElement('p');
  progress.className = 'reader-progress';
  progress.id = 'readingProgressStatus';

  const completeButton = document.createElement('button');
  completeButton.type = 'button';
  completeButton.className = 'reader-completion';
  completeButton.id = 'completeStoryBtn';
  completeButton.textContent = text(
    'أنهيت قراءة هذه القصة ✓',
    'I finished reading this story ✓'
  );

  const alreadyRead = getReadStories().includes(String(story.id));

  if (alreadyRead) {
    completeButton.disabled = true;
    completeButton.textContent = text(
      '✓ تمت قراءة هذه القصة',
      '✓ This story is completed'
    );
  }

  reader.append(
    title,
    category,
    controls,
    content,
    progress,
    completeButton
  );

  $('readerFontSelect').onchange = event => {
    changeReaderFont(event.target.value);
  };

  $('readerIncrease').onclick = () => {
    changeReaderFontSize(2);
  };

  $('readerDecrease').onclick = () => {
    changeReaderFontSize(-2);
  };

  completeButton.onclick = completeCurrentStory;

  applyReaderSettings();
  updateReadingStatus();

  explorer.scrollTop = 0;

  /* تسجيل القراءة تلقائيًا عند الوصول لنهاية النص */
  let completionTriggered = false;

  explorer.onscroll = () => {
    if (completionTriggered || !currentStory) return;

    const atBottom =
      explorer.scrollTop + explorer.clientHeight >=
      explorer.scrollHeight - 80;

    if (atBottom) {
      completionTriggered = true;
      completeCurrentStory();
    }
  };
}

/* =========================================
   ربط مجلدات العصور
========================================= */

function setupFolderNavigation() {
  const eraGrid = document.querySelector('#eras .era-grid');

  if (!eraGrid || eraGrid.dataset.navigationReady === 'true') {
    return;
  }

  eraGrid.dataset.navigationReady = 'true';

  eraGrid.addEventListener('click', event => {
    const card = event.target.closest('.era-card');

    if (!card || !eraGrid.contains(card)) return;

    const cards = Array.from(eraGrid.children)
      .filter(element => element.classList.contains('era-card'));

    const index = cards.indexOf(card);

    if (index === -1 || !FOLDERS[index]) return;

    event.preventDefault();

    openFolder(FOLDERS[index]);
  });

  eraGrid.querySelectorAll('.era-card').forEach(card => {
    card.tabIndex = 0;
    card.setAttribute('role', 'button');

    card.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;

      event.preventDefault();
      card.click();
    });
  });
}

/* =========================================
   عرض المكتبة
========================================= */

function renderStories() {
  const latest = document.querySelector('.latest');

  if (latest) {
    latest.style.display = 'none';
  }

  document.querySelectorAll(
    '#eras .era-grid .folder-stories'
  ).forEach(element => element.remove());

  setupFolderNavigation();
}

/* =========================================
   إدارة القصص
========================================= */

async function loadAdminStories() {
  if (!isAdmin) return;

  const container = $('adminStories');

  if (!container) return;

  container.textContent = text(
    'جارٍ تحميل القصص...',
    'Loading stories...'
  );

  const { data, error } = await db
    .from('stories')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    container.textContent =
      text('خطأ تحميل القصص: ', 'Loading error: ') + error.message;
    return;
  }

  container.innerHTML = '';

  if (!data || data.length === 0) {
    container.textContent = text(
      'لا توجد قصص حتى الآن',
      'No stories yet'
    );
    return;
  }

  data.forEach(story => {
    const item = document.createElement('article');
    item.className = 'era-card';

    const title = document.createElement('h3');
    title.textContent = story.title_ar || story.title_en;

    const status = document.createElement('p');
    status.textContent = story.published
      ? text('الحالة: منشورة', 'Status: Published')
      : text('الحالة: مسودة', 'Status: Draft');

    const category = document.createElement('p');
    category.textContent = text('المجلد: ', 'Folder: ') + story.category;

    const publishButton = document.createElement('button');
    publishButton.type = 'button';
    publishButton.className = 'gold-btn';

    publishButton.textContent = story.published
      ? text('إرجاع للمسودات', 'Unpublish')
      : text('نشر القصة', 'Publish Story');

    publishButton.onclick = async () => {
      if (!isAdmin) return;

      publishButton.disabled = true;

      const { data: updated, error: updateError } = await db
        .from('stories')
        .update({ published: !story.published })
        .eq('id', story.id)
        .select('id');

      if (updateError || !updated?.length) {
        alert(
          text('تعذر تحديث القصة: ', 'Update failed: ') +
          (updateError?.message || 'لم يتم التحديث')
        );

        publishButton.disabled = false;
        return;
      }

      await loadAdminStories();
      await loadStories();
    };

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'outline-btn';
    deleteButton.textContent = text('حذف القصة', 'Delete Story');

    deleteButton.onclick = async () => {
      if (!isAdmin) return;

      if (!confirm(text(
        'هل تريد حذف القصة نهائيًا؟',
        'Do you want to permanently delete this story?'
      ))) {
        return;
      }

      const { error: deleteError } = await db
        .from('stories')
        .delete()
        .eq('id', story.id);

      if (deleteError) {
        alert(
          text('تعذر الحذف: ', 'Delete failed: ') +
          deleteError.message
        );
        return;
      }

      await loadAdminStories();
      await loadStories();
    };

    item.append(
      title,
      status,
      category,
      publishButton,
      deleteButton
    );

    container.appendChild(item);
  });
}

/* =========================================
   استعادة الجلسة وبدء التطبيق
========================================= */

async function initializeApp() {
  try {
    const cachedStories = getCachedStories();

    if (cachedStories !== null) {
      allStories = cachedStories;
      renderStories();
      checkSecretUnlock();
    }

    if (navigator.onLine) {
      const { data, error } = await db.auth.getUser();

      if (error) {
        console.warn('Auth:', error.message);
      }

      if (data?.user) {
        await checkAdmin();
      }
    }

    updateLanguage();
    updateLoginButton();
    setupFolderNavigation();

    await loadStories();

  } catch (error) {
    console.error('Initialization error:', error);

    const cachedStories = getCachedStories();

    if (cachedStories !== null) {
      allStories = cachedStories;
      renderStories();
      checkSecretUnlock();
    }
  }
}

/* =========================================
   زر الرجوع في الهاتف
========================================= */

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && explorerOpen) {
    closeExplorer();
  }
});

/* =========================================
   تشغيل التطبيق
========================================= */

initializeApp();

console.log('Qessat Masr - Online, Offline and Secret Achievement Ready');
