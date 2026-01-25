import PhotoSwipeLightbox from "https://unpkg.com/photoswipe@5.4.4/dist/photoswipe-lightbox.esm.js";

const content = document.getElementById("content");
const captionToggle = document.getElementById("caption-toggle");
const SHORT_CAPTION_LENGTH = 160;
let lightboxInstance = null;

function renderMessage(message) {
  content.className = "status";
  content.textContent = message;
}

function renderFeed(albums) {
  if (!albums.length) {
    renderMessage("No albums yet. Check back soon for new stories.");
    return;
  }

  const list = document.createElement("div");
  list.className = "album-list";
  albums.forEach((album) => {
    const link = document.createElement("a");
    link.className = "album-card-link";
    link.href = buildAlbumLink(album.id);
    const card = document.createElement("article");
    card.className = "album-card";
    const title = document.createElement("h2");
    title.textContent = album.title || "Untitled album";
    const meta = document.createElement("p");
    meta.className = "card-meta";
    const breadcrumb = Array.isArray(album.breadcrumb)
      ? album.breadcrumb.join(" / ")
      : "";
    meta.textContent = breadcrumb || album.path || "";
    const date = document.createElement("p");
    date.className = "card-meta";
    date.textContent = album.date ? `Date: ${album.date}` : "";
    const description = document.createElement("p");
    const decodedDescription = decodeHtmlEntities(album.description_html || "");
    description.textContent = decodedDescription
      ? truncateText(decodedDescription, 200)
      : "No description yet.";
    const collage = renderCollage(album.images || []);
    card.append(title, meta, date, description, collage);
    link.appendChild(card);
    list.appendChild(link);
  });
  content.className = "";
  content.replaceWith(list);
}

function renderCollage(images) {
  const collage = document.createElement("div");
  collage.className = "collage";
  const maxTiles = 5;
  const tiles = images.slice(0, maxTiles);
  tiles.forEach((image, index) => {
    const tile = document.createElement("div");
    tile.className = "collage-tile";
    const img = document.createElement("img");
    img.src = image.url;
    img.alt = image.caption_html || image.file_name || "Album image";
    img.loading = "lazy";
    tile.appendChild(img);
    if (index === maxTiles - 1 && images.length > maxTiles) {
      const overlay = document.createElement("div");
      overlay.className = "collage-overlay";
      overlay.textContent = `+${images.length - maxTiles} more`;
      tile.appendChild(overlay);
    }
    collage.appendChild(tile);
  });
  return collage;
}

function renderDetail(album) {
  if (!album) {
    renderMessage("We couldn't find that album. Try another one.");
    return;
  }

  const wrapper = document.createElement("div");
  const title = document.createElement("h2");
  title.textContent = album.title || "Untitled album";
  const back = document.createElement("a");
  back.className = "back-link";
  back.href = buildFeedLink();
  back.textContent = "Back to all albums";

  const header = document.createElement("div");
  header.className = "detail-header";
  const breadcrumb = document.createElement("p");
  breadcrumb.textContent = Array.isArray(album.breadcrumb)
    ? album.breadcrumb.join(" / ")
    : "";
  const description = document.createElement("p");
  description.textContent = decodeHtmlEntities(album.description_html || "");
  header.append(back, breadcrumb, title, description);

  const grid = document.createElement("div");
  grid.className = "detail-grid pswp-gallery";
  grid.id = "album-gallery";
  const useFullCaptions = shouldUseFullCaptions();
  (album.images || []).forEach((image) => {
    const link = document.createElement("a");
    link.href = image.url;
    link.dataset.pswpWidth = image.width || "1600";
    link.dataset.pswpHeight = image.height || "1200";
    const decodedCaption = decodeHtmlEntities(image.caption_html || "");
    const captionText = useFullCaptions
      ? decodedCaption
      : truncateText(decodedCaption, SHORT_CAPTION_LENGTH);
    link.dataset.pswpCaption = captionText;
    const tile = document.createElement("div");
    tile.className = "detail-tile";
    const img = document.createElement("img");
    img.src = image.url;
    img.alt = decodedCaption || image.file_name || "Album image";
    img.loading = "lazy";
    const caption = document.createElement("div");
    caption.className = "detail-caption";
    caption.textContent = captionText;
    tile.append(img, caption);
    link.appendChild(tile);
    grid.appendChild(link);
  });

  wrapper.append(header, grid);
  content.className = "";
  content.replaceWith(wrapper);
  initLightbox("#album-gallery");
}

function parseAlbumParam() {
  const params = new URLSearchParams(window.location.search);
  const value = params.get("album");
  return value && value.trim().length ? value.trim() : null;
}

function shouldUseFullCaptions() {
  const params = new URLSearchParams(window.location.search);
  return params.get("full") === "1";
}

function updateCaptionToggle() {
  if (!captionToggle) {
    return;
  }
  captionToggle.checked = shouldUseFullCaptions();
  captionToggle.addEventListener("change", () => {
    const params = new URLSearchParams(window.location.search);
    if (captionToggle.checked) {
      params.set("full", "1");
    } else {
      params.delete("full");
    }
    const next = params.toString();
    const nextUrl = `${window.location.pathname}${next ? `?${next}` : ""}`;
    window.location.assign(nextUrl);
  });
}

function decodeHtmlEntities(value) {
  if (!value) {
    return "";
  }
  const textarea = document.createElement("textarea");
  textarea.innerHTML = value;
  return textarea.value;
}

function truncateText(value, maxLength) {
  if (value.length <= maxLength) {
    return value;
  }
  return `${value.slice(0, maxLength)}...`;
}

function buildAlbumLink(albumId) {
  const params = new URLSearchParams(window.location.search);
  params.set("album", albumId);
  if (!shouldUseFullCaptions()) {
    params.delete("full");
  }
  return `posts.html?${params.toString()}`;
}

function buildFeedLink() {
  const params = new URLSearchParams(window.location.search);
  params.delete("album");
  if (!shouldUseFullCaptions()) {
    params.delete("full");
  }
  const query = params.toString();
  return query ? `posts.html?${query}` : "posts.html";
}

async function init() {
  try {
    updateCaptionToggle();
    const response = await fetch("data.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Fetch failed with status ${response.status}`);
    }
    const albums = await response.json();
    if (!Array.isArray(albums)) {
      throw new Error("Invalid data format");
    }
    const albumId = parseAlbumParam();
    if (albumId) {
      const match = albums.find((album) => album.id === albumId);
      renderDetail(match);
      return;
    }
    renderFeed(albums);
  } catch (error) {
    renderMessage(
      "Unable to load albums right now. Please refresh or try again later."
    );
    console.error(error);
  }
}

init();

function initLightbox(selector) {
  if (lightboxInstance) {
    lightboxInstance.destroy();
    lightboxInstance = null;
  }

  const gallery = document.querySelector(selector);
  if (!gallery) {
    return;
  }

  lightboxInstance = new PhotoSwipeLightbox({
    gallery: selector,
    children: "a",
    pswpModule: () =>
      import("https://unpkg.com/photoswipe@5.4.4/dist/photoswipe.esm.js"),
  });

  lightboxInstance.on("uiRegister", function () {
    lightboxInstance.pswp.ui.registerElement({
      name: "custom-caption",
      order: 9,
      isButton: false,
      appendTo: "root",
      html: "",
      onInit: (el, pswp) => {
        pswp.on("change", () => {
          const currSlideElement = pswp.currSlide?.data?.element;
          const caption = currSlideElement?.getAttribute("data-pswp-caption") || "";
          el.textContent = caption;
        });
      },
    });
  });

  lightboxInstance.init();
}
