
/* =========================================
   QESSAT MASR
   Complete App + Offline Stories Cache
   Supabase + Auth + Admin + Stories
   Direct Gallery Image Upload + Preview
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

let readerFont = localStorage.getItem('readerFont') || 'Cairo';
let readerFontSize = Number(localStorage.getItem('readerFontSize')) || 20;

const STORIES_CACHE_KEY = 'qessat_masr_stories_v1';
let storiesSyncing = false;
let introPlayed = false;

let selectedCoverFile = null;
let coverPreviewURL = null;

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

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

function showError(message) {
  console.error(message);
  alert(message);
}

function text(ar, en) {
  return lang === 'ar' ? ar : en;
}

/* =========================================
   OFFLINE CACHE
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
    localStorage.setItem(STORIES_CACHE_KEY, JSON.stringify(stories));
    return true;
  } catch (error) {
    console.warn('Offline cache save error:', error);
    return false;
  }
}

/* =========================================
   READER SETTINGS
========================================= */

function changeReaderFont(font) {
  if (!READER_FONTS.some(item => item.name === font)) return;
  readerFont = font;
  localStorage.setItem('readerFont', font);
  applyReaderSettings();
}

function changeReaderFontSize(amount) {
  readerFontSize = Math.max(16, Math.min(32, readerFontSize + amount));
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
  if (sizeLabel) sizeLabel.textContent = `${readerFontSize}px`;

  const fontSelect = $('readerFontSelect');
  if (fontSelect) fontSelect.value = readerFont;
}

function createReaderControls() {
  const controls = document.createElement('div');
  controls.className = 'reader-controls';

  controls.innerHTML = `
    <div class="reader-font-control">
      <label for="readerFontSelect">${text('نوع الخط', 'Font')}</label>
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
   YEAR AND INTRO AUDIO
========================================= */

if ($('year')) $('year').textContent = new Date().getFullYear();

const audio = $('introAudio');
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
   LANGUAGE
========================================= */

const langBtn = $('langBtn');

function updateLanguage() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

  document.querySelectorAll('[data-ar]').forEach(element => {
    const value = element.dataset[lang];
    if (value) element.textContent = value;
  });

  if (langBtn) langBtn.textContent = lang === 'ar' ? 'EN' : 'عربي';

  updateLoginButton();

  if (explorerOpen) renderExplorer();
}

if (langBtn) {
  langBtn.addEventListener('click', () => {
    lang = lang === 'ar' ? 'en' : 'ar';
    updateLanguage();
  });
}

/* =========================================
   LOGIN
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

    const { data, error } = await db.auth.signInWithPassword({ email, password });

    if (error) {
      message.textContent = text('تعذر الدخول: ', 'Login failed: ') + error.message;
      return;
    }

    currentUser = data.user;
    await checkAdmin();

    loginDialog.close();
    updateLoginButton();

    if (isAdmin) showAdminPanel();
    else alert(text('تم تسجيل الدخول بنجاح', 'Login successful'));
  };
}

if (loginBtn) {
  loginBtn.addEventListener('click', () => {
    if (!currentUser) showLogin();
    else if (isAdmin) showAdminPanel();
    else showUserMenu();
  });
}

/* =========================================
   ADMIN CHECK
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

function updateLoginButton() {
  if (!loginBtn) return;

  if (!currentUser) loginBtn.textContent = text('تسجيل الدخول', 'Log in');
  else if (isAdmin) loginBtn.textContent = text('لوحة التحكم', 'Admin Panel');
  else loginBtn.textContent = text('حسابي', 'My Account');
}

/* =========================================
   USER MENU AND LOGOUT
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
   DIRECT IMAGE UPLOAD
========================================= */

function setupCoverImageUpload() {
  const input = $('storyImage');
  const preview = $('storyImagePreview');

  if (!input || !preview) return;

  input.onchange = () => {
    const file = input.files?.[0];

    selectedCoverFile = null;

    if (coverPreviewURL) {
      URL.revokeObjectURL(coverPreviewURL);
      coverPreviewURL = null;
    }

    preview.hidden = true;
    preview.removeAttribute('src');

    if (!file) return;

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif'
    ];

    if (!allowedTypes.includes(file.type)) {
      showError(text(
        'اختر صورة بصيغة JPG أو PNG أو WEBP أو GIF',
        'Choose a JPG, PNG, WEBP or GIF image'
      ));
      input.value = '';
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      showError(text(
        'حجم الصورة أكبر من 8 ميجابايت',
        'Image size exceeds 8 MB'
      ));
      input.value = '';
      return;
    }

    selectedCoverFile = file;
    coverPreviewURL = URL.createObjectURL(file);
    preview.src = coverPreviewURL;
    preview.hidden = false;
  };
}

async function uploadStoryCover(file) {
  if (!file) return null;

  const extensionMap = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif'
  };

  const extension = extensionMap[file.type];
  if (!extension) throw new Error('صيغة الصورة غير مدعومة');

  const fileName =
    `covers/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;

  const { data, error } = await db.storage
    .from('story-covers')
    .upload(fileName, file, {
      contentType: file.type,
      cacheControl: '3600',
      upsert: false
    });

  if (error) throw error;

  const { data: publicData } = db.storage
    .from('story-covers')
    .getPublicUrl(data.path);

  if (!publicData?.publicUrl) {
    throw new Error('تعذر الحصول على رابط الصورة');
  }

  return publicData.publicUrl;
}

