const content = document.getElementById("content");
let collectionsPayload = null;

function parseParams() {
  return new URLSearchParams(window.location.search);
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

function englishTitle(collection) {
  const translations = collection.title_translations || {};
  return translations.en || collection.title || "Untitled collection";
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

function renderTagFilter(tagParam) {
  const tags = (collectionsPayload.tags || []).map((entry) => entry.id);
  const filter = el("div", "tag-filter");
  const all = el("button", "tag-button", "All");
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
  const all = collectionsPayload.collections || [];
  const visible = tagParam
    ? all.filter((collection) => (collection.tags || []).includes(tagParam))
    : all;
  content.className = "";
  content.textContent = "";
  content.appendChild(renderTagFilter(tagParam));
  if (!visible.length) {
    content.appendChild(
      el("p", "status", "No collections match this topic yet.")
    );
    return;
  }
  const list = el("div", "collection-list");
  visible.forEach((collection) => {
    const card = el("a", "collection-card");
    card.href = collectionLink(collection.id, tagParam);
    card.appendChild(el("h2", null, englishTitle(collection)));
    if (collection.title && collection.title !== englishTitle(collection)) {
      card.appendChild(el("p", null, collection.title));
    }
    if (collection.date) {
      card.appendChild(el("p", "card-meta", collection.date));
    }
    addTags(card, collection.tags);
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
  const back = el("a", "back-link", "Back to collections");
  back.href = tagParam
    ? `collections.html?tag=${encodeURIComponent(tagParam)}`
    : "collections.html";
  wrapper.appendChild(back);
  wrapper.appendChild(el("h1", null, englishTitle(collection)));
  if (collection.title && collection.title !== englishTitle(collection)) {
    wrapper.appendChild(el("p", null, collection.title));
  }
  if (collection.date) {
    wrapper.appendChild(el("p", "card-meta", collection.date));
  }
  addTags(wrapper, collection.tags);
  if (!collection.bilingual_complete) {
    wrapper.appendChild(
      el(
        "p",
        "incomplete-banner",
        "Translation incomplete: this collection is not yet a completed bilingual article."
      )
    );
  }
  const body = collection.content || {};
  const source = body.source || {};
  const translations = body.translations || {};
  const commentary = body.commentary || {};
  const languageNames = { uk: "Ukrainian", en: "English", hu: "Hungarian" };
  const sourceLabel =
    source.language === "en" ? "Original (English)" : "Original (Ukrainian)";
  const sections = [renderTextSection(sourceLabel, source.text)];
  Object.entries(translations).forEach(([language, text]) => {
    sections.push(
      renderTextSection(
        languageNames[language] || language.toUpperCase(),
        text
      )
    );
  });
  sections.push(
    renderTextSection("Editorial commentary", commentary.en || commentary.uk)
  );
  sections.forEach((section) => {
    if (section) {
      wrapper.appendChild(section);
    }
  });
  const media = collection.media || [];
  if (media.length) {
    const mediaSection = el("section", "article-section");
    mediaSection.appendChild(el("h2", null, "Selected media"));
    const grid = el("div", "media-grid");
    media.forEach((item) => {
      const tile = el("div", "media-tile");
      const img = document.createElement("img");
      img.src = item.url;
      img.alt = item.alt || "";
      img.loading = "lazy";
      tile.appendChild(img);
      if (item.alt) {
        tile.appendChild(el("div", "media-caption", item.alt));
      }
      grid.appendChild(tile);
    });
    mediaSection.appendChild(grid);
    wrapper.appendChild(mediaSection);
  }
  const comments = collection.comments || [];
  if (comments.length) {
    const commentSection = el("section", "article-section");
    commentSection.appendChild(el("h2", null, "From the author's comments"));
    const list = el("ul", "comment-list");
    comments.forEach((comment) => {
      list.appendChild(el("li", null, comment.text || ""));
    });
    commentSection.appendChild(list);
    wrapper.appendChild(commentSection);
  }
  content.appendChild(wrapper);
}

async function init() {
  try {
    const response = await fetch("collections.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Fetch failed with status ${response.status}`);
    }
    collectionsPayload = await response.json();
    const params = parseParams();
    const tagParam = params.get("tag");
    const collectionId = params.get("collection");
    if (collectionId) {
      const match = (collectionsPayload.collections || []).find(
        (collection) => collection.id === collectionId
      );
      if (!match) {
        renderMessage("We couldn't find that collection. Try another one.");
        return;
      }
      renderDetail(match, tagParam);
      return;
    }
    renderList(tagParam);
  } catch (error) {
    renderMessage("Unable to load collections right now. Please refresh or try again later.");
    console.error(error);
  }
}

init();
