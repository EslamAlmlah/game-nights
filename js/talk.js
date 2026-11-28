// Talk corner: questions and topics for nights you just want to chat. Shared between both devices, never repeats until a category is used up.
DATA.talk = DATA.talk || [];
const Talk = {
  cats: {
    deep: { e: "🌊", n: { en: "Deep", ar: "عميق" } },
    fun: { e: "😂", n: { en: "Fun & silly", ar: "ضحك وهبل" } },
    mem: { e: "📸", n: { en: "Memories", ar: "ذكريات" } },
    future: { e: "🔮", n: { en: "Future & dreams", ar: "المستقبل والأحلام" } },
    us: { e: "💞", n: { en: "Us two", ar: "نحنا الاتنين" } },
    wyr: { e: "🤔", n: { en: "Would you rather", ar: "شو بتفضّل" } },
    whatif: { e: "🪄", n: { en: "What if…", ar: "لو…" } },
    debate: { e: "🗣️", n: { en: "Topics & debates", ar: "مواضيع ونقاشات" } },
    values: { e: "🧭", n: { en: "Life & values", ar: "الحياة والقيم" } },
    quick: { e: "⚡", n: { en: "Quick-fire", ar: "أسئلة سريعة" } },
    own: { e: "✍️", n: { en: "Your own", ar: "أسئلتكم" } }
  },
  // Short stable id from the English text, so both devices agree without sending the question itself.
  hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); },
  _all: null,
  all() {
    if (!this._all) {
      const seen = new Set();
      this._all = DATA.talk.filter(q => { const k = q.en.trim().toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
        .map(q => ({ id: this.hash(q.en.trim().toLowerCase()), c: q.c, en: q.en, ar: q.ar }));
    }
    const own = Custom.list("talk").map(x => ({ id: "c" + x.id, c: "own", en: x.q, ar: x.q, by: x.by }));
    return this._all.concat(own);
  },
  st() { return App.store.talk || (App.store.talk = emptyTalk()); },
  isSeen(q) { const s = this.st(); return (s.seen[q.id] || 0) > (s.reset[q.c] || 0); },
  inCat(cat) { const a = this.all(); return cat === "all" ? a : cat === "fav" ? a.filter(q => this.isFav(q.id)) : a.filter(q => q.c === cat); },
  isFav(id) { const f = this.st().fav[id]; return !!(f && f.on); },
  byId(id) { return this.all().find(q => q.id === id); },
  left(cat) { return this.inCat(cat).filter(q => !this.isSeen(q)).length; },

  next(cat) {
    let pool = this.inCat(cat);
    if (!pool.length) { UI.toast(App.lang === "ar" ? "ما في أسئلة هون لسا" : "Nothing here yet", "bad"); return; }
    let fresh = pool.filter(q => !this.isSeen(q));
    const now = Date.now();
    if (!fresh.length && cat !== "fav") {
      // Everything in this category has been talked about: start it over.
      const cats = cat === "all" ? Object.keys(this.cats) : [cat];
      commit(st => cats.forEach(c => { st.talk.reset[c] = now; }));
      UI.toast(App.lang === "ar" ? "🎉 خلصتوا كل الأسئلة هون! منبلش من جديد" : "🎉 You've talked through all of these! Starting over", "gold");
      fresh = pool;
    }
    if (!fresh.length) fresh = pool;
    const cur = this.st().now.id;
    const q = rand(fresh.length > 1 ? fresh.filter(x => x.id !== cur) : fresh);
    commit(st => { st.talk.seen[q.id] = now + 1; st.talk.now = { id: q.id, by: App.me, u: now + 1 }; });
  },
  fav(id) { const on = !this.isFav(id); commit(st => { st.talk.fav[id] = { on, u: Date.now() }; }); },
  restart(cat) {
    const cats = cat === "all" ? Object.keys(this.cats) : [cat];
    commit(st => cats.forEach(c => { st.talk.reset[c] = Date.now(); }));
  }
};

Custom.types.talk = { e: "💬", n: { en: "Talk question", ar: "سؤال للدردشة" }, f: ["q"] };

UI.talkCat = LS.get("talkCat", "all");
UI.talk = function () {
  const ar = App.lang === "ar";
  const T = Talk, s = T.st(), cat = T.cats[UI.talkCat] || UI.talkCat === "fav" ? UI.talkCat : "all";
  const q = s.now.id ? T.byId(s.now.id) : null;
  const all = T.all(), total = all.length, seenN = all.filter(x => T.isSeen(x)).length;
  const favs = all.filter(x => T.isFav(x.id));
  const chip = (k, e, n) => {
    const left = T.left(k), tot = T.inCat(k).length;
    return `<button class="chip ${cat === k ? "on" : ""}" data-talkcat="${k}">${e} ${esc(n)} <small>${k === "fav" ? tot : left}</small></button>`;
  };
  const chips = chip("all", "🎲", ar ? "الكل" : "All")
    + Object.entries(T.cats).filter(([k]) => k !== "own" || T.inCat("own").length).map(([k, v]) => chip(k, v.e, L(v.n))).join("")
    + (favs.length ? chip("fav", "⭐", ar ? "المحفوظة" : "Saved") : "");
  const qc = q ? T.cats[q.c] : null;
  const card = q
    ? `<div class="talk-q"><div class="row"><span class="pill">${qc.e} ${esc(L(qc.n))}</span>
        <span class="muted small" style="margin-inline-start:auto">${PLAYERS[s.now.by] ? (ar ? "اختارو " : "picked by ") + PLAYERS[s.now.by].emoji : ""}</span></div>
        <p class="talk-text" dir="auto">${esc(L(q))}</p>
        <div class="row talk-btns"><button class="btn primary huge" data-local="talknext">➡️ ${ar ? "السؤال الجاي" : "Next question"}</button></div>
        <div class="row" style="justify-content:center"><button class="btn sm ${T.isFav(q.id) ? "primary" : ""}" data-talkfav="${q.id}">⭐ ${ar ? (T.isFav(q.id) ? "محفوظ" : "احفظ") : (T.isFav(q.id) ? "Saved" : "Save")}</button></div></div>`
    : `<div class="talk-q"><p class="talk-text">${ar ? "ما بدكم تلعبوا؟ ولا يهمكم. اسحبوا سؤال واحكوا 💬" : "Not in the mood to play? Pull a question and just talk 💬"}</p>
        <button class="btn primary huge" data-local="talknext">🎲 ${ar ? "اعطينا سؤال" : "Give us a question"}</button></div>`;
  const favList = favs.length ? `<section class="card"><details><summary><b>⭐ ${ar ? "الأسئلة المحفوظة" : "Saved questions"} (${favs.length})</b></summary>
      <ul class="hist">${favs.map(x => `<li><span dir="auto">${T.cats[x.c].e} ${esc(L(x))}</span><span></span><button class="btn ghost sm" data-talkfav="${x.id}">✖</button></li>`).join("")}</ul></details></section>` : "";
  return `<section class="card talk"><h3>💬 ${ar ? "ركن الدردشة" : "Talk corner"}</h3>
      <p class="muted small">${ar ? "سؤال واحد عالشاشتين. جاوبوا الاتنين، وبعدين السؤال الجاي. ما في سؤال بيتكرر لحتى تخلصوهن كلهن." : "One question on both screens. You both answer, then go to the next. No question repeats until you've used them all."}</p>
      ${card}
      <div class="talk-cats">${chips}</div>
      <p class="muted small">${ar ? `حكيتوا عن ${seenN} من ${total} سؤال` : `You've talked through ${seenN} of ${total} questions`}
      ${cat === "fav" ? "" : `· <button class="linkbtn" data-talkrestart="${cat}">${ar ? "ابدأ هالقسم من جديد" : "Restart this category"}</button>`}</p></section>
    ${favList}
    <p class="muted small" style="text-align:center">${ar ? "بدكم تضيفوا أسئلتكم؟ من ⚙️ المزيد ← ضيفوا أسئلتكم ← سؤال للدردشة" : "Want to add your own? ⚙️ More → Add your own → Talk question"}</p>`;
};

Actions.talknext = () => Talk.next((Talk.cats[UI.talkCat] || UI.talkCat === "fav") ? UI.talkCat : "all");

document.addEventListener("click", e => {
  const el = e.target.closest("[data-talkcat], [data-talkfav], [data-talkrestart]");
  if (!el) return;
  const d = el.dataset;
  if (d.talkcat) { UI.talkCat = d.talkcat; LS.set("talkCat", d.talkcat); UI.render(); }
  else if (d.talkfav) Talk.fav(d.talkfav);
  else if (d.talkrestart) { if (confirm(App.lang === "ar" ? "نرجع نشوف أسئلة هالقسم من جديد؟" : "Bring back all questions in this category?")) Talk.restart(d.talkrestart); }
});
