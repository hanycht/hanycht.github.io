const content = document.getElementById("content");
let collectionsPayload = null;
let currentLanguage = "en";

const UI_TEXT = {
  en: {
    "nav.home": "Home",
    "nav.posts": "Posts",
    "nav.collections": "Collections",
    "status.loading": "Loading collections...",
    "status.unable": "Unable to load collections right now. Please refresh or try again later.",
    "status.notFound": "We couldn't find that collection. Try another one.",
    "status.empty": "No collections match this topic yet.",
    "filter.all": "All",
    "list.back": "Back to collections",
    "detail.article": "About the collection",
    "detail.commentary": "Editorial commentary",
    "detail.media": "Selected media",
    "detail.comments": "From the author's comments",
    "detail.incomplete": "Translation incomplete: this collection is not yet a completed bilingual article.",
    title: "Taras Photos - Collections",
  },
  uk: {
    "nav.home": "Головна",
    "nav.posts": "Пости",
    "nav.collections": "Колекції",
    "status.loading": "Завантаження колекцій...",
    "status.unable": "Не вдалося завантажити колекції. Оновіть сторінку або спробуйте пізніше.",
    "status.notFound": "Не вдалося знайти цю колекцію. Спробуйте іншу.",
    "status.empty": "Колекцій за цією темою ще немає.",
    "filter.all": "Усі",
    "list.back": "Назад до колекцій",
    "detail.article": "Про колекцію",
    "detail.commentary": "Редакторський коментар",
    "detail.media": "Обрані матеріали",
    "detail.comments": "З коментарів автора",
    "detail.incomplete": "Переклад незавершений: ця колекція ще не є повною двомовною статтею.",
    title: "Taras Photos - Колекції",
  },
};

function t(key) {
  return (UI_TEXT[currentLanguage] && UI_TEXT[currentLanguage][key]) || UI_TEXT.en[key] || key;
}

function parseParams() {
  return new URLSearchParams(window.location.search);
}

function preferredLanguage() {
  const params = parseParams();
  const queryLanguage = params.get("lang");
  if (queryLanguage === "en" || queryLanguage === "uk") {
    return queryLanguage;
  }
  try {
    const stored = window.localStorage.getItem("collections-language");
    if (stored === "en" || stored === "uk") {
      return stored;
    }
  } catch (error) {
    // Local storage may be unavailable; fall back to English.
  }
  return "en";
}