/* =========================================
   ADMIN PANEL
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
        ${text('صورة غلاف القصة من المعرض', 'Choose Cover Image')}
        <input
          id="storyImage"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
        >
        <small>
          ${text('اختر صورة من معرض هاتفك. الحد الأقصى 8 ميجابايت.', 'Choose an image from your gallery. Maximum 8 MB.')}
        </small>
      </label>

      <img
        id="storyImagePreview"
        alt="معاينة صورة القصة"
        hidden
        style="width:100%;max-height:250px;object-fit:cover;border-radius:14px;margin:12px 0;border:1px solid #b99755;"
      >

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
  setupCoverImageUpload();

  $('adminLogout').onclick = logoutUser;
  $('refreshStories').onclick = loadAdminStories;

  panel.scrollIntoView({ behavior: 'smooth' });
  loadAdminStories();
}

/* =========================================
   SAVE STORY WITH IMAGE
========================================= */

async function saveStory(event) {
  event.preventDefault();

  if (!isAdmin) {
    alert('غير مسموح');
    return;
  }

  const message = $('storyMessage');
  const saveButton = $('storyForm').querySelector('button[type="submit"]');

  saveButton.disabled = true;

  try {
    message.textContent = text('جارٍ تجهيز القصة...', 'Preparing story...');

    let coverImageURL = null;

    if (selectedCoverFile) {
      message.textContent = text('جارٍ رفع الصورة...', 'Uploading image...');
      coverImageURL = await uploadStoryCover(selectedCoverFile);
    }

    const story = {
      title_ar: $('storyTitleAr').value.trim(),
      title_en: $('storyTitleEn').value.trim(),
      content_ar: $('storyContentAr').value.trim(),
      content_en: $('storyContentEn').value.trim(),
      category: $('storyCategory').value,
      cover_image: coverImageURL,
      published: $('storyPublished').checked
    };

    message.textContent = text('جارٍ حفظ القصة...', 'Saving story...');

    const { error } = await db.from('stories').insert([story]);
    if (error) throw error;

    message.textContent = text(
      'تم حفظ القصة والصورة بنجاح',
      'Story and image saved successfully'
    );

    $('storyForm').reset();
    selectedCoverFile = null;

    const preview = $('storyImagePreview');
    if (preview) {
      preview.hidden = true;
      preview.removeAttribute('src');
    }

    if (coverPreviewURL) {
      URL.revokeObjectURL(coverPreviewURL);
      coverPreviewURL = null;
    }

    await loadAdminStories();
    await loadStories();

  } catch (error) {
    console.error('Story save error:', error);
    message.textContent = text('فشل الحفظ: ', 'Save failed: ') + error.message;
  } finally {
    saveButton.disabled = false;
  }
}

/* =========================================
   LOAD STORIES
========================================= */

async function loadStories() {
  if (storiesSyncing) return;

  const cachedStories = getCachedStories();

  if (cachedStories !== null) {
    allStories = cachedStories;
    renderStories();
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

    console.log('Stories synchronized successfully');

  } catch (error) {
    console.error('Stories synchronization failed:', error);

    if (cachedStories !== null) {
      allStories = cachedStories;
      renderStories();
    }

  } finally {
    storiesSyncing = false;
  }
}

window.addEventListener('online', () => {
  console.log('Internet restored. Updating stories...');
  loadStories();
});

/* =========================================
   STORY HELPERS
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
   IMAGE URL FALLBACK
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
      const fileId = pathMatch ? pathMatch[1] : parsed.searchParams.get('id');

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
   FOLDER HELPERS
========================================= */

function folderTitle(folder) {
  return lang === 'ar' ? folder.ar : folder.en;
}

function getFolderStories(folder) {
  return allStories.filter(story =>
    story.category === folder.ar ||
    story.category === folder.id ||
    story.category === folder.en
  );
}

