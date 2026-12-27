const content = document.getElementById("content");
const lightbox = document.getElementById("lightbox");
const lightboxImage = document.getElementById("lightbox-image");
const lightboxCounter = document.getElementById("lightbox-counter");
const lightboxCaption = document.getElementById("lightbox-caption");
const lightboxClose = document.getElementById("lightbox-close");
const lightboxPrev = document.getElementById("lightbox-prev");
const lightboxNext = document.getElementById("lightbox-next");

let topicsPayload = null;
let currentLanguage = "en";
let listState = { tag: null, search: "" };
let lightboxItems = [];
let lightboxIndex = 0;
let lightboxTrigger = null;

const UI_TEXT = {
  en: {
    "nav.home": "Home",
    "nav.posts": "Posts",
    "nav.topics": "Topics",
    "status.loading": "Loading topics...",
    "status.unable": "Unable to load topics right now. Please refresh or try again later.",
    "status.notFound": "We couldn't find that topic. Try another one.",
    "status.empty": "No topics match this search or tag yet.",
    "filter.all": "All",
    "search.label": "Search topics and sections",
    "search.placeholder": "Title, description, tag, date, or section text",
    "search.clear": "Clear",
    "search.clearLabel": "Clear search",
    "list.back": "Back to topics",
    "list.matchingSection": "Matching section:",
    "toc.title": "Sections",
    "toc.label": "Topic sections",
    "detail.description": "About the topic",
    "detail.article": "About the section",
    "detail.commentary": "Editorial commentary",
    "detail.media": "Media",
    "detail.comments": "From the author's comments",
    "detail.commentImage": "Image linked to comment",
    "detail.incomplete": "Translation incomplete: this section is not yet a completed bilingual article.",
    "lightbox.close": "Close",
    "lightbox.prev": "Previous",
    "lightbox.next": "Next",
    "lightbox.image": "Image",
    "lightbox.context": "Section",
    "lightbox.comment": "Comment",
    title: "Taras Photos - Topics",
  },
  uk: {
    "nav.home": "Головна",
    "nav.posts": "Пости",
    "nav.topics": "Теми",
    "status.loading": "Завантаження тем...",
    "status.unable": "Не вдалося завантажити теми. Оновіть сторінку або спробуйте пізніше.",
    "status.notFound": "Не вдалося знайти цю тему. Спробуйте іншу.",
    "status.empty": "Тем за цим пошуком або тегом ще немає.",
    "filter.all": "Усі",
    "search.label": "Пошук тем і розділів",
    "search.placeholder": "Назва, опис, тег, дата або текст розділу",
    "search.clear": "Очистити",
    "search.clearLabel": "Очистити пошук",
    "list.back": "Назад до тем",
    "list.matchingSection": "Відповідний розділ:",
    "toc.title": "Розділи",
    "toc.label": "Розділи теми",
    "detail.description": "Про тему",
    "detail.article": "Про розділ",
    "detail.commentary": "Редакторський коментар",
    "detail.media": "Матеріали",
    "detail.comments": "З коментарів автора",
    "detail.commentImage": "Зображення з коментаря",
    "detail.incomplete": "Переклад незавершений: цей розділ ще не є повною двомовною статтею.",
    "lightbox.close": "Закрити",
    "lightbox.prev": "Попереднє",
    "lightbox.next": "Наступне",
    "lightbox.image": "Зображення",
    "lightbox.context": "Розділ",
    "lightbox.comment": "Коментар",
    title: "Taras Photos - Теми",
  },
};

function t(key) {
  return (
    (UI_TEXT[currentLanguage] && UI_TEXT[currentLanguage][key]) ||
    UI_TEXT.en[key] ||
    key
  );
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
    const stored =
      window.localStorage.getItem("topics-language") ||
      window.localStorage.getItem("collections-language");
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
      window.localStorage.setItem("topics-language", currentLanguage);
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

function safeExternalUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  const candidate = trimmed.startsWith("www.") ? `https://${trimmed}` : trimmed;
  try {
    const parsed = new URL(candidate, window.location.href);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.href;
  } catch (error) {
    return null;
  }
}

