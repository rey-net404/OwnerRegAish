/* Navigasi bersama, footer, dan kartu produk pilihan. */
(function () {
  "use strict";

  const categoryLabels = window.DapoerRegAishConfig && window.DapoerRegAishConfig.categoryLabels;
  const links = [
    { label: "Beranda", href: "index.html", page: "home", icon: "M3 10.5 12 3l9 7.5M5.5 9v11h13V9M9 20v-6h6v6" },
    { label: "Katalog", href: "shop.html", page: "shop", icon: "M3 4h2l2.2 11h10.6L21 8H6M9 19a1 1 0 1 0 0 .01M17 19a1 1 0 1 0 0 .01" },
    { label: "Tentang", href: "about.html", page: "about", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0" },
    { label: "Kontak", href: "contact.html", page: "contact", icon: "M4 5h16v14H4zM4 7l8 6 8-6" }
  ];

  const categoryLabel = function (category) {
    return categoryLabels && categoryLabels[category] || category;
  };

  const formatPrice = function (amount, currency) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: currency || "IDR",
      maximumFractionDigits: 0
    }).format(amount);
  };

  const textElement = function (tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = text == null ? "" : text;
    return element;
  };

  function iconSvg(path) {
    return '<svg class="mobile-nav__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"></path></svg>';
  }

  function navItems(mobile) {
    return links.map(function (item) {
      const active = document.body.dataset.page === item.page;
      const current = active ? ' aria-current="page"' : "";
      const icon = mobile ? iconSvg(item.icon) : "";
      return '<li><a class="' + (mobile ? "mobile-nav__link" : "site-nav__link") + '" href="' + item.href + '"' + current + '>' + icon + '<span>' + item.label + '</span></a></li>';
    }).join("");
  }

  const header = document.querySelector("[data-site-header]");
  if (header) {
    header.innerHTML = '<header class="site-header"><div class="site-header__inner"><a class="site-brand" href="index.html">Dapoer RegAish</a><button class="site-cart-trigger" type="button" data-cart-open aria-label="Buka keranjang" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.2 11h10.6L21 8H6M9 19a1 1 0 1 0 0 .01M17 19a1 1 0 1 0 0 .01"/></svg><span class="site-cart-trigger__count" data-cart-count>0</span></button><nav class="site-nav" aria-label="Navigasi utama"><ul class="site-nav__list">' + navItems(false) + '</ul></nav></div></header>' +
      '<nav class="mobile-nav" aria-label="Navigasi seluler"><ul class="mobile-nav__list">' + navItems(true) + '</ul></nav>';
  }

  const footer = document.querySelector("[data-site-footer]");
  if (footer) {
    if (document.body.dataset.page === "home") {
      const year = new Date().getFullYear();
      footer.innerHTML = '<footer class="site-footer"><div class="site-footer__inner"><div class="site-footer__grid">' +
        '<div><a class="site-brand" href="index.html">Dapoer RegAish</a><p>Sajian manis yang dibuat dengan sepenuh hati untuk menemani berbagai momen.</p></div>' +
        '<div><h2>Jelajahi</h2><ul class="site-footer__links"><li><a href="index.html">Beranda</a></li><li><a href="shop.html">Katalog</a></li><li><a href="about.html">Tentang Kami</a></li><li><a href="contact.html">Hubungi Kami</a></li></ul></div>' +
        '<div><h2>Informasi Kontak</h2><ul class="site-footer__links"><li><a href="contact.html">Halaman kontak</a></li><li><a href="#" data-whatsapp-message="Halo Dapoer RegAish, saya ingin menanyakan informasi mengenai katalog produk." target="_blank" rel="noopener noreferrer">WhatsApp</a></li></ul><p>Silakan hubungi kami untuk memperoleh informasi mengenai produk.</p></div>' +
        '<div><h2>Media Sosial</h2><p class="social-placeholder">Instagram · segera tersedia</p><p class="social-placeholder">Facebook · segera tersedia</p></div>' +
        '</div><div class="site-footer__bottom"><p>&copy; ' + year + ' Dapoer RegAish</p><p>Disiapkan untuk menghadirkan momen yang berkesan.</p></div></div></footer>';
    } else {
      footer.innerHTML = '<footer class="site-footer"><div class="site-footer__inner"><a class="site-brand" href="index.html">Dapoer RegAish</a><p>&copy; ' + new Date().getFullYear() + ' Dapoer RegAish</p></div></footer>';
    }
  }

  const whatsappConfig = window.DapoerRegAishConfig;
  if (whatsappConfig && typeof whatsappConfig.whatsappUrlFor === "function") {
    document.querySelectorAll("[data-whatsapp-message]").forEach(function (link) {
      link.href = whatsappConfig.whatsappUrlFor(link.dataset.whatsappMessage);
    });
  }

  const productMount = document.querySelector("[data-featured-products]");
  if (!productMount) return;

  const renderProducts = function (products) {
    productMount.replaceChildren();
    products.slice(0, 8).forEach(function (product) {
      const link = document.createElement("a");
      link.className = "product-card";
      link.href = "product.html?id=" + encodeURIComponent(product.id);
      const visiblePrice = product.pricingModel === "variant"
        ? "Mulai dari " + formatPrice(product.price, product.currency)
        : formatPrice(product.price, product.currency);
      link.setAttribute("aria-label", "Lihat detail " + product.name + ", " + visiblePrice);

      const image = document.createElement("img");
      image.className = "product-card__image";
      image.src = product.image || "assets/images/strawberry-cake.svg";
      image.alt = product.imageAlt || product.name;
      image.width = 640;
      image.height = 480;
      image.loading = "lazy";
      link.appendChild(image);
      link.appendChild(textElement("span", "product-card__availability", "Ready by Order"));

      const body = document.createElement("div");
      body.className = "product-card__body";
      body.appendChild(textElement("p", "product-card__category", categoryLabel(product.category)));
      body.appendChild(textElement("h3", "product-card__name", product.name));

      const priceGroup = document.createElement("div");
      priceGroup.className = "product-card__price-group";
      const price = document.createElement("p");
      price.className = "product-card__price";
      if (product.pricingModel === "variant") {
        price.classList.add("product-card__price--from");
        price.appendChild(textElement("span", "product-card__price-prefix", "Mulai dari"));
        price.appendChild(textElement("span", "product-card__price-value", formatPrice(product.price, product.currency)));
      } else {
        price.textContent = visiblePrice;
      }
      priceGroup.appendChild(price);
      const regularPrice = document.createElement("p");
      regularPrice.className = "product-card__regular-price";
      regularPrice.hidden = true;
      if (product.discountEnabled && product.regularPrice) {
        regularPrice.hidden = false;
        const crossedPrice = document.createElement("s");
        crossedPrice.textContent = formatPrice(product.regularPrice, product.currency);
        regularPrice.appendChild(crossedPrice);
      }
      priceGroup.appendChild(regularPrice);
      body.appendChild(priceGroup);
      body.appendChild(textElement("p", "product-card__description", product.shortDescription));

      const hint = textElement("span", "product-card__hint", "Lihat detail");
      const arrow = textElement("span", "", "↗");
      arrow.setAttribute("aria-hidden", "true");
      hint.appendChild(arrow);
      body.appendChild(hint);
      link.appendChild(body);
      productMount.appendChild(link);
    });
  };

  const catalog = window.DapoerRegAish && window.DapoerRegAish.products || [];
  const ready = window.catalogProductsReady || Promise.resolve(catalog);
  ready.then(renderProducts).catch(function () { renderProducts([]); });
}());
