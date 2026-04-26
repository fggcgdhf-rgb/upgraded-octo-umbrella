/**
 * PhoneLife — SillyTavern Extension
 * A fully immersive phone simulator tailored per character
 * Version: 1.0.0
 */

(function () {
  "use strict";

  // ---- State ----
  const state = {
    open: false,
    activeTab: "home",     // home | ig | line | tiktok | twitter | notes | music | weather | pet | settings
    activeApp: null,       // which sub-screen is open
    currentConvo: null,    // current chat contact
    character: "",
    userName: "",
    petSelected: "🐻",
    petStats: { hunger: 80, happy: 70, clean: 90, energy: 60 },
    petMood: "happy",
    musicPlaying: false,
    musicCurrent: 0,
    volume: 70,
    storyViewing: null,
    calling: null,         // { name, emoji, type: 'audio'|'video' }
    // Per-character data (persisted in extension settings slot)
    data: {}
  };

  // ---- Helpers ----
  function getChar() {
    try {
      if (typeof getContext !== 'undefined') {
        const ctx = getContext();
        return ctx?.name || ctx?.characters?.[ctx?.characterId]?.name || "Character";
      }
    } catch(e) {}
    return "Character";
  }

  function getUser() {
    try {
      if (typeof getContext !== 'undefined') {
        const ctx = getContext();
        return ctx?.name2 || "You";
      }
    } catch(e) {}
    return "You";
  }

  function getCharData(char) {
    if (!state.data[char]) state.data[char] = {
      igPosts: [
        { id: 1, emoji: "🌸", caption: "วันสวยๆ~", likes: 142, liked: false, saved: false, comments: ["귀여워!", "สวยมากก"], location: "Café" },
        { id: 2, emoji: "🍵", caption: "ชาเย็นวันหยุด ☕", likes: 87, liked: false, saved: false, comments: ["อยากกินด้วย!"], location: "Home" }
      ],
      igStories: [
        { emoji: "🌙", caption: "คืนนี้ดาวสวยมาก...", seen: false },
        { emoji: "🎀", caption: "เสื้อใหม่! ชอบมั้ย?", seen: false }
      ],
      igFollowers: 1204,
      igFollowing: 382,
      lineMessages: [
        { from: "char", text: "สวัสดีค่า~ มีอะไรให้ช่วยมั้ย?", time: "10:24" }
      ],
      twitterPosts: [
        { text: "วันนี้ฟ้าสวยมากเลย อยากพาไปเดินเล่นจัง 🌤️", likes: 34, liked: false, rts: 5, rt: false, time: "2ชั่วโมงก่อน" },
        { text: "เพิ่งดูหนังจบ... อยากคุยด้วยจัง 🎬", likes: 12, liked: false, rts: 1, rt: false, time: "เมื่อวาน" }
      ],
      npcChats: []
    };
    return state.data[char];
  }

  function now() {
    const d = new Date();
    return `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}`;
  }

  function dateStr() {
    const d = new Date();
    const days = ["อาทิตย์","จันทร์","อังคาร","พุธ","พฤหัส","ศุกร์","เสาร์"];
    const months = ["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
    return `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()+543}`;
  }

  function showToast(msg) {
    let t = document.getElementById('pl-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'pl-toast';
      t.className = 'pl-toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('show'), 2500);
  }

  function callAI(prompt, systemPrompt) {
    const char = getChar();
    const user = getUser();
    const sys = systemPrompt || `คุณคือ ${char} ตอบสั้นๆ เป็นธรรมชาติ เหมือนพิมพ์ในมือถือ ไม่เกิน 2 ประโยค ใช้ภาษาที่ตัวละครใช้`;
    return fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 200,
        system: sys,
        messages: [{ role: "user", content: prompt }]
      })
    }).then(r => r.json()).then(d => {
      const text = d.content?.find(b => b.type === 'text')?.text || "...";
      return text;
    }).catch(() => "...");
  }

  // ---- Saved data (localStorage-free via extension settings if available, else in-memory) ----
  let _notes = [];
  let _playlist = [];
  let _userProfile = { wallpaper: "🌸", balance: "฿12,500.00", phone: "09x-xxx-xxxx" };
  let _petData = { name: "น้องหมี", emoji: "🐻", hunger: 80, happy: 70, clean: 90, energy: 60 };

  try {
    const saved = localStorage.getItem('phonelife_data');
    if (saved) {
      const p = JSON.parse(saved);
      _notes = p.notes || [];
      _playlist = p.playlist || [];
      if (p.userProfile) _userProfile = p.userProfile;
      if (p.petData) _petData = p.petData;
      if (p.charData) state.data = p.charData;
    }
  } catch(e) {}

  function saveAll() {
    try {
      localStorage.setItem('phonelife_data', JSON.stringify({
        notes: _notes,
        playlist: _playlist,
        userProfile: _userProfile,
        petData: _petData,
        charData: state.data
      }));
    } catch(e) {}
  }

  // ---- Build DOM ----
  function buildUI() {
    // Launcher button
    const launcher = document.createElement('button');
    launcher.id = 'phonelife-launcher';
    launcher.innerHTML = `<span class="pl-bear">🐻</span><span class="pl-badge">3</span>`;
    launcher.title = "PhoneLife";
    launcher.addEventListener('click', togglePhone);
    document.body.appendChild(launcher);

    // Overlay
    const overlay = document.createElement('div');
    overlay.id = 'pl-overlay';
    overlay.className = 'pl-overlay';
    overlay.addEventListener('click', closePhone);
    document.body.appendChild(overlay);

    // Phone
    const phone = document.createElement('div');
    phone.id = 'phonelife-phone';
    phone.innerHTML = buildPhoneHTML();
    document.body.appendChild(phone);

    bindEvents(phone);
    updateStatusBar();
    setInterval(updateStatusBar, 30000);
  }

  function buildPhoneHTML() {
    return `
      <div class="pl-status-bar">
        <span class="pl-time" id="pl-time">${now()}</span>
        <div class="pl-status-icons">
          <span>📶</span><span>🔋</span>
        </div>
      </div>
      <div class="pl-nav" id="pl-nav">
        <button class="pl-nav-btn active" data-tab="home"><span class="pl-nav-icon">📱</span>หน้าหลัก</button>
        <button class="pl-nav-btn" data-tab="notes"><span class="pl-nav-icon">📝</span>บันทึก</button>
        <button class="pl-nav-btn" data-tab="music"><span class="pl-nav-icon">🎵</span>เพลง</button>
        <button class="pl-nav-btn" data-tab="weather"><span class="pl-nav-icon">🌤️</span>สภาพอากาศ</button>
        <button class="pl-nav-btn" data-tab="pet"><span class="pl-nav-icon">🐾</span>เลี้ยงสัตว์</button>
      </div>
      <div class="pl-screen" id="pl-screen">
        ${buildHomePanel()}
        ${buildIGPanel()}
        ${buildLINEPanel()}
        ${buildTikTokPanel()}
        ${buildTwitterPanel()}
        ${buildSettingsPanel()}
        ${buildNotesPanel()}
        ${buildMusicPanel()}
        ${buildWeatherPanel()}
        ${buildPetPanel()}
        ${buildConvoPanel()}
      </div>
    `;
  }

  function buildHomePanel() {
    return `
    <div class="pl-app-panel active" id="panel-home">
      <div class="pl-home-screen">
        <div style="padding:8px 4px 12px;font-size:13px;font-weight:700;color:var(--pl-text-soft);">${dateStr()}</div>
        <div class="pl-home-grid">
          <button class="pl-app-icon" data-app="ig">
            <div class="pl-app-emoji bg-ig" id="ig-icon">📸<span class="pl-app-notif">2</span></div>
            <div class="pl-app-name">Instagram</div>
          </button>
          <button class="pl-app-icon" data-app="line">
            <div class="pl-app-emoji bg-line">💬<span class="pl-app-notif">1</span></div>
            <div class="pl-app-name">LINE</div>
          </button>
          <button class="pl-app-icon" data-app="tiktok">
            <div class="pl-app-emoji bg-tiktok">🎵</div>
            <div class="pl-app-name">TikTok</div>
          </button>
          <button class="pl-app-icon" data-app="twitter">
            <div class="pl-app-emoji bg-twitter">🐦</div>
            <div class="pl-app-name">Twitter/X</div>
          </button>
          <button class="pl-app-icon" data-app="settings">
            <div class="pl-app-emoji bg-settings">⚙️</div>
            <div class="pl-app-name">ตั้งค่า</div>
          </button>
        </div>
      </div>
    </div>`;
  }

  function buildIGPanel() {
    const char = getChar();
    const cd = getCharData(char);
    const storiesHTML = [
      `<div class="pl-story-item">
        <div class="pl-story-ring" data-story-own="1">
          <div class="pl-story-avatar">😊</div>
        </div>
        <div class="pl-story-name">สตอรี่ของฉัน</div>
      </div>`,
      ...cd.igStories.map((s,i) => `
        <div class="pl-story-item">
          <div class="pl-story-ring${s.seen?' seen':''}" data-story-idx="${i}">
            <div class="pl-story-avatar">${s.emoji}</div>
          </div>
          <div class="pl-story-name">${char.slice(0,8)}</div>
        </div>`)
    ].join('');

    const postsHTML = cd.igPosts.map((p,i) => `
      <div class="pl-ig-post">
        <div class="pl-post-header">
          <div class="pl-post-avatar">😊</div>
          <div>
            <div class="pl-post-username">${char.toLowerCase().replace(' ','_')}</div>
            <div class="pl-post-location">${p.location}</div>
          </div>
          <div class="pl-post-more">···</div>
        </div>
        <div class="pl-post-image">${p.emoji}</div>
        <div class="pl-post-actions">
          <button class="pl-post-action-btn${p.liked?' liked':''}" data-like-post="${i}">
            ${p.liked?'❤️':'🤍'}
          </button>
          <button class="pl-post-action-btn" data-open-convo="ig">💬</button>
          <button class="pl-post-action-btn pl-post-share">📤</button>
          <button class="pl-post-action-btn${p.saved?' saved':''}" data-save-post="${i}">
            ${p.saved?'🔖':'🏷️'}
          </button>
        </div>
        <div class="pl-post-likes">${p.likes + (p.liked?1:0)} likes</div>
        <div class="pl-post-caption"><span>${char}</span> ${p.caption}</div>
        <div class="pl-post-comments" data-open-convo="ig">ดูความคิดเห็น ${p.comments.length} รายการ</div>
      </div>`).join('');

    return `
    <div class="pl-app-panel" id="panel-ig">
      <div class="pl-ig-header">
        <div class="pl-ig-logo">Instagram</div>
        <div class="pl-ig-header-icons">
          <span>➕</span>
          <span data-open-convo="ig">✉️</span>
        </div>
      </div>
      <div class="pl-story-row">${storiesHTML}</div>
      ${postsHTML}
    </div>`;
  }

  function buildLINEPanel() {
    const char = getChar();
    return `
    <div class="pl-app-panel" id="panel-line">
      <div class="pl-line-header">
        <div class="pl-line-logo">LINE</div>
      </div>
      <div class="pl-chat-list" id="line-chat-list">
        <div class="pl-chat-item" data-open-convo="line">
          <div class="pl-chat-avatar">🧸</div>
          <div class="pl-chat-info">
            <div class="pl-chat-name">${char}</div>
            <div class="pl-chat-preview" id="line-preview">สวัสดีค่า~ มีอะไรให้ช่วยมั้ย?</div>
          </div>
          <div class="pl-chat-meta">
            <div class="pl-chat-time">${now()}</div>
            <div class="pl-chat-unread" id="line-unread">1</div>
          </div>
        </div>
      </div>
      <div style="padding:10px 14px;display:flex;gap:8px;">
        <button class="pl-call-btn audio" data-call="audio">📞 โทร</button>
        <button class="pl-call-btn video" data-call="video">📹 วิดีโอ</button>
      </div>
      <div style="padding:6px 14px;font-size:11px;color:var(--pl-text-soft);">📍 แชร์พิกัด · 📎 ส่งไฟล์ · 🎤 เสียง</div>
    </div>`;
  }

  function buildTikTokPanel() {
    const char = getChar();
    return `
    <div class="pl-app-panel" id="panel-tiktok">
      <div class="pl-tiktok-feed">
        <div style="display:flex;justify-content:space-between;padding:10px 14px 6px;background:#010101;">
          <span style="color:white;font-size:14px;font-weight:700;">สำหรับคุณ</span>
          <span style="color:white;opacity:0.7;font-size:14px;">กำลังติดตาม</span>
        </div>
        <div class="pl-tiktok-video">
          <div class="pl-tiktok-placeholder">🎬</div>
          <div class="pl-tiktok-overlay">
            <div class="pl-tiktok-user">@${char.toLowerCase().replace(' ','_')}</div>
            <div class="pl-tiktok-caption">วันนี้ทำอะไรดีนะ~ 🎵 ใส่ลิ้งก์เพลงเพื่อเล่น</div>
          </div>
          <div class="pl-tiktok-side">
            <div class="pl-tiktok-action"><div class="icon">🧸</div></div>
            <div class="pl-tiktok-action"><div class="icon">❤️</div><span>1.2K</span></div>
            <div class="pl-tiktok-action"><div class="icon">💬</div><span>234</span></div>
            <div class="pl-tiktok-action"><div class="icon">🔗</div><span>แชร์</span></div>
            <div class="pl-tiktok-action"><div class="icon">♫</div></div>
          </div>
        </div>
        <div style="display:flex;justify-content:space-around;padding:8px;background:#010101;">
          <span style="color:white;font-size:20px;">🏠</span>
          <span style="color:white;font-size:20px;">🔍</span>
          <span style="color:white;font-size:20px;background:white;color:#010101;width:28px;height:28px;border-radius:6px;display:flex;align-items:center;justify-content:center;">➕</span>
          <span style="color:white;font-size:20px;">📬</span>
          <span style="color:white;font-size:20px;">👤</span>
        </div>
      </div>
    </div>`;
  }

  function buildTwitterPanel() {
    const char = getChar();
    const cd = getCharData(char);
    const user = getUser();
    const tweetsHTML = cd.twitterPosts.map((t,i) => `
      <div class="pl-tweet">
        <div class="pl-tweet-header">
          <div class="pl-post-avatar" style="width:34px;height:34px;font-size:18px;border-color:var(--pl-blue);">🧸</div>
          <div>
            <div class="pl-tweet-name">${char}</div>
            <div class="pl-tweet-handle">@${char.toLowerCase().replace(' ','_')} · ${t.time}</div>
          </div>
        </div>
        <div class="pl-tweet-text">${t.text}</div>
        <div class="pl-tweet-actions">
          <button class="pl-tweet-action" data-tw-reply="${i}">💬 ${Math.floor(Math.random()*5)}</button>
          <button class="pl-tweet-action${t.rt?' liked':''}" data-tw-rt="${i}">🔁 ${t.rts}</button>
          <button class="pl-tweet-action${t.liked?' liked':''}" data-tw-like="${i}">
            ${t.liked?'❤️':'🤍'} ${t.likes}
          </button>
          <button class="pl-tweet-action">📤</button>
        </div>
      </div>`).join('');

    return `
    <div class="pl-app-panel" id="panel-twitter">
      <div class="pl-tw-header">
        <div class="pl-tw-logo">𝕏</div>
        <span style="font-size:20px;cursor:pointer;" data-tw-compose>✏️</span>
      </div>
      <div class="pl-compose" id="tw-compose-box" style="display:none;">
        <div class="pl-compose-row">
          <div class="pl-compose-avatar">😊</div>
          <textarea class="pl-compose-input" id="tw-compose-input" placeholder="มีอะไรอยากบอก?"></textarea>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:6px;margin-top:6px;">
          <span style="font-size:12px;color:var(--pl-text-soft);">🌐 สาธารณะ</span>
          <button class="pl-post-btn" id="tw-post-btn">โพสต์</button>
        </div>
      </div>
      <div id="tw-feed">${tweetsHTML}</div>
    </div>`;
  }

  function buildSettingsPanel() {
    const user = getUser();
    return `
    <div class="pl-app-panel" id="panel-settings">
      <div class="pl-settings">
        <div class="pl-settings-section">
          <div class="pl-settings-title">โปรไฟล์ของฉัน</div>
          <div class="pl-settings-card">
            <div class="pl-setting-row">
              <div class="pl-setting-icon">👤</div>
              <div class="pl-setting-label">ชื่อ</div>
              <div class="pl-setting-value" id="sett-username">${user}</div>
              <div class="pl-setting-arrow">›</div>
            </div>
            <div class="pl-setting-row">
              <div class="pl-setting-icon">📞</div>
              <div class="pl-setting-label">เบอร์โทร</div>
              <div class="pl-setting-value" id="sett-phone">${_userProfile.phone}</div>
            </div>
            <div class="pl-setting-row">
              <div class="pl-setting-icon">💳</div>
              <div class="pl-setting-label">ยอดเงินในบัญชี</div>
              <div class="pl-setting-value" id="sett-balance">${_userProfile.balance}</div>
            </div>
          </div>
        </div>
        <div class="pl-settings-section">
          <div class="pl-settings-title">การแสดงผล</div>
          <div class="pl-settings-card">
            <div class="pl-setting-row" id="wallpaper-row">
              <div class="pl-setting-icon">🖼️</div>
              <div class="pl-setting-label">วอลเปเปอร์</div>
              <div class="pl-setting-value" id="sett-wallpaper">${_userProfile.wallpaper}</div>
              <div class="pl-setting-arrow">›</div>
            </div>
            <div class="pl-setting-row">
              <div class="pl-setting-icon">🌙</div>
              <div class="pl-setting-label">โหมดกลางคืน</div>
              <div class="pl-toggle" id="dark-toggle"></div>
            </div>
          </div>
        </div>
        <div class="pl-settings-section">
          <div class="pl-settings-title">ประวัติการใช้จ่าย</div>
          <div class="pl-settings-card">
            <div class="pl-setting-row">
              <div class="pl-setting-icon">☕</div>
              <div class="pl-setting-label">Café</div>
              <div class="pl-setting-value">-฿120</div>
            </div>
            <div class="pl-setting-row">
              <div class="pl-setting-icon">🛍️</div>
              <div class="pl-setting-label">ช้อปปิ้ง</div>
              <div class="pl-setting-value">-฿850</div>
            </div>
            <div class="pl-setting-row">
              <div class="pl-setting-icon">💰</div>
              <div class="pl-setting-label">รับโอน</div>
              <div class="pl-setting-value" style="color:#06c755;">+฿3,000</div>
            </div>
          </div>
        </div>
      </div>
    </div>`;
  }

  function buildNotesPanel() {
    return `
    <div class="pl-app-panel" id="panel-notes">
      <div class="pl-notes">
        <div class="pl-section-header">
          <div class="pl-section-title">📝 บันทึก</div>
          <div class="pl-section-action">ล้างทั้งหมด</div>
        </div>
        <div class="pl-notes-list" id="notes-list"></div>
        <div class="pl-add-note">
          <textarea class="pl-note-input" id="note-input" placeholder="เพิ่มบันทึก... ตัวละครจะจำสิ่งนี้ไว้"></textarea>
          <button class="pl-add-btn" id="add-note-btn">➕ เพิ่ม</button>
        </div>
      </div>
    </div>`;
  }

  function buildMusicPanel() {
    return `
    <div class="pl-app-panel" id="panel-music">
      <div class="pl-music">
        <div class="pl-music-player">
          <div class="pl-music-art" id="music-art">🎵</div>
          <div class="pl-music-title" id="music-title">ยังไม่มีเพลง</div>
          <div class="pl-music-artist" id="music-artist">เพิ่มลิ้งก์ YouTube ด้านล่าง</div>
          <div class="pl-music-controls">
            <button class="pl-mc-btn" id="mc-prev">⏮</button>
            <button class="pl-mc-btn play-pause" id="mc-play">▶️</button>
            <button class="pl-mc-btn" id="mc-next">⏭</button>
          </div>
          <div class="pl-volume-row">
            <span class="pl-volume-icon">🔈</span>
            <input type="range" min="0" max="100" value="70" id="volume-slider">
            <span class="pl-volume-icon">🔊</span>
          </div>
        </div>
        <div class="pl-add-music">
          <input class="pl-url-input" id="music-url-input" placeholder="วางลิ้งก์ YouTube ที่นี่...">
          <button class="pl-url-add-btn" id="music-add-btn">➕ เพิ่ม</button>
        </div>
        <div class="pl-playlist" id="playlist-list"></div>
      </div>
    </div>`;
  }

  function buildWeatherPanel() {
    return `
    <div class="pl-app-panel" id="panel-weather">
      <div class="pl-weather">
        <div class="pl-weather-main">
          <div class="pl-weather-icon">⛅</div>
          <div class="pl-weather-temp">28°C</div>
          <div class="pl-weather-desc">มีเมฆบางส่วน · กรุงเทพฯ</div>
          <div class="pl-weather-meta">
            <div class="pl-weather-stat"><div class="pl-weather-stat-val">70%</div><div class="pl-weather-stat-label">ความชื้น</div></div>
            <div class="pl-weather-stat"><div class="pl-weather-stat-val">NE 12</div><div class="pl-weather-stat-label">ลม กม./ชม.</div></div>
            <div class="pl-weather-stat"><div class="pl-weather-stat-val">UV 6</div><div class="pl-weather-stat-label">ดัชนี UV</div></div>
          </div>
        </div>
        <div class="pl-weather-info-grid">
          <div class="pl-weather-card"><div class="pl-weather-card-icon">🌅</div><div class="pl-weather-card-label">พระอาทิตย์ขึ้น</div><div class="pl-weather-card-val">06:12 น.</div></div>
          <div class="pl-weather-card"><div class="pl-weather-card-icon">🌇</div><div class="pl-weather-card-label">พระอาทิตย์ตก</div><div class="pl-weather-card-val">18:34 น.</div></div>
          <div class="pl-weather-card"><div class="pl-weather-card-icon">🌧️</div><div class="pl-weather-card-label">โอกาสฝน</div><div class="pl-weather-card-val">20%</div></div>
          <div class="pl-weather-card"><div class="pl-weather-card-icon">👁️</div><div class="pl-weather-card-label">ทัศนวิสัย</div><div class="pl-weather-card-val">10 กม.</div></div>
        </div>
        <div style="padding:10px 4px 4px;font-size:11px;color:var(--pl-text-soft);text-align:center;">${dateStr()}</div>
      </div>
    </div>`;
  }

  function buildPetPanel() {
    return `
    <div class="pl-app-panel" id="panel-pet">
      <div class="pl-pet">
        <div class="pl-section-header">
          <div class="pl-section-title">🐾 เลี้ยงสัตว์แก้เบื่อ</div>
        </div>
        <div class="pl-pet-stage">
          <div class="pl-pet-bg-deco"></div>
          <span class="pl-pet-emoji happy" id="pet-emoji">${_petData.emoji}</span>
          <div class="pl-pet-name" id="pet-name">${_petData.name}</div>
          <div class="pl-pet-mood" id="pet-mood">😊 มีความสุข</div>
        </div>
        <div class="pl-pet-stats">
          <div class="pl-stat-row">
            <div class="pl-stat-icon">🍖</div>
            <div class="pl-stat-label">หิว</div>
            <div class="pl-stat-bar"><div class="pl-stat-fill" id="stat-hunger" style="width:${_petData.hunger}%;background:linear-gradient(90deg,#ffeaa7,#fdcb6e);"></div></div>
            <div class="pl-stat-val" id="stat-hunger-val">${_petData.hunger}%</div>
          </div>
          <div class="pl-stat-row">
            <div class="pl-stat-icon">💕</div>
            <div class="pl-stat-label">ความสุข</div>
            <div class="pl-stat-bar"><div class="pl-stat-fill" id="stat-happy" style="width:${_petData.happy}%;background:linear-gradient(90deg,#ffd3e8,#e84393);"></div></div>
            <div class="pl-stat-val" id="stat-happy-val">${_petData.happy}%</div>
          </div>
          <div class="pl-stat-row">
            <div class="pl-stat-icon">🛁</div>
            <div class="pl-stat-label">สะอาด</div>
            <div class="pl-stat-bar"><div class="pl-stat-fill" id="stat-clean" style="width:${_petData.clean}%;background:linear-gradient(90deg,#a8e6cf,#55efc4);"></div></div>
            <div class="pl-stat-val" id="stat-clean-val">${_petData.clean}%</div>
          </div>
          <div class="pl-stat-row">
            <div class="pl-stat-icon">⚡</div>
            <div class="pl-stat-label">พลังงาน</div>
            <div class="pl-stat-bar"><div class="pl-stat-fill" id="stat-energy" style="width:${_petData.energy}%;background:linear-gradient(90deg,#a0c8f4,#74b9ff);"></div></div>
            <div class="pl-stat-val" id="stat-energy-val">${_petData.energy}%</div>
          </div>
        </div>
        <div class="pl-pet-actions">
          <button class="pl-pet-action-btn btn-feed" data-pet-action="feed"><div class="btn-icon">🍖</div>ให้อาหาร</button>
          <button class="pl-pet-action-btn btn-bath" data-pet-action="bath"><div class="btn-icon">🛁</div>อาบน้ำ</button>
          <button class="pl-pet-action-btn btn-brush" data-pet-action="brush"><div class="btn-icon">🪮</div>แปรงขน</button>
          <button class="pl-pet-action-btn btn-play" data-pet-action="play"><div class="btn-icon">🎾</div>เล่นด้วย</button>
          <button class="pl-pet-action-btn btn-walk" data-pet-action="walk"><div class="btn-icon">🦮</div>พาเดิน</button>
          <button class="pl-pet-action-btn btn-tease" data-pet-action="tease"><div class="btn-icon">😜</div>แกล้ง</button>
        </div>
        <div style="margin-top:12px;">
          <div class="pl-settings-title" style="padding:0 4px 8px;">เลือกสัตว์เลี้ยง</div>
          <div class="pl-pet-selector">
            ${['🐻','🐱','🐶','🐰','🦊','🐸','🐼','🐨','🦁','🐯'].map(e=>`<button class="pl-pet-opt${_petData.emoji===e?' selected':''}" data-pet-emoji="${e}">${e}</button>`).join('')}
          </div>
        </div>
      </div>
    </div>`;
  }

  function buildConvoPanel() {
    return `
    <div class="pl-app-panel" id="panel-convo">
      <div class="pl-convo-header">
        <button class="pl-convo-back" id="convo-back">‹</button>
        <div>
          <div class="pl-convo-name" id="convo-name">-</div>
          <div class="pl-convo-status">🟢 ออนไลน์</div>
        </div>
        <div class="pl-convo-actions">
          <span>📞</span><span>🎥</span>
        </div>
      </div>
      <div class="pl-messages" id="messages-list"></div>
      <div class="pl-msg-input-bar">
        <textarea class="pl-msg-input" id="msg-input" placeholder="พิมพ์ข้อความ..." rows="1"></textarea>
        <button class="pl-send-btn" id="send-msg-btn">➤</button>
      </div>
    </div>`;
  }

  // ---- Events ----
  function bindEvents(phone) {
    // Nav tabs
    phone.querySelectorAll('[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab, phone));
    });

    // App icons (home screen)
    phone.addEventListener('click', e => {
      const appBtn = e.target.closest('[data-app]');
      if (appBtn) openApp(appBtn.dataset.app, phone);

      // Open convo
      const convoBtn = e.target.closest('[data-open-convo]');
      if (convoBtn) openConvo(convoBtn.dataset.openConvo, phone);

      // Like post
      const likeBtn = e.target.closest('[data-like-post]');
      if (likeBtn) toggleLike(parseInt(likeBtn.dataset.likePost), phone);

      // Save post
      const saveBtn = e.target.closest('[data-save-post]');
      if (saveBtn) toggleSave(parseInt(saveBtn.dataset.savePost), phone);

      // Story
      const storyRing = e.target.closest('[data-story-idx]');
      if (storyRing) openStory(parseInt(storyRing.dataset.storyIdx));

      // Call
      const callBtn = e.target.closest('[data-call]');
      if (callBtn) openCall(callBtn.dataset.call);

      // Twitter compose toggle
      if (e.target.closest('[data-tw-compose]')) {
        const box = phone.querySelector('#tw-compose-box');
        box.style.display = box.style.display === 'none' ? 'block' : 'none';
      }

      // Twitter like
      const twLike = e.target.closest('[data-tw-like]');
      if (twLike) toggleTwLike(parseInt(twLike.dataset.twLike), phone);

      // Twitter RT
      const twRt = e.target.closest('[data-tw-rt]');
      if (twRt) toggleTwRt(parseInt(twRt.dataset.twRt), phone);

      // Twitter reply
      const twReply = e.target.closest('[data-tw-reply]');
      if (twReply) openConvo('twitter', phone);

      // Pet action
      const petAction = e.target.closest('[data-pet-action]');
      if (petAction) doPetAction(petAction.dataset.petAction);

      // Pet emoji selector
      const petEmoji = e.target.closest('[data-pet-emoji]');
      if (petEmoji) selectPet(petEmoji.dataset.petEmoji, phone);

      // Note delete
      const noteDel = e.target.closest('[data-del-note]');
      if (noteDel) deleteNote(parseInt(noteDel.dataset.delNote), phone);

      // Playlist delete
      const plDel = e.target.closest('[data-del-song]');
      if (plDel) deleteSong(parseInt(plDel.dataset.delSong), phone);

      // Playlist play
      const plPlay = e.target.closest('[data-play-song]');
      if (plPlay) playSong(parseInt(plPlay.dataset.playSong), phone);

      // Wallpaper
      if (e.target.closest('#wallpaper-row')) pickWallpaper(phone);

      // Dark toggle
      if (e.target.closest('#dark-toggle')) toggleDark(phone);

      // Convo back
      if (e.target.closest('#convo-back')) closeConvo(phone);
    });

    // Send message
    phone.querySelector('#send-msg-btn').addEventListener('click', () => sendMessage(phone));
    phone.querySelector('#msg-input').addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(phone); }
    });

    // Add note
    phone.querySelector('#add-note-btn').addEventListener('click', () => addNote(phone));

    // Music controls
    phone.querySelector('#mc-play').addEventListener('click', () => togglePlay(phone));
    phone.querySelector('#mc-prev').addEventListener('click', () => prevSong(phone));
    phone.querySelector('#mc-next').addEventListener('click', () => nextSong(phone));
    phone.querySelector('#volume-slider').addEventListener('input', e => {
      state.volume = parseInt(e.target.value);
    });
    phone.querySelector('#music-add-btn').addEventListener('click', () => addSong(phone));

    // Twitter post
    phone.querySelector('#tw-post-btn').addEventListener('click', () => postTweet(phone));

    renderNotes(phone);
    renderPlaylist(phone);
  }

  // ---- Tab switching ----
  function switchTab(tab, phone) {
    state.activeTab = tab;
    phone.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    phone.querySelectorAll('.pl-app-panel').forEach(p => p.classList.remove('active'));
    const target = phone.querySelector(`#panel-${tab}`);
    if (target) target.classList.add('active');
  }

  // ---- Open app from home screen ----
  function openApp(app, phone) {
    state.activeApp = app;
    phone.querySelectorAll('.pl-app-panel').forEach(p => p.classList.remove('active'));
    const target = phone.querySelector(`#panel-${app}`);
    if (target) {
      target.classList.add('active');
      // Hide nav, show back in app
      if (app !== 'home') {
        // refresh ig if needed
        if (app === 'ig') refreshIG(phone);
      }
    }
  }

  // ---- Refresh Instagram ----
  function refreshIG(phone) {
    // nothing heavy needed; DOM was built at init
  }

  // ---- Like/Save ----
  function toggleLike(idx, phone) {
    const char = getChar();
    const cd = getCharData(char);
    if (!cd.igPosts[idx]) return;
    cd.igPosts[idx].liked = !cd.igPosts[idx].liked;
    saveAll();
    const btn = phone.querySelector(`[data-like-post="${idx}"]`);
    if (btn) { btn.textContent = cd.igPosts[idx].liked ? '❤️' : '🤍'; btn.classList.toggle('liked', cd.igPosts[idx].liked); }
    const likesEl = btn?.closest('.pl-ig-post')?.querySelector('.pl-post-likes');
    if (likesEl) likesEl.textContent = `${cd.igPosts[idx].likes + (cd.igPosts[idx].liked?1:0)} likes`;
  }

  function toggleSave(idx, phone) {
    const char = getChar();
    const cd = getCharData(char);
    if (!cd.igPosts[idx]) return;
    cd.igPosts[idx].saved = !cd.igPosts[idx].saved;
    saveAll();
    const btn = phone.querySelector(`[data-save-post="${idx}"]`);
    if (btn) { btn.textContent = cd.igPosts[idx].saved ? '🔖' : '🏷️'; btn.classList.toggle('saved', cd.igPosts[idx].saved); }
    showToast(cd.igPosts[idx].saved ? '🔖 บันทึกโพสต์แล้ว' : 'ยกเลิกการบันทึก');
  }

  // ---- Twitter actions ----
  function toggleTwLike(idx, phone) {
    const char = getChar();
    const cd = getCharData(char);
    if (!cd.twitterPosts[idx]) return;
    cd.twitterPosts[idx].liked = !cd.twitterPosts[idx].liked;
    saveAll();
    const btn = phone.querySelector(`[data-tw-like="${idx}"]`);
    if (btn) { btn.innerHTML = `${cd.twitterPosts[idx].liked?'❤️':'🤍'} ${cd.twitterPosts[idx].likes + (cd.twitterPosts[idx].liked?1:0)}`; btn.classList.toggle('liked', cd.twitterPosts[idx].liked); }
  }

  function toggleTwRt(idx, phone) {
    const char = getChar();
    const cd = getCharData(char);
    if (!cd.twitterPosts[idx]) return;
    cd.twitterPosts[idx].rt = !cd.twitterPosts[idx].rt;
    cd.twitterPosts[idx].rts += cd.twitterPosts[idx].rt ? 1 : -1;
    saveAll();
    const btn = phone.querySelector(`[data-tw-rt="${idx}"]`);
    if (btn) btn.innerHTML = `🔁 ${cd.twitterPosts[idx].rts}`;
    showToast(cd.twitterPosts[idx].rt ? '🔁 รีทวิตแล้ว' : 'ยกเลิกรีทวิต');
  }

  function postTweet(phone) {
    const char = getChar();
    const cd = getCharData(char);
    const input = phone.querySelector('#tw-compose-input');
    if (!input.value.trim()) return;
    cd.twitterPosts.unshift({ text: input.value.trim(), likes: 0, liked: false, rts: 0, rt: false, time: 'เมื่อกี้' });
    saveAll();
    input.value = '';
    phone.querySelector('#tw-compose-box').style.display = 'none';
    // Re-render feed
    const feed = phone.querySelector('#tw-feed');
    if (feed) feed.innerHTML = cd.twitterPosts.map((t,i) => `
      <div class="pl-tweet">
        <div class="pl-tweet-header">
          <div class="pl-post-avatar" style="width:34px;height:34px;font-size:18px;border-color:var(--pl-blue);">😊</div>
          <div><div class="pl-tweet-name">${getUser()}</div><div class="pl-tweet-handle">@${getUser().toLowerCase()} · ${t.time}</div></div>
        </div>
        <div class="pl-tweet-text">${t.text}</div>
        <div class="pl-tweet-actions">
          <button class="pl-tweet-action" data-tw-reply="${i}">💬 0</button>
          <button class="pl-tweet-action" data-tw-rt="${i}">🔁 ${t.rts}</button>
          <button class="pl-tweet-action${t.liked?' liked':''}" data-tw-like="${i}">${t.liked?'❤️':'🤍'} ${t.likes}</button>
          <button class="pl-tweet-action">📤</button>
        </div>
      </div>`).join('');
    showToast('📢 โพสต์แล้ว!');
  }

  // ---- Conversation ----
  function openConvo(platform, phone) {
    state.currentConvo = platform;
    const char = getChar();
    const cd = getCharData(char);
    phone.querySelectorAll('.pl-app-panel').forEach(p => p.classList.remove('active'));
    phone.querySelector('#panel-convo').classList.add('active');
    phone.querySelector('#convo-name').textContent = char;

    // Clear unread badge
    if (platform === 'line') {
      const badge = phone.querySelector('#line-unread');
      if (badge) badge.style.display = 'none';
    }

    renderMessages(cd.lineMessages, phone);
  }

  function closeConvo(phone) {
    state.currentConvo = null;
    phone.querySelector('#panel-convo').classList.remove('active');
    const app = state.activeApp;
    if (app) {
      const target = phone.querySelector(`#panel-${app}`);
      if (target) target.classList.add('active');
    } else {
      phone.querySelector('#panel-home').classList.add('active');
    }
  }

  function renderMessages(msgs, phone) {
    const list = phone.querySelector('#messages-list');
    if (!list) return;
    list.innerHTML = msgs.map(m => `
      <div class="pl-msg ${m.from==='user'?'sent':'received'}">
        ${m.text}
        <div class="pl-msg-time">${m.time || now()}</div>
      </div>`).join('');
    list.scrollTop = list.scrollHeight;
  }

  async function sendMessage(phone) {
    const char = getChar();
    const cd = getCharData(char);
    const input = phone.querySelector('#msg-input');
    const text = input.value.trim();
    if (!text) return;

    cd.lineMessages.push({ from: 'user', text, time: now() });
    renderMessages(cd.lineMessages, phone);
    input.value = '';

    // AI reply
    const typingEl = document.createElement('div');
    typingEl.className = 'pl-msg received';
    typingEl.innerHTML = '...<div class="pl-msg-time">กำลังพิมพ์</div>';
    phone.querySelector('#messages-list').appendChild(typingEl);
    phone.querySelector('#messages-list').scrollTop = 99999;

    const reply = await callAI(text);
    typingEl.remove();
    cd.lineMessages.push({ from: 'char', text: reply, time: now() });
    renderMessages(cd.lineMessages, phone);
    saveAll();

    // Update LINE preview
    const preview = phone.querySelector('#line-preview');
    if (preview) preview.textContent = reply;
  }

  // ---- Story ----
  function openStory(idx) {
    const char = getChar();
    const cd = getCharData(char);
    const story = cd.igStories[idx];
    if (!story) return;
    story.seen = true;
    saveAll();

    const viewer = document.createElement('div');
    viewer.className = 'pl-story-viewer';
    viewer.id = 'pl-story-viewer';
    viewer.innerHTML = `
      <div class="pl-story-viewer-inner">
        <div class="pl-story-progress"><div class="pl-story-progress-bar"><div class="pl-story-progress-fill"></div></div></div>
        <div class="pl-story-header">
          <div class="pl-story-avatar" style="width:32px;height:32px;border-radius:50%;background:var(--pl-pink-soft);display:flex;align-items:center;justify-content:center;font-size:18px;border:2px solid var(--pl-pink);">${story.emoji}</div>
          <span style="color:white;font-size:13px;font-weight:700;">${char}</span>
          <span style="color:rgba(255,255,255,0.6);font-size:11px;">เมื่อกี้</span>
        </div>
        <button class="pl-story-close" id="story-close">✕</button>
        <div class="pl-story-content">${story.emoji}</div>
        <div class="pl-story-caption">${story.caption}</div>
      </div>`;
    document.body.appendChild(viewer);
    document.getElementById('story-close').addEventListener('click', () => viewer.remove());
    setTimeout(() => viewer.remove(), 5200);
  }

  // ---- Call ----
  function openCall(type) {
    const char = getChar();
    const calling = document.createElement('div');
    calling.className = 'pl-calling-screen';
    calling.id = 'pl-calling';
    calling.innerHTML = `
      <div style="text-align:center;">
        <div class="pl-calling-avatar">🧸</div>
        <div class="pl-calling-name">${char}</div>
        <div class="pl-calling-status">${type === 'video' ? '📹 วิดีโอคอล...' : '📞 กำลังโทร...'}</div>
      </div>
      <div style="text-align:center;color:rgba(255,255,255,0.5);font-size:12px;">00:00</div>
      <div class="pl-call-controls">
        <button class="pl-call-ctrl-btn mute">🔇</button>
        <button class="pl-call-ctrl-btn end" id="call-end">📵</button>
        <button class="pl-call-ctrl-btn speaker">🔊</button>
      </div>`;
    document.body.appendChild(calling);

    let sec = 0;
    const timer = setInterval(() => {
      sec++;
      const ts = calling.querySelector('div[style*="00:00"]');
      if (ts) ts.textContent = `${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`;
    }, 1000);

    calling.querySelector('#call-end').addEventListener('click', () => {
      clearInterval(timer);
      calling.remove();
    });
  }

  // ---- Notes ----
  function renderNotes(phone) {
    const list = phone.querySelector('#notes-list');
    if (!list) return;
    if (_notes.length === 0) {
      list.innerHTML = '<div class="pl-empty-state"><div class="pl-empty-icon">📝</div>ยังไม่มีบันทึก<br>เพิ่มโน้ตเพื่อให้ตัวละครจำ</div>';
      return;
    }
    list.innerHTML = _notes.map((n,i) => `
      <div class="pl-note-card">
        <button class="pl-note-del" data-del-note="${i}">✕</button>
        <div class="pl-note-text">${n.text}</div>
        <div class="pl-note-meta">${n.date}</div>
      </div>`).join('');
  }

  function addNote(phone) {
    const input = phone.querySelector('#note-input');
    if (!input.value.trim()) return;
    _notes.unshift({ text: input.value.trim(), date: dateStr() });
    input.value = '';
    saveAll();
    renderNotes(phone);
    showToast('📝 บันทึกแล้ว! ตัวละครจะจำสิ่งนี้');
  }

  function deleteNote(idx, phone) {
    _notes.splice(idx, 1);
    saveAll();
    renderNotes(phone);
  }

  // ---- Music ----
  function renderPlaylist(phone) {
    const list = phone.querySelector('#playlist-list');
    if (!list) return;
    if (_playlist.length === 0) {
      list.innerHTML = '<div class="pl-empty-state"><div class="pl-empty-icon">🎵</div>ยังไม่มีเพลง<br>วางลิ้งก์ YouTube ด้านบน</div>';
      return;
    }
    list.innerHTML = _playlist.map((s,i) => `
      <div class="pl-playlist-item${state.musicCurrent===i?' playing':''}" data-play-song="${i}">
        <div class="pl-playlist-num">${state.musicCurrent===i ? '▶' : i+1}</div>
        <div class="pl-playlist-info">
          <div class="pl-playlist-name">${s.title}</div>
          <div class="pl-playlist-ch">${s.channel}</div>
        </div>
        <button class="pl-playlist-del" data-del-song="${i}">✕</button>
      </div>`).join('');
  }

  function addSong(phone) {
    const input = phone.querySelector('#music-url-input');
    const url = input.value.trim();
    if (!url) return;
    const ytId = extractYTId(url);
    if (!ytId) { showToast('❌ ลิ้งก์ YouTube ไม่ถูกต้อง'); return; }

    showToast('⏳ กำลังโหลดข้อมูลเพลง...');
    // Use YouTube oEmbed for title
    fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${ytId}&format=json`)
      .then(r => r.json())
      .then(d => {
        _playlist.push({ title: d.title || 'เพลง', channel: d.author_name || 'YouTube', ytId, url });
        saveAll();
        input.value = '';
        renderPlaylist(phone);
        showToast(`🎵 เพิ่ม "${d.title}" แล้ว`);
        if (_playlist.length === 1) updateMusicPlayer(phone, 0);
      })
      .catch(() => {
        _playlist.push({ title: `เพลงที่ ${_playlist.length+1}`, channel: 'YouTube', ytId, url });
        saveAll();
        input.value = '';
        renderPlaylist(phone);
        showToast('🎵 เพิ่มเพลงแล้ว');
        if (_playlist.length === 1) updateMusicPlayer(phone, 0);
      });
  }

  function extractYTId(url) {
    const m = url.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : null;
  }

  function updateMusicPlayer(phone, idx) {
    if (!_playlist[idx]) return;
    state.musicCurrent = idx;
    const s = _playlist[idx];
    phone.querySelector('#music-title').textContent = s.title;
    phone.querySelector('#music-artist').textContent = s.channel;
    phone.querySelector('#music-art').textContent = '🎵';
    renderPlaylist(phone);
  }

  function togglePlay(phone) {
    state.musicPlaying = !state.musicPlaying;
    const btn = phone.querySelector('#mc-play');
    const art = phone.querySelector('#music-art');
    btn.textContent = state.musicPlaying ? '⏸️' : '▶️';
    if (art) { if (state.musicPlaying) art.classList.add('playing'); else art.classList.remove('playing'); }
    if (_playlist[state.musicCurrent]) {
      const s = _playlist[state.musicCurrent];
      if (state.musicPlaying) {
        showToast(`🎵 กำลังเล่น: ${s.title}`);
        // Open YouTube in small overlay hint
        window.open(`https://www.youtube.com/watch?v=${s.ytId}`, '_blank');
      }
    }
  }

  function prevSong(phone) {
    if (_playlist.length === 0) return;
    state.musicCurrent = (state.musicCurrent - 1 + _playlist.length) % _playlist.length;
    updateMusicPlayer(phone, state.musicCurrent);
  }

  function nextSong(phone) {
    if (_playlist.length === 0) return;
    state.musicCurrent = (state.musicCurrent + 1) % _playlist.length;
    updateMusicPlayer(phone, state.musicCurrent);
  }

  function playSong(idx, phone) {
    updateMusicPlayer(phone, idx);
    state.musicPlaying = true;
    const btn = phone.querySelector('#mc-play');
    if (btn) btn.textContent = '⏸️';
    const s = _playlist[idx];
    if (s) window.open(`https://www.youtube.com/watch?v=${s.ytId}`, '_blank');
  }

  function deleteSong(idx, phone) {
    _playlist.splice(idx, 1);
    if (state.musicCurrent >= _playlist.length) state.musicCurrent = Math.max(0, _playlist.length - 1);
    saveAll();
    renderPlaylist(phone);
    if (_playlist.length > 0) updateMusicPlayer(phone, state.musicCurrent);
    else { phone.querySelector('#music-title').textContent = 'ยังไม่มีเพลง'; phone.querySelector('#music-artist').textContent = 'เพิ่มลิ้งก์ YouTube ด้านล่าง'; }
  }

  // ---- Pet ----
  function doPetAction(action) {
    const msgs = {
      feed: ['🍖 น้องกินอิ่มแล้ว~', '😋 อร่อยมากเลย!'],
      bath: ['🛁 สะอาดหอมๆ~', '🚿 สดชื่นมากเลย!'],
      brush: ['🪮 ขนสวยมาก!', '✨ นุ่มฟูเลย!'],
      play: ['🎾 สนุกมากเลย~', '😄 เล่นด้วยอีกนะ!'],
      walk: ['🦮 ยินดีมากเลย~', '🌳 อากาศดีจัง!'],
      tease: ['😤 หยุดนะ!', '😾 ทำไมแกล้งงง']
    };
    const effects = {
      feed: { hunger: 25, happy: 5 },
      bath: { clean: 30, happy: 5 },
      brush: { clean: 15, happy: 10 },
      play: { happy: 20, energy: -10, hunger: -5 },
      walk: { happy: 15, energy: -15, hunger: -10 },
      tease: { happy: -15 }
    };
    const eff = effects[action] || {};
    for (const [k, v] of Object.entries(eff)) {
      _petData[k] = Math.min(100, Math.max(0, (_petData[k] || 50) + v));
    }
    saveAll();
    updatePetStats();
    const msg = msgs[action];
    showToast(msg[Math.floor(Math.random()*msg.length)]);
    const emoji = document.getElementById('pet-emoji');
    if (emoji) { emoji.classList.add('happy'); setTimeout(() => emoji.classList.remove('happy'), 600); }
  }

  function updatePetStats() {
    const keys = ['hunger','happy','clean','energy'];
    keys.forEach(k => {
      const fill = document.getElementById(`stat-${k}`);
      const val = document.getElementById(`stat-${k}-val`);
      if (fill) fill.style.width = `${_petData[k]}%`;
      if (val) val.textContent = `${_petData[k]}%`;
    });
    // Update mood
    const avg = (keys.reduce((s,k) => s + _petData[k], 0)) / keys.length;
    const moodEl = document.getElementById('pet-mood');
    if (moodEl) {
      if (avg > 80) moodEl.textContent = '😄 สุขใจมากเลย!';
      else if (avg > 60) moodEl.textContent = '😊 มีความสุข';
      else if (avg > 40) moodEl.textContent = '😐 พอใช้';
      else moodEl.textContent = '😢 ต้องการความรัก...';
    }
  }

  function selectPet(emoji, phone) {
    _petData.emoji = emoji;
    saveAll();
    const petEmoji = document.getElementById('pet-emoji');
    if (petEmoji) petEmoji.textContent = emoji;
    phone.querySelectorAll('.pl-pet-opt').forEach(b => b.classList.toggle('selected', b.dataset.petEmoji === emoji));
    showToast(`${emoji} เลือกน้องใหม่แล้ว!`);
  }

  // ---- Settings ----
  function pickWallpaper(phone) {
    const options = ['🌸','🌊','🌙','🌈','⭐','🌺','🦋','🌿','☁️','🎀'];
    const next = options[(options.indexOf(_userProfile.wallpaper) + 1) % options.length];
    _userProfile.wallpaper = next;
    saveAll();
    phone.querySelector('#sett-wallpaper').textContent = next;
    document.getElementById('phonelife-phone').style.backgroundImage = `radial-gradient(ellipse at 30% 30%, rgba(255,255,255,0.1) 0%, transparent 60%)`;
    showToast(`🖼️ วอลเปเปอร์: ${next}`);
  }

  function toggleDark(phone) {
    const toggle = phone.querySelector('#dark-toggle');
    if (!toggle) return;
    toggle.classList.toggle('on');
    const isDark = toggle.classList.contains('on');
    const p = document.getElementById('phonelife-phone');
    if (isDark) {
      p.style.background = 'linear-gradient(145deg, #1a1228 0%, #120d20 50%, #0d1228 100%)';
      p.style.setProperty('--pl-text', '#e8d8f8');
      p.style.setProperty('--pl-text-soft', '#9b80b0');
      p.style.setProperty('--pl-bg', '#1a1228');
    } else {
      p.style.background = '';
      p.style.removeProperty('--pl-text');
      p.style.removeProperty('--pl-bg');
    }
    showToast(isDark ? '🌙 โหมดกลางคืน' : '☀️ โหมดปกติ');
  }

  // ---- Toggle phone ----
  function togglePhone() {
    state.open = !state.open;
    const phone = document.getElementById('phonelife-phone');
    const overlay = document.getElementById('pl-overlay');
    const launcher = document.getElementById('phonelife-launcher');
    phone.classList.toggle('visible', state.open);
    overlay.classList.toggle('visible', state.open);
    launcher.classList.toggle('open', state.open);
  }

  function closePhone() {
    state.open = false;
    document.getElementById('phonelife-phone')?.classList.remove('visible');
    document.getElementById('pl-overlay')?.classList.remove('visible');
    document.getElementById('phonelife-launcher')?.classList.remove('open');
  }

  function updateStatusBar() {
    const el = document.getElementById('pl-time');
    if (el) el.textContent = now();
  }

  // ---- Init ----
  function init() {
    if (document.getElementById('phonelife-launcher')) return;
    buildUI();
    console.log('[PhoneLife] Extension loaded ✓');
  }

  // Wait for page ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Also hook into SillyTavern's event system if available
  try {
    if (typeof eventSource !== 'undefined' && typeof event_types !== 'undefined') {
      eventSource.on(event_types.CHAT_CHANGED, () => {
        const phone = document.getElementById('phonelife-phone');
        if (phone) {
          const char = getChar();
          // Refresh per-character data
          const panel = phone.querySelector('#panel-convo');
          if (panel) panel.querySelector('#convo-name') && (phone.querySelector('#convo-name').textContent = char);
        }
      });
    }
  } catch(e) {}

})();