function appendLinkified(container, text) {
  const value = String(text || "");
  if (!value) {
    return;
  }
  const pattern = /(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+)/gi;
  let cursor = 0;
  let match;
  while ((match = pattern.exec(value)) !== null) {
    if (match.index > cursor) {
      container.appendChild(document.createTextNode(value.slice(cursor, match.index)));
    }
    let raw = match[0];
    let trailing = "";
    while (/[),.;:!?\]}]$/.test(raw)) {
      trailing = raw.slice(-1) + trailing;
      raw = raw.slice(0, -1);
    }
    const href = raw ? safeExternalUrl(raw) : null;
    if (href) {
      const link = document.createElement("a");
      link.href = href;
      link.textContent = raw;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      container.appendChild(link);
    } else {
      container.appendChild(document.createTextNode(raw));
    }
    if (trailing) {
      container.appendChild(document.createTextNode(trailing));
    }
    cursor = match.index + match[0].length;
  }
  if (cursor < value.length) {
    container.appendChild(document.createTextNode(value.slice(cursor)));
  }
}

function titleFor(entity, language) {
  const translations = entity.title_translations || {};
  if (translations[language]) {
    return translations[language];
  }
  if (language === "uk" && translations.uk) {
    return translations.uk;
  }
  return entity.title || entity.id || "";
}

function descriptionFor(topic, language) {
  const translations = topic.description_translations || {};
  if (translations[language]) {
    return translations[language];
  }
  return topic.description || "";
}