/* =========================================
   EXPLORER
========================================= */

function createExplorer() {
  let explorer = $('storyExplorer');

  if (!explorer) {
    explorer = document.createElement('section');
    explorer.id = 'storyExplorer';
    explorer.className = 'story-explorer';
    explorer.innerHTML = `
      <div class="explorer-header">
        <button type="button" id="explorerBack" class="outline-btn">
          ${text('رجوع', 'Back')}
        </button>
        <h2 id="explorerTitle"></h2>
      </div>
      <div id="explorerStories" class="stories-grid"></div>
    `;
    document.body.appendChild(explorer);

    $('explorerBack').onclick = closeExplorer;
  }

  return explorer;
}

function openFolder(folderId) {
  const folder = FOLDERS.find(item => item.id === folderId);
  if (!folder) return;

  currentFolder = folder;
  explorerOpen = true;

  const explorer = createExplorer();
  explorer.classList.add('active');
  explorer.scrollTop = 0;

  renderExplorer();

  window.scrollTo(0, 0);
}

function closeExplorer() {
  const explorer = $('storyExplorer');

  if (explorer) explorer.classList.remove('active');

  explorerOpen = false;
  currentFolder = null;
  currentStory = null;
}

function renderExplorer() {
  if (!currentFolder) return;

  const explorer = createExplorer();
  const title = $('explorerTitle');
  const container = $('explorerStories');

  title.textContent = folderTitle(currentFolder);

  const stories = getFolderStories(currentFolder);

  if (!stories.length) {
    container.innerHTML = `
      <p class="empty-message">
        ${text('لا توجد قصص في هذا المجلد حتى الآن.', 'No stories in this folder yet.')}
      </p>
    `;
    return;
  }

  container.innerHTML = stories.map(story => {
    const image = story.cover_image
      ? `<img class="story-card-image" src="${story.cover_image}" alt="" loading="lazy">`
      : '';

    return `
      <article class="story-card" data-story-id="${story.id}">
        ${image}
        <div class="story-card-content">
          <h3>${escapeHTML(storyTitle(story))}</h3>
          <p>${escapeHTML(storyContent(story).slice(0, 120))}${storyContent(story).length > 120 ? '...' : ''}</p>
          <button type="button" class="gold-btn open-story-btn">
            ${text('اقرأ القصة', 'Read Story')}
          </button>
        </div>
      </article>
    `;
  }).join('');

  container.querySelectorAll('.story-card').forEach((card, index) => {
    const story = stories[index];

    const image = card.querySelector('img');
    if (image && story.cover_image) {
      setImageWithFallback(image, story.cover_image);
    }

    card.querySelector('.open-story-btn').onclick = () => openStory(story);
  });
}

/* =========================================
   SAFE TEXT
========================================= */

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[character]);
}

/* =========================================
   STORY READER
========================================= */

function openStory(story) {
  if (!story) return;

  currentStory = story;

  let reader = $('storyReader');

  if (!reader) {
    reader = document.createElement('section');
    reader.id = 'storyReader';
    reader.className = 'story-reader';
    document.body.appendChild(reader);
  }

  const imageHTML = story.cover_image
    ? `<img id="readerCover" class="reader-cover" src="${escapeHTML(story.cover_image)}" alt="">`
    : '';

  reader.innerHTML = `
    <div class="reader-header">
      <button type="button" id="readerBack" class="outline-btn">
        ${text('رجوع للقصص', 'Back to Stories')}
      </button>
    </div>

    ${imageHTML}

    <article class="reader-article">
      <h1>${escapeHTML(storyTitle(story))}</h1>
      <div id="readerControls"></div>
      <div id="readerText" class="reader-text">${escapeHTML(storyContent(story))}</div>
    </article>
  `;

  reader.classList.add('active');

  const cover = $('readerCover');
  if (cover && story.cover_image) {
    setImageWithFallback(cover, story.cover_image);
  }

  const controls = createReaderControls();
  $('readerControls').appendChild(controls);

  $('readerBack').onclick = () => {
    reader.classList.remove('active');
    if (explorerOpen) renderExplorer();
  };

  $('readerFontSelect').onchange = event => {
    changeReaderFont(event.target.value);
  };

  $('readerDecrease').onclick = () => changeReaderFontSize(-1);
  $('readerIncrease').onclick = () => changeReaderFontSize(1);

  applyReaderSettings();

  reader.scrollTop = 0;
  window.scrollTo(0, 0);
}

/* =========================================
   FOLDER NAVIGATION
========================================= */

