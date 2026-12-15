/* Search and category filtering for the catalog page. */
(function () {
  "use strict";
  const mount = document.querySelector("[data-shop-products]");
  const search = document.querySelector("[data-product-search]");
  const filters = document.querySelector("[data-category-filters]");
  const empty = document.querySelector("[data-empty-state]");
  const count = document.querySelector("[data-result-count]");
  let products = window.DapoerRegAish && window.DapoerRegAish.products;
  if (!mount || !search || !filters || !empty || !count || !products) return;
  let activeCategory = "All";
  const categoryLabels = window.DapoerRegAishConfig && window.DapoerRegAishConfig.categoryLabels;
  const categoryLabel = function (category) {
    return categoryLabels && categoryLabels[category] || category;
  };
  const escapeHtml = function (value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (character) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character];
    });
  };
  const formatPrice = function (amount, product) {
    return new Intl.NumberFormat("id-ID", { style: "currency", currency: product.currency || "IDR", maximumFractionDigits: 0 }).format(amount);
  };
  const render = function () {
    const term = search.value.trim().toLocaleLowerCase("id-ID");
    const visible = products.filter(function (product) {
      return (activeCategory === "All" || product.category === activeCategory) && product.name.toLocaleLowerCase("id-ID").includes(term);
    });
    mount.innerHTML = visible.map(function (product) {
      const href = "product.html?id=" + encodeURIComponent(product.id);
      const currentPrice = escapeHtml(formatPrice(product.price, product));
      const isVariantPrice = product.pricingModel === "variant";
      const labelPrice = (isVariantPrice ? "Mulai dari " : "") + formatPrice(product.price, product);
      const priceClass = isVariantPrice ? "product-card__price product-card__price--from" : "product-card__price";
      const priceContent = isVariantPrice
        ? '<span class="product-card__price-prefix">Mulai dari</span><span class="product-card__price-value">' + currentPrice + '</span>'
        : currentPrice;
      const regularPriceMarkup = product.discountEnabled && product.regularPrice
        ? '<p class="product-card__regular-price"><s>' + escapeHtml(formatPrice(product.regularPrice, product)) + '</s></p>'
        : '<p class="product-card__regular-price" hidden></p>';
      const priceMarkup = '<div class="product-card__price-group">' +
        '<p class="' + priceClass + '">' + priceContent + '</p>' +
        regularPriceMarkup +
        '</div>';
      return '<a class="product-card" href="' + href + '" aria-label="Lihat ' + escapeHtml(product.name) + ', ' + escapeHtml(labelPrice) + '">' +
        '<img class="product-card__image" src="' + escapeHtml(product.image || "assets/images/strawberry-cake.svg") + '" alt="' + escapeHtml(product.imageAlt || product.name) + '" width="640" height="480" loading="lazy">' +
        '<span class="product-card__availability">Ready by Order</span>' +
        '<div class="product-card__body">' +
        '<p class="product-card__category">' + escapeHtml(categoryLabel(product.category)) + '</p>' +
        '<h2 class="product-card__name">' + escapeHtml(product.name) + '</h2>' +
        priceMarkup +
        '<p class="product-card__description">' + escapeHtml(product.shortDescription || "") + '</p>' +
        '<span class="product-card__hint">Lihat detail <span aria-hidden="true">↗</span></span>' +
        '</div></a>';
    }).join("");
    empty.hidden = visible.length !== 0;
    count.textContent = visible.length + " produk";
  };
  search.addEventListener("input", render);
  filters.addEventListener("click", function (event) {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    activeCategory = button.dataset.category;
    filters.querySelectorAll("[data-category]").forEach(function (item) {
      const selected = item === button;
      item.classList.toggle("is-active", selected);
      item.setAttribute("aria-pressed", String(selected));
    });
    render();
  });
  const requestedCategory = new URLSearchParams(window.location.search).get("category");
  if (requestedCategory && Array.from(filters.querySelectorAll("[data-category]")).some(function (button) { return button.dataset.category === requestedCategory; })) {
    activeCategory = requestedCategory;
    filters.querySelectorAll("[data-category]").forEach(function (button) {
      const selected = button.dataset.category === requestedCategory;
      button.classList.toggle("is-active", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
  }
  const ready = window.catalogProductsReady || Promise.resolve(products);
  ready.then(function (loaded) { products = loaded; render(); }).catch(function () { render(); });
}());