function setLanguage(language, persist) {
  currentLanguage = language === "uk" ? "uk" : "en";
  if (persist) {
    try {
      window.localStorage.setItem("collections-language", currentLanguage);
    } catch (error) {
      // Ignore storage errors.
    }
  }
  document.documentElement.lang = currentLanguage;
  document.title = t("title");
  document.querySelectorAll("[data-i18n]").forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  document.querySelectorAll(".lang-button").forEach((button) => {
    const active = button.dataset.lang === currentLanguage;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

function renderMessage(message) {
  content.className = "status";
  content.textContent = message;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined && text !== null) {
    node.textContent = text;
  }
  return node;
}

function titleFor(collection, language) {
  const translations = collection.title_translations || {};
  const translated = translations[language];
  if (translated) {
    return translated;
  }
  const sourceLanguage = ((collection.content || {}).source || {}).language;
  if (sourceLanguage === language || !collection.title) {
    return collection.title || "Untitled collection";
  }
  return collection.title;
}

function textFor(collection, language) {
  const body = collection.content || {};
  const source = body.source || {};
  const translations = body.translations || {};
  if (source.language === language && source.text) {
    return source.text;
  }
  if (translations[language]) {
    return translations[language];
  }
  return source.text || translations.en || translations.uk || "";
}

function commentaryFor(collection, language) {
  const commentary = (collection.content || {}).commentary || {};
  if (commentary[language]) {
    return commentary[language];
  }
  return language === "en" ? commentary.uk || "" : commentary.en || "";
}

function visibleTags(collection) {
  return (collection.tags || []).filter((tag) => tag !== "sports");
}

function addTags(container, tags) {
  const tagList = el("div", "tag-list");
  (tags || []).forEach((tag) => {
    tagList.appendChild(el("span", "tag-chip", tag));
  });
  container.appendChild(tagList);
}

function collectionLink(collectionId, tag) {
  const params = new URLSearchParams();
  params.set("collection", collectionId);
  if (tag) {
    params.set("tag", tag);
  }
  return `collections.html?${params.toString()}`;
}

function sortByDate(collections) {
  return [...collections].sort((left, right) => {
    const leftDate = left.date || "";
    const rightDate = right.date || "";
    if (leftDate !== rightDate) {
      if (!leftDate) return 1;
      if (!rightDate) return -1;
      return rightDate.localeCompare(leftDate);
    }
    const leftTitle = titleFor(left, currentLanguage);
    const rightTitle = titleFor(right, currentLanguage);
    return leftTitle.localeCompare(rightTitle);
  });
}

function renderTagFilter(tagParam) {
  const tags = (collectionsPayload.tags || [])
    .map((entry) => entry.id)
    .filter((tag) => tag !== "sports");
  const filter = el("div", "tag-filter");
  const all = el("button", "tag-button", t("filter.all"));
  all.type = "button";
  if (!tagParam) {
    all.classList.add("active");
  }
  all.addEventListener("click", () => {
    window.location.assign("collections.html");
  });
  filter.appendChild(all);
  tags.forEach((tag) => {
    const button = el("button", "tag-button", tag);
    button.type = "button";
    if (tagParam === tag) {
      button.classList.add("active");
    }
    button.addEventListener("click", () => {
      window.location.assign(
        `collections.html?tag=${encodeURIComponent(tag)}`
      );
    });
    filter.appendChild(button);
  });
  return filter;
}

function renderList(tagParam) {
  const all = sortByDate(collectionsPayload.collections || []);
  const visible = tagParam
    ? all.filter((collection) => (collection.tags || []).includes(tagParam))
    : all;
  content.className = "";
  content.textContent = "";
  content.appendChild(renderTagFilter(tagParam));
  if (!visible.length) {
    content.appendChild(el("p", "status", t("status.empty")));
    return;
  }
  const list = el("div", "collection-list");
  visible.forEach((collection) => {
    const card = el("a", "collection-card");
    card.href = collectionLink(collection.id, tagParam);
    card.appendChild(el("h2", null, titleFor(collection, currentLanguage)));
    if (collection.date) {
      card.appendChild(el("p", "card-meta", collection.date));
    }
    addTags(card, visibleTags(collection));
    list.appendChild(card);
  });
  content.appendChild(list);
}

function renderTextSection(title, text) {
  if (!text) {
    return null;
  }
  const section = el("section", "article-section");
  section.appendChild(el("h2", null, title));
  section.appendChild(el("div", "article-text", text));
  return section;
}

function renderDetail(collection, tagParam) {
  content.className = "";
  content.textContent = "";
  const wrapper = el("article", "collection-detail");
  const back = el("a", "back-link", t("list.back"));
  back.href = tagParam
    ? `collections.html?tag=${encodeURIComponent(tagParam)}`
    : "collections.html";
  wrapper.appendChild(back);
  wrapper.appendChild(el("h1", null, titleFor(collection, currentLanguage)));
  if (collection.date) {
    wrapper.appendChild(el("p", "card-meta", collection.date));
  }
  addTags(wrapper, visibleTags(collection));
  if (!collection.bilingual_complete) {
    wrapper.appendChild(
      el("p", "incomplete-banner", t("detail.incomplete"))
    );
  }
  const sections = [
    renderTextSection(
      t("detail.article"),
      textFor(collection, currentLanguage)
    ),
    renderTextSection(
      t("detail.commentary"),
      commentaryFor(collection, currentLanguage)
    ),
  ];
  sections.forEach((section) => {
    if (section) {
      wrapper.appendChild(section);
    }
  });
  const media = collection.media || [];
  if (media.length) {
    const mediaSection = el("section", "article-section");
    mediaSection.appendChild(el("h2", null, t("detail.media")));
    const grid = el("div", "media-grid");
    media.forEach((item) => {
      const tile = el("div", "media-tile");
      const img = document.createElement("img");
      img.src = item.url;
      img.alt = item.alt || "";
      img.loading = "lazy";
      tile.appendChild(img);
      grid.appendChild(tile);
    });
    mediaSection.appendChild(grid);
    wrapper.appendChild(mediaSection);
  }
  const comments = collection.comments || [];
  if (comments.length) {
    const commentSection = el("section", "article-section");
    commentSection.appendChild(el("h2", null, t("detail.comments")));
    const list = el("ul", "comment-list");
    comments.forEach((comment) => {
      list.appendChild(el("li", null, comment.text || ""));
    });
    commentSection.appendChild(list);
    wrapper.appendChild(commentSection);
  }
  content.appendChild(wrapper);
}

function renderRoute() {
  if (!collectionsPayload) {
    return;
  }
  const params = parseParams();
  const tagParam = params.get("tag");
  const collectionId = params.get("collection");
  if (collectionId) {
    const match = (collectionsPayload.collections || []).find(
      (collection) => collection.id === collectionId
    );
    if (!match) {
      renderMessage(t("status.notFound"));
      return;
    }
    renderDetail(match, tagParam);
    return;
  }
  renderList(tagParam);
}

async function init() {
  setLanguage(preferredLanguage(), false);
  document.querySelectorAll(".lang-button").forEach((button) => {
    button.addEventListener("click", () => {
      setLanguage(button.dataset.lang, true);
      renderRoute();
    });
  });
  try {
    const response = await fetch("collections.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Fetch failed with status ${response.status}`);
    }
    collectionsPayload = await response.json();
    renderRoute();
  } catch (error) {
    renderMessage(t("status.unable"));
    console.error(error);
  }
}

init();