function textFor(section, language) {
  const body = section.content || {};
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

function commentaryFor(section, language) {
  const commentary = (section.content || {}).commentary || {};
  if (commentary[language]) {
    return commentary[language];
  }
  return language === "en" ? commentary.uk || "" : commentary.en || "";
}

function visibleTags(entity) {
  return (entity.tags || []).filter((tag) => tag !== "sports");
}

function humanizeTag(tag) {
  return String(tag || "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .trim();
}

function tagLabel(tag) {
  const labels =
    (topicsPayload && topicsPayload.tag_labels) || {};
  const names = labels[tag] || {};
  if (names[currentLanguage]) {
    return names[currentLanguage];
  }
  if (names.en) {
    return names.en;
  }
  return humanizeTag(tag);
}

function dateSpan(topic) {
  const start = topic.date_start || topic.date_end || "";
  const end = topic.date_end || topic.date_start || "";
  if (!start && !end) {
    return "";
  }
  if (!start || !end || start === end) {
    return start || end;
  }
  return `${start} – ${end}`;
}

function topicDate(topic) {
  return topic.date_end || topic.date_start || "";
}

function sortTopics(topics) {
  return [...topics].sort((left, right) => {
    const leftDate = topicDate(left);
    const rightDate = topicDate(right);
    if (leftDate !== rightDate) {
      if (!leftDate) return 1;
      if (!rightDate) return -1;
      return rightDate.localeCompare(leftDate);
    }
    return titleFor(left, currentLanguage).localeCompare(
      titleFor(right, currentLanguage)
    );
  });
}

function topicLink(topicId, tag, search) {
  const params = new URLSearchParams();
  params.set("topic", topicId);
  if (tag) {
    params.set("tag", tag);
  }
  if (search) {
    params.set("search", search);
  }
  return `topics.html?${params.toString()}`;
}

function sectionMediaItems(section) {
  const items = [];
  const seen = new Map();
  const add = (media, commentText) => {
    if (!media || !media.url) {
      return;
    }
    const existing = seen.get(media.url);
    if (existing) {
      if (commentText && !existing.commentText) {
        existing.commentText = commentText;
      }
      return;
    }
    const item = {
      ...media,
      sectionId: section.id,
      sectionTitle: titleFor(section, currentLanguage),
      commentText: commentText || "",
    };
    seen.set(media.url, item);
    items.push(item);
  };
  (section.media || []).forEach((media) => add(media, ""));
  (section.comments || []).forEach((comment) => {
    (comment.media || []).forEach((media) =>
      add(media, comment.text || "")
    );
    if (comment.media_url) {
      add(
        {
          url: comment.media_url,
          alt: "",
          width: null,
          height: null,
        },
        comment.text || ""
      );
    }
  });
  return items;
}

function topicMediaItems(topic) {
  const items = [];
  const seen = new Set();
  (topic.sections || []).forEach((section) => {
    sectionMediaItems(section).forEach((item) => {
      if (seen.has(item.url)) {
        return;
      }
      seen.add(item.url);
      items.push(item);
    });
  });
  return items;
}

function syncLanguageUrl() {
  if (window.location.protocol === "file:") {
    return;
  }
  const url = new URL(window.location.href);
  if (currentLanguage === "en") {
    url.searchParams.delete("lang");
  } else {
    url.searchParams.set("lang", currentLanguage);
  }
  window.history.replaceState(null, "", url.toString());
}

function syncListUrl() {
  if (window.location.protocol === "file:") {
    return;
  }
  const params = new URLSearchParams();
  if (listState.tag) {
    params.set("tag", listState.tag);
  }
  if (listState.search.trim()) {
    params.set("search", listState.search.trim());
  }
  if (currentLanguage !== "en") {
    params.set("lang", currentLanguage);
  }
  const query = params.toString();
  const target = `topics.html${query ? `?${query}` : ""}`;
  if (window.location.pathname.endsWith("topics.html")) {
    window.history.replaceState(null, "", target);
  }
}

function renderTopicListResults() {
  const results = document.getElementById("list-results");
  if (!results) {
    return;
  }
  results.textContent = "";
  const query = listState.search.trim().toLowerCase();
  const topics = sortTopics(topicsPayload.topics || []);
  const visible = [];
  topics.forEach((topic) => {
    if (listState.tag && !(topic.tags || []).includes(listState.tag)) {
      return;
    }
    const localizedTitle = titleFor(topic, currentLanguage);
    const localizedDescription = descriptionFor(topic, currentLanguage);
    const topicFields = [
      localizedTitle,
      localizedDescription,
      ...(topic.tags || []),
      ...(topic.tags || []).map((tag) => tagLabel(tag)),
      topic.date_start || "",
      topic.date_end || "",
      dateSpan(topic),
    ];
    let matchedSection = "";
    if (query) {
      let direct = topicFields.some((field) =>
        String(field || "").toLowerCase().includes(query)
      );
      if (!direct) {
        for (const section of topic.sections || []) {
          const sectionFields = [
            titleFor(section, currentLanguage),
            textFor(section, currentLanguage),
            commentaryFor(section, currentLanguage),
            ...(section.tags || []),
            ...(section.tags || []).map((tag) => tagLabel(tag)),
            section.date || "",
            ...(section.comments || []).map((comment) => comment.text || ""),
          ];
          if (
            sectionFields.some((field) =>
              String(field || "").toLowerCase().includes(query)
            )
          ) {
            matchedSection = titleFor(section, currentLanguage);
            direct = true;
            break;
          }
        }
      }
      if (!direct) {
        return;
      }
    }
    visible.push({ topic, matchedSection });
  });
  if (!visible.length) {
    results.appendChild(el("p", "status", t("status.empty")));
    return;
  }
  const list = el("div", "topic-list");
  visible.forEach(({ topic, matchedSection }) => {
    const card = el("div", "topic-card");
    const heading = el("h2");
    const headingLink = el("a", null, titleFor(topic, currentLanguage));
    headingLink.href = topicLink(topic.id, listState.tag, listState.search);
    heading.appendChild(headingLink);
    card.appendChild(heading);
    const span = dateSpan(topic);
    if (span) {
      card.appendChild(el("p", "card-meta", span));
    }
    const description = descriptionFor(topic, currentLanguage);
    if (description) {
      const desc = el("p", "card-description");
      appendLinkified(desc, description);
      card.appendChild(desc);
    }
    if (matchedSection) {
      card.appendChild(
        el(
          "p",
          "card-match",
          `${t("list.matchingSection")} ${matchedSection}`
        )
      );
    }
    const previewMedia = topicMediaItems(topic).slice(0, 3);
    if (previewMedia.length) {
      const preview = el("div", "topic-preview");
      previewMedia.forEach((media) => {
        const img = document.createElement("img");
        img.src = media.url;
        img.alt = media.alt || "";
        img.loading = "lazy";
        preview.appendChild(img);
      });
      card.appendChild(preview);
    }
    const tags = visibleTags(topic);
    if (tags.length) {
      const tagList = el("div", "tag-list");
      tags.forEach((tag) =>
        tagList.appendChild(el("span", "tag-chip", tagLabel(tag)))
      );
      card.appendChild(tagList);
    }
    list.appendChild(card);
  });
  results.appendChild(list);
}

function renderTagFilter() {
  const filter = el("div", "tag-filter");
  const all = el("button", "tag-button", t("filter.all"));
  all.type = "button";
  if (!listState.tag) {
    all.classList.add("active");
  }
  all.addEventListener("click", () => {
    listState.tag = null;
    syncListUrl();
    renderListView(undefined, undefined, false);
  });
  filter.appendChild(all);
  const tags = (topicsPayload.tags || [])
    .map((entry) => entry.id)
    .filter((tag) => tag !== "sports");
  tags.forEach((tag) => {
    const button = el("button", "tag-button", tagLabel(tag));
    button.type = "button";
    button.dataset.tag = tag;
    if (listState.tag === tag) {
      button.classList.add("active");
    }
    button.addEventListener("click", () => {
      listState.tag = tag;
      syncListUrl();
      renderListView(undefined, undefined, false);
    });
    filter.appendChild(button);
  });
  return filter;
}

function renderListView(tagParam, searchParam, focusSearch = true) {
  if (tagParam !== undefined) {
    listState.tag = tagParam || null;
  }
  if (searchParam !== undefined) {
    listState.search = searchParam || "";
  }
  content.className = "";
  content.textContent = "";
  const searchRow = el("div", "search-row");
  const label = el("label", "search-label", t("search.label"));
  label.htmlFor = "topic-search";
  const controls = el("div", "search-controls");
  const input = el("input", "search-input");
  input.id = "topic-search";
  input.type = "search";
  input.placeholder = t("search.placeholder");
  input.value = listState.search;
  input.autocomplete = "off";
  const clearButton = el("button", "search-clear", t("search.clear"));
  clearButton.type = "button";
  clearButton.setAttribute("aria-label", t("search.clearLabel"));
  const updateClearVisibility = () => {
    clearButton.hidden = !input.value;
  };
  input.addEventListener("input", () => {
    listState.search = input.value;
    updateClearVisibility();
    syncListUrl();
    renderTopicListResults();
  });
  clearButton.addEventListener("click", () => {
    input.value = "";
    listState.search = "";
    updateClearVisibility();
    syncListUrl();
    renderTopicListResults();
    input.focus();
  });
  updateClearVisibility();
  controls.appendChild(input);
  controls.appendChild(clearButton);
  searchRow.appendChild(label);
  searchRow.appendChild(controls);
  content.appendChild(searchRow);
  content.appendChild(renderTagFilter());
  const results = el("div");
  results.id = "list-results";
  content.appendChild(results);
  renderTopicListResults();
  if (focusSearch) {
    input.focus({ preventScroll: true });
  }
}

function renderTextBlock(container, heading, text) {
  if (!text) {
    return;
  }
  container.appendChild(el("h3", null, heading));
  const body = el("div", "article-text");
  appendLinkified(body, text);
  container.appendChild(body);
}

function openLightbox(items, index, trigger) {
  if (!items || !items.length) {
    return;
  }
  lightboxItems = items;
  lightboxIndex = Math.max(0, Math.min(index, items.length - 1));
  lightboxTrigger = trigger || document.activeElement;
  lightbox.hidden = false;
  document.body.style.overflow = "hidden";
  renderLightbox();
  lightboxClose.focus();
}

function closeLightbox() {
  if (lightbox.hidden) {
    return;
  }
  lightbox.hidden = true;
  document.body.style.overflow = "";
  if (lightboxTrigger && typeof lightboxTrigger.focus === "function") {
    lightboxTrigger.focus();
  }
  lightboxTrigger = null;
}

function renderLightbox() {
  if (!lightboxItems.length) {
    return;
  }
  const item = lightboxItems[lightboxIndex];
  lightboxImage.src = item.url;
  lightboxImage.alt = item.alt || "";
  lightboxCounter.textContent = `${lightboxIndex + 1} / ${
    lightboxItems.length
  }`;
  const hasMultiple = lightboxItems.length > 1;
  lightboxPrev.hidden = !hasMultiple;
  lightboxNext.hidden = !hasMultiple;
  lightboxCaption.textContent = "";
  if (item.commentText) {
    lightboxCaption.appendChild(
      el("span", "lightbox-context", `${t("lightbox.comment")}: `)
    );
    appendLinkified(lightboxCaption, item.commentText);
  }
  if (item.alt) {
    const altText = el("span", "lightbox-context", item.alt);
    lightboxCaption.appendChild(altText);
  }
  if (item.sectionTitle) {
    lightboxCaption.appendChild(
      el(
        "span",
        "lightbox-context",
        `${t("lightbox.context")}: ${item.sectionTitle}`
      )
    );
  }
}

function stepLightbox(delta) {
  if (!lightboxItems.length) {
    return;
  }
  lightboxIndex =
    (lightboxIndex + delta + lightboxItems.length) % lightboxItems.length;
  renderLightbox();
}

function trapLightboxFocus(event) {
  if (lightbox.hidden || event.key !== "Tab") {
    return;
  }
  const focusable = [
    lightboxClose,
    lightboxPrev,
    lightboxNext,
  ].filter((node) => !node.hidden);
  if (!focusable.length) {
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function commentMedia(comment) {
  const items = [];
  (comment.media || []).forEach((media) => {
    if (media && media.url) {
      items.push(media);
    }
  });
  if (!items.length && comment.media_url) {
    items.push({ url: comment.media_url, alt: "" });
  }
  return items;
}

function renderDetail(topic, tagParam, targetSection) {
  content.className = "";
  content.textContent = "";
  const wrapper = el("article", "topic-detail");
  const back = el("a", "back-link", t("list.back"));
  back.href = tagParam
    ? `topics.html?tag=${encodeURIComponent(tagParam)}`
    : "topics.html";
  wrapper.appendChild(back);
  wrapper.appendChild(el("h1", null, titleFor(topic, currentLanguage)));
  const span = dateSpan(topic);
  if (span) {
    wrapper.appendChild(el("p", "card-meta", span));
  }
  const tags = visibleTags(topic);
  if (tags.length) {
    const tagList = el("div", "tag-list");
    tags.forEach((tag) =>
      tagList.appendChild(el("span", "tag-chip", tagLabel(tag)))
    );
    wrapper.appendChild(tagList);
  }

  const allMedia = topicMediaItems(topic);
  if (allMedia.length) {
    const stripWrap = el("div", "topic-strip-wrap");
    const strip = el("div", "topic-strip");
    strip.setAttribute("role", "list");
    allMedia.forEach((item, index) => {
      const button = el("button", "strip-item");
      button.type = "button";
      button.setAttribute("role", "listitem");
      button.setAttribute(
        "aria-label",
        `${t("lightbox.image")} ${index + 1} / ${allMedia.length}: ${
          item.sectionTitle || ""
        }`
      );
      const img = document.createElement("img");
      img.src = item.url;
      img.alt = item.alt || "";
      img.loading = "lazy";
      button.appendChild(img);
      button.addEventListener("click", () =>
        openLightbox(allMedia, index, button)
      );
      strip.appendChild(button);
    });
    stripWrap.appendChild(strip);
    wrapper.appendChild(stripWrap);
  }

  const description = descriptionFor(topic, currentLanguage);
  if (description) {
    const descriptionBlock = el("div", "article-text topic-description");
    appendLinkified(descriptionBlock, description);
    wrapper.appendChild(descriptionBlock);
  }

  const layout = el("div", "topic-layout");
  const toc = el("nav", "section-toc");
  toc.setAttribute("aria-label", t("toc.label"));
  toc.tabIndex = 0;
  toc.appendChild(el("h2", null, t("toc.title")));
  const tocList = el("ol");
  (topic.sections || []).forEach((section) => {
    const li = el("li");
    const link = el("a", null, titleFor(section, currentLanguage));
    link.href = `#section-${section.id}`;
    li.appendChild(link);
    tocList.appendChild(li);
  });
  toc.appendChild(tocList);
  layout.appendChild(toc);

  const sectionsContainer = el("div", "topic-sections");
  (topic.sections || []).forEach((section) => {
    const sectionEl = el("section", "topic-section");
    sectionEl.id = `section-${section.id}`;
    const heading = el("h2");
    appendLinkified(heading, titleFor(section, currentLanguage));
    sectionEl.appendChild(heading);
    if (section.date) {
      sectionEl.appendChild(el("p", "card-meta", section.date));
    }
    const sectionTags = visibleTags(section);
    if (sectionTags.length) {
      const sectionTagList = el("div", "tag-list");
      sectionTags.forEach((tag) =>
        sectionTagList.appendChild(el("span", "tag-chip", tagLabel(tag)))
      );
      sectionEl.appendChild(sectionTagList);
    }
    if (!section.bilingual_complete) {
      sectionEl.appendChild(
        el("p", "incomplete-banner", t("detail.incomplete"))
      );
    }
    renderTextBlock(
      sectionEl,
      t("detail.article"),
      textFor(section, currentLanguage)
    );
    const commentary = commentaryFor(section, currentLanguage);
    if (commentary) {
      sectionEl.appendChild(el("h3", null, t("detail.commentary")));
      const commentaryBlock = el("div", "commentary-block article-text");
      appendLinkified(commentaryBlock, commentary);
      sectionEl.appendChild(commentaryBlock);
    }
    const gallery = sectionMediaItems(section);
    if (gallery.length) {
      sectionEl.appendChild(el("h3", null, t("detail.media")));
      const grid = el("div", "media-grid");
      gallery.forEach((item, index) => {
        const tile = el("div", "media-tile");
        const button = el("button", "media-open");
        button.type = "button";
        button.setAttribute(
          "aria-label",
          `${t("lightbox.image")} ${index + 1} / ${gallery.length}`
        );
        const img = document.createElement("img");
        img.src = item.url;
        img.alt = item.alt || "";
        img.loading = "lazy";
        button.appendChild(img);
        button.addEventListener("click", () =>
          openLightbox(gallery, index, button)
        );
        tile.appendChild(button);
        grid.appendChild(tile);
      });
      sectionEl.appendChild(grid);
    }
    const comments = section.comments || [];
    const imageComments = comments.filter(
      (comment) => commentMedia(comment).length > 0
    );
    const plainComments = comments.filter(
      (comment) => commentMedia(comment).length === 0
    );
    if (imageComments.length) {
      sectionEl.appendChild(el("h3", null, t("detail.comments")));
      imageComments.forEach((comment) => {
        const card = el("div", "comment-card");
        const p = el("p");
        appendLinkified(p, comment.text || "");
        card.appendChild(p);
        const mediaList = commentMedia(comment);
        mediaList.forEach((media) => {
          const galleryItem =
            gallery.find((item) => item.url === media.url) || {
              ...media,
              sectionId: section.id,
              sectionTitle: titleFor(section, currentLanguage),
              commentText: comment.text || "",
            };
          const button = el("button", "comment-media-button");
          button.type = "button";
          button.setAttribute("aria-label", t("detail.commentImage"));
          const img = document.createElement("img");
          img.src = galleryItem.url;
          img.alt = galleryItem.alt || comment.text || "";
          img.loading = "lazy";
          button.appendChild(img);
          button.addEventListener("click", () => {
            const index = gallery.findIndex(
              (item) => item.url === galleryItem.url
            );
            if (index >= 0) {
              openLightbox(gallery, index, button);
            } else {
              openLightbox([galleryItem], 0, button);
            }
          });
          card.appendChild(button);
        });
        sectionEl.appendChild(card);
      });
    }
    if (plainComments.length) {
      if (!imageComments.length) {
        sectionEl.appendChild(el("h3", null, t("detail.comments")));
      }
      const list = el("ul", "comment-list");
      plainComments.forEach((comment) => {
        const li = el("li", "comment-item");
        appendLinkified(li, comment.text || "");
        list.appendChild(li);
      });
      sectionEl.appendChild(list);
    }
    sectionsContainer.appendChild(sectionEl);
  });
  layout.appendChild(sectionsContainer);
  wrapper.appendChild(layout);
  content.appendChild(wrapper);

  let targetId = targetSection ? `section-${targetSection}` : "";
  if (!targetId && window.location.hash.startsWith("#section-")) {
    targetId = window.location.hash.slice(1);
  }
  if (targetId) {
    const target = document.getElementById(targetId);
    if (target) {
      target.classList.add("section-highlighted");
      target.scrollIntoView({ block: "start" });
    }
  }
}

function renderRoute() {
  if (!topicsPayload) {
    return;
  }
  const params = parseParams();
  const tagParam = params.get("tag") || null;
  const searchParam = params.get("search") || "";
  const collectionId = params.get("collection");
  let topicId = params.get("topic");
  let targetSection = params.get("section") || null;
  if (collectionId && !topicId) {
    const legacy = (topicsPayload.legacy_collections || {})[collectionId];
    if (legacy) {
      topicId = legacy.topic;
      targetSection = targetSection || legacy.section;
    } else {
      renderMessage(t("status.notFound"));
      return;
    }
  }
  if (topicId) {
    const topic = (topicsPayload.topics || []).find(
      (item) => item.id === topicId
    );
    if (!topic) {
      renderMessage(t("status.notFound"));
      return;
    }
    renderDetail(topic, tagParam, targetSection);
    return;
  }
  renderListView(tagParam, searchParam);
}

function bindLightbox() {
  lightboxClose.addEventListener("click", closeLightbox);
  lightboxPrev.addEventListener("click", () => stepLightbox(-1));
  lightboxNext.addEventListener("click", () => stepLightbox(1));
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) {
      closeLightbox();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (lightbox.hidden) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      closeLightbox();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      stepLightbox(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      stepLightbox(1);
    } else if (event.key === "Tab") {
      trapLightboxFocus(event);
    }
  });
}

async function init() {
  setLanguage(preferredLanguage(), false);
  document.querySelectorAll(".lang-button").forEach((button) => {
    button.addEventListener("click", () => {
      setLanguage(button.dataset.lang, true);
      syncLanguageUrl();
      renderRoute();
    });
  });
  bindLightbox();
  try {
    const response = await fetch("topics.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Fetch failed with status ${response.status}`);
    }
    topicsPayload = await response.json();
    renderRoute();
  } catch (error) {
    renderMessage(t("status.unable"));
    console.error(error);
  }
}

init();
