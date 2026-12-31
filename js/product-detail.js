/* Product detail route reads the catalog product ID from ?id=PRODUCT_ID. */
(function () {
  "use strict";
  const mount = document.querySelector("[data-product-detail]");
  const catalog = window.DapoerRegAish && window.DapoerRegAish.products;
  if (!mount || !catalog) return;

  const escapeHtml = function (value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (character) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character];
    });
  };
  const formatPrice = function (amount, currency) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: currency || "IDR",
      maximumFractionDigits: 0
    }).format(amount);
  };
  const render = function (products) {
    const id = new URLSearchParams(window.location.search).get("id");
    const product = products.find(function (item) { return item.id === id; });
    if (!product) {
      mount.setAttribute("role", "status");
      mount.innerHTML = '<div class="product-not-found"><h1>Produk tidak ditemukan</h1><p>Produk mungkin telah dipindahkan atau tautannya tidak lengkap. Silakan kunjungi katalog untuk melihat pilihan lainnya.</p><a class="button" href="shop.html">Lihat katalog produk</a></div>';
      return;
    }

    mount.dataset.productId = product.id;
    const variants = Array.isArray(product.variants) ? product.variants : [];
    const details = Array.isArray(product.details) ? product.details.filter(Boolean) : [];
    const detailsImage = product.image || "assets/images/strawberry-cake.svg";
    const gallery = [];
    const addGalleryImage = function (src, alt, variantIndex) {
      if (!src) return;
      const existingIndex = gallery.findIndex(function (item) { return item.src === src; });
      if (existingIndex !== -1) {
        if (variantIndex != null && gallery[existingIndex].variantIndex == null) {
          gallery[existingIndex].variantIndex = variantIndex;
        }
        return;
      }
      gallery.push({ src: src, alt: alt || product.name, variantIndex: variantIndex });
    };

    addGalleryImage(detailsImage, product.imageAlt || product.name, null);
    (Array.isArray(product.images) ? product.images : []).forEach(function (item) {
      addGalleryImage(item.url, item.alt || product.name, null);
    });
    variants.forEach(function (variant, index) {
      addGalleryImage(variant.image, variant.imageAlt || product.name + " " + variant.name, index);
    });

    const detailsMarkup = details.length
      ? '<ul class="product-detail__list">' + details.map(function (detail) {
        const text = typeof detail === "string" ? detail : detail.label + (detail.value ? ": " + detail.value : "");
        return "<li>" + escapeHtml(text) + "</li>";
      }).join("") + "</ul>"
      : "";
    const variantMarkup = variants.length
      ? '<fieldset class="product-variant-picker"><legend>Silakan pilih varian</legend><div class="product-variant-picker__options" role="group" aria-label="Pilihan varian produk">' + variants.map(function (variant, index) {
        return '<button class="product-variant-option" type="button" data-variant-index="' + index + '" aria-pressed="false">' + escapeHtml(variant.name) + "</button>";
      }).join("") + "</div></fieldset>"
      : "";
    const galleryControls = gallery.length > 1
      ? '<div class="product-gallery__controls"><button class="product-gallery__arrow" type="button" data-gallery-prev aria-label="Foto sebelumnya">‹</button><span class="product-gallery__position" data-gallery-position aria-live="polite">1 dari ' + gallery.length + '</span><button class="product-gallery__arrow" type="button" data-gallery-next aria-label="Foto berikutnya">›</button></div>'
      : "";
    const config = window.DapoerRegAishConfig || {};
    const category = config.categoryLabels && config.categoryLabels[product.category] || product.category;
    mount.innerHTML = '<button class="product-back" type="button" data-product-back aria-label="Kembali"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m7 7-7-7 7-7"/></svg></button><article class="product-detail"><div class="product-detail__visual" data-product-gallery role="group" aria-label="Galeri foto produk"><img data-detail-image src="' + escapeHtml(gallery[0].src) + '" alt="' + escapeHtml(gallery[0].alt) + '" width="640" height="480" loading="eager"><span class="product-card__availability">Ready by Order</span>' + galleryControls + '</div><div class="product-detail__content"><p class="eyebrow">' + escapeHtml(category) + '</p><h1>' + escapeHtml(product.name) + '</h1><div class="product-detail__price-group" aria-live="polite"><p class="product-detail__price" data-detail-price></p><p class="product-detail__regular-price" data-detail-regular-price hidden><s></s></p></div>' + variantMarkup + '<p class="product-detail__description">' + escapeHtml(product.description || product.shortDescription || "") + '</p>' + detailsMarkup + '<div class="product-detail__actions"><a class="button button--filled product-detail__contact" data-contact-seller href="#" target="_blank" rel="noopener noreferrer">Hubungi penjual <span class="visually-hidden">(WhatsApp akan dibuka di tab baru)</span></a><button class="button product-detail__add-to-cart" type="button" data-add-to-cart><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.2 11h10.6L21 8H6M9 19a1 1 0 1 0 0 .01M17 19a1 1 0 1 0 0 .01"/></svg>Tambah ke Keranjang</button></div></div></article>';

    const image = mount.querySelector("[data-detail-image]");
    const galleryMount = mount.querySelector("[data-product-gallery]");
    const galleryPosition = mount.querySelector("[data-gallery-position]");
    const priceMount = mount.querySelector("[data-detail-price]");
    const regularPriceMount = mount.querySelector("[data-detail-regular-price]");
    const contact = mount.querySelector("[data-contact-seller]");
    const addToCartButton = mount.querySelector("[data-add-to-cart]");
    let selectedVariant = null;
    let activeImageIndex = 0;
    let imageSwapTimer;
    let imageRequest = 0;
    let swipeStart = null;

    const syncVariantButtons = function () {
      mount.querySelectorAll("[data-variant-index]").forEach(function (button) {
        const selected = selectedVariant && Number(button.dataset.variantIndex) === variants.indexOf(selectedVariant);
        button.setAttribute("aria-pressed", String(Boolean(selected)));
        button.classList.toggle("is-selected", Boolean(selected));
      });
    };
    const updateDetails = function () {
      let currentPrice;
      let regularPrice;
      let discountEnabled;
      let pricePrefix = "";
      if (product.pricingModel === "variant") {
        currentPrice = selectedVariant ? selectedVariant.price : product.price;
        regularPrice = selectedVariant ? selectedVariant.regularPrice : product.regularPrice;
        discountEnabled = selectedVariant ? Boolean(selectedVariant.discountEnabled) : Boolean(product.discountEnabled);
        if (!selectedVariant) pricePrefix = "Mulai dari ";
      } else {
        currentPrice = product.discountEnabled ? product.salePrice : product.regularPrice || product.price;
        regularPrice = product.regularPrice;
        discountEnabled = Boolean(product.discountEnabled);
      }
      priceMount.textContent = pricePrefix + formatPrice(currentPrice, product.currency);
      regularPriceMount.hidden = !(discountEnabled && regularPrice);
      regularPriceMount.querySelector("s").textContent = discountEnabled && regularPrice
        ? formatPrice(regularPrice, product.currency)
        : "";

      const variantText = selectedVariant ? " (" + selectedVariant.name + ")" : "";
      const message = "Halo Dapoer RegAish, saya tertarik untuk memesan " + product.name + variantText + ". Mohon informasi lebih lanjut.";
      if (typeof config.whatsappUrlFor === "function") contact.href = config.whatsappUrlFor(message);
    };
    const showImage = function (index) {
      activeImageIndex = (index + gallery.length) % gallery.length;
      const selectedImage = gallery[activeImageIndex];
      const nextUrl = new URL(selectedImage.src, document.baseURI).href;
      image.alt = selectedImage.alt;
      if (galleryPosition) galleryPosition.textContent = (activeImageIndex + 1) + " dari " + gallery.length;
      if (image.src === nextUrl) return;

      const request = ++imageRequest;
      window.clearTimeout(imageSwapTimer);
      image.classList.add("is-fading");
      imageSwapTimer = window.setTimeout(function () {
        if (request !== imageRequest) return;
        const reveal = function () {
          if (request !== imageRequest) return;
          window.requestAnimationFrame(function () {
            if (request === imageRequest) image.classList.remove("is-fading");
          });
        };
        image.addEventListener("load", reveal, { once: true });
        image.addEventListener("error", reveal, { once: true });
        image.src = selectedImage.src;
        if (image.complete) reveal();
      }, 150);
    };
    const navigateGallery = function (direction) {
      if (gallery.length < 2) return;
      showImage(activeImageIndex + direction);
      const imageVariantIndex = gallery[activeImageIndex].variantIndex;
      selectedVariant = imageVariantIndex == null ? null : variants[imageVariantIndex];
      syncVariantButtons();
      updateDetails();
    };
    const selectVariant = function (button) {
      selectedVariant = variants[Number(button.dataset.variantIndex)] || null;
      syncVariantButtons();
      const variantIndex = variants.indexOf(selectedVariant);
      const imageIndex = gallery.findIndex(function (item) { return item.variantIndex === variantIndex; });
      showImage(imageIndex === -1 ? 0 : imageIndex);
      updateDetails();
    };

    mount.querySelectorAll("[data-variant-index]").forEach(function (button) {
      button.addEventListener("click", function () { selectVariant(button); });
    });
    addToCartButton.addEventListener("click", function () {
      if (window.DapoerCart && typeof window.DapoerCart.addProduct === "function") {
        window.DapoerCart.addProduct(product);
      }
    });
    mount.querySelector("[data-product-back]").addEventListener("click", function () {
      const previousPage = document.referrer ? new URL(document.referrer, window.location.href) : null;
      if (window.history.length > 1 && previousPage && previousPage.origin === window.location.origin) {
        window.history.back();
      } else {
        window.location.href = "shop.html";
      }
    });
    const previousButton = mount.querySelector("[data-gallery-prev]");
    const nextButton = mount.querySelector("[data-gallery-next]");
    if (previousButton) previousButton.addEventListener("click", function () { navigateGallery(-1); });
    if (nextButton) nextButton.addEventListener("click", function () { navigateGallery(1); });

    galleryMount.addEventListener("pointerdown", function (event) {
      if (event.target.closest("button")) return;
      swipeStart = { x: event.clientX, y: event.clientY };
      galleryMount.setPointerCapture(event.pointerId);
    });
    galleryMount.addEventListener("pointerup", function (event) {
      if (!swipeStart) return;
      const deltaX = event.clientX - swipeStart.x;
      const deltaY = event.clientY - swipeStart.y;
      swipeStart = null;
      if (Math.abs(deltaX) < 40 || Math.abs(deltaX) <= Math.abs(deltaY)) return;
      navigateGallery(deltaX < 0 ? 1 : -1);
    });
    galleryMount.addEventListener("pointercancel", function () { swipeStart = null; });

    showImage(0);
    updateDetails();
    document.title = product.name + " | Dapoer RegAish";
  };

  const ready = window.catalogProductsReady || Promise.resolve(catalog);
  ready.then(render).catch(function () { render(catalog); });
}());