function setupFolderNavigation() {
  const possibleContainers = [
    'foldersGrid',
    'folderGrid',
    'folders',
    'categories',
    'folderContainer'
  ];

  let container = null;

  for (const id of possibleContainers) {
    if ($(id)) {
      container = $(id);
      break;
    }
  }

  if (!container) {
    console.warn('Folder container not found in index.html');
    return;
  }

  container.innerHTML = FOLDERS.map(folder => `
    <button
      type="button"
      class="folder-card"
      data-folder-id="${folder.id}"
    >
      <span class="folder-icon">${folder.icon}</span>
      <span class="folder-title">${folderTitle(folder)}</span>
      <span class="folder-count">${getFolderStories(folder).length}</span>
    </button>
  `).join('');

  container.querySelectorAll('[data-folder-id]').forEach(button => {
    button.onclick = () => openFolder(button.dataset.folderId);
  });
}

/* =========================================
   RENDER HOME
========================================= */

function renderStories() {
  setupFolderNavigation();

  if (explorerOpen && currentFolder) {
    renderExplorer();
  }
}

/* =========================================
   ADMIN STORIES
========================================= */

async function loadAdminStories() {
  const container = $('adminStories');
  if (!container) return;

  if (!isAdmin) {
    container.textContent = text('هذه الصفحة للمدير فقط', 'Admin access only');
    return;
  }

  container.textContent = text('جارٍ تحميل القصص...', 'Loading stories...');

  const { data, error } = await db
    .from('stories')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    container.textContent = text('تعذر تحميل القصص: ', 'Could not load stories: ') + error.message;
    return;
  }

  if (!data || !data.length) {
    container.textContent = text('لا توجد قصص حتى الآن.', 'No stories yet.');
    return;
  }

  container.innerHTML = data.map(story => `
    <div class="admin-story-item" data-admin-story="${story.id}">
      <div>
        <strong>${escapeHTML(storyTitle(story))}</strong>
        <p>
          ${story.published
            ? text('منشورة', 'Published')
            : text('مسودة', 'Draft')}
        </p>
      </div>

      <div class="admin-story-actions">
        <button type="button" class="outline-btn toggle-publish">
          ${story.published
            ? text('إلغاء النشر', 'Unpublish')
            : text('نشر', 'Publish')}
        </button>

        <button type="button" class="outline-btn delete-story">
          ${text('حذف', 'Delete')}
        </button>
      </div>
    </div>
  `).join('');

  container.querySelectorAll('[data-admin-story]').forEach(item => {
    const storyId = item.dataset.adminStory;
    const story = data.find(entry => String(entry.id) === String(storyId));

    item.querySelector('.toggle-publish').onclick = async () => {
      if (!isAdmin) return;

      const { error: updateError } = await db
        .from('stories')
        .update({ published: !story.published })
        .eq('id', storyId);

      if (updateError) {
        showError(updateError.message);
        return;
      }

      await loadAdminStories();
      await loadStories();
    };

    item.querySelector('.delete-story').onclick = async () => {
      if (!isAdmin) return;

      const confirmed = confirm(text(
        'هل أنت متأكد من حذف هذه القصة؟',
        'Are you sure you want to delete this story?'
      ));

      if (!confirmed) return;

      const { error: deleteError } = await db
        .from('stories')
        .delete()
        .eq('id', storyId);

      if (deleteError) {
        showError(deleteError.message);
        return;
      }

      await loadAdminStories();
      await loadStories();
    };
  });
}

/* =========================================
   APP INITIALIZATION
========================================= */

async function initializeApp() {
  try {
    await checkAdmin();
    updateLoginButton();

    const cachedStories = getCachedStories();

    if (cachedStories !== null) {
      allStories = cachedStories;
      renderStories();
    }

    if (navigator.onLine) {
      await loadStories();
    }

    const authResult = await db.auth.getSession();

    if (authResult.data?.session?.user) {
      currentUser = authResult.data.session.user;
      await checkAdmin();
      updateLoginButton();
    }

    db.auth.onAuthStateChange(async (_event, session) => {
      currentUser = session?.user || null;

      if (currentUser) {
        await checkAdmin();
      } else {
        isAdmin = false;
      }

      updateLoginButton();
    });

    console.log('Qessat Masr initialized successfully');

  } catch (error) {
    console.error('App initialization error:', error);
  }
}

/* =========================================
   GLOBAL EVENTS
========================================= */

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    const reader = $('storyReader');

    if (reader?.classList.contains('active')) {
      reader.classList.remove('active');
    } else if (explorerOpen) {
      closeExplorer();
    }
  }
});

initializeApp();
