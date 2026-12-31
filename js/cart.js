/* Persistent product cart, variant selection, and WhatsApp checkout. */
(function () {
  "use strict";

  const storageKey = "dapoer-regaish-cart-v1";
  const trigger = document.querySelector("[data-cart-open]");
  if (!trigger) return;

  const readItems = function () {
    try {
      const saved = JSON.parse(window.localStorage.getItem(storageKey) || "[]");
      if (!Array.isArray(saved)) return [];
      return saved.filter(function (item) {
        return item && item.productId && item.productName && Number(item.unitPrice) > 0;
      }).map(function (item) {
        return {
          key: String(item.key || item.productId),
          productId: String(item.productId),
          productName: String(item.productName),
          variantId: item.variantId ? String(item.variantId) : "",
          variantName: item.variantName ? String(item.variantName) : "",
          image: String(item.image || ""),
          imageAlt: String(item.imageAlt || item.productName),
          unitPrice: Number(item.unitPrice),
          regularPrice: Number(item.regularPrice) || null,
          discountEnabled: Boolean(item.discountEnabled),
          currency: String(item.currency || "IDR"),
          quantity: Math.max(1, Math.floor(Number(item.quantity) || 1))
        };
      });
    } catch (error) {
      return [];
    }
  };

  let items = readItems();
  let pendingProduct = null;
  let selectedVariantIndex = -1;

  const cartDialog = document.createElement("dialog");
  cartDialog.className = "cart-dialog";
  cartDialog.setAttribute("aria-labelledby", "cart-title");
  cartDialog.innerHTML =
    '<section class="cart-panel">' +
      '<header class="cart-panel__header">' +
        '<button class="cart-panel__back" type="button" data-cart-close aria-label="Tutup panel keranjang">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m7 7-7-7 7-7"/></svg>' +
        '</button>' +
        '<h2 id="cart-title">Keranjang</h2>' +
      '</header>' +
      '<div class="cart-panel__items" data-cart-items></div>' +
      '<footer class="cart-panel__footer">' +
        '<button class="button cart-panel__more" type="button" data-cart-add-more>Tambah Lainnya</button>' +
        '<button class="button button--filled cart-panel__checkout" type="button" data-cart-checkout>Pesan Sekarang</button>' +
      '</footer>' +
    '</section>';
  document.body.appendChild(cartDialog);

  const variantDialog = document.createElement("dialog");
  variantDialog.className = "cart-variant-dialog";
  variantDialog.setAttribute("aria-labelledby", "cart-variant-title");
  variantDialog.innerHTML =
    '<section class="cart-variant-panel">' +
      '<h2 id="cart-variant-title">Pilih varian</h2>' +
      '<p class="cart-variant-panel__product" data-variant-product-name></p>' +
      '<div class="cart-variant-panel__options" data-variant-options role="group" aria-label="Pilihan varian"></div>' +
      '<div class="cart-variant-panel__actions">' +
        '<button class="button" type="button" data-variant-cancel>Batal</button>' +
        '<button class="button button--filled" type="button" data-variant-confirm disabled>Tambah</button>' +
      '</div>' +
    '</section>';
  document.body.appendChild(variantDialog);

  const itemsMount = cartDialog.querySelector("[data-cart-items]");
  const checkoutButton = cartDialog.querySelector("[data-cart-checkout]");
  const variantOptionsMount = variantDialog.querySelector("[data-variant-options]");
  const variantConfirmButton = variantDialog.querySelector("[data-variant-confirm]");
  const closeMotionDuration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 220;
  let cartCloseTimer = 0;

  const formatCurrency = function (amount, currency) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: currency || "IDR",
      maximumFractionDigits: 0
    }).format(amount);
  };
  const formatNumber = function (amount) {
    return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(amount);
  };
  const formatProductName = function (item) {
    return item.productName + (item.variantName ? " (" + item.variantName + ")" : "");
  };
  const persist = function () {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(items));
    } catch (error) {
      /* Keep the current page usable if browser storage is unavailable. */
    }
    render();
  };
  const updateTrigger = function () {
    const count = items.reduce(function (total, item) { return total + item.quantity; }, 0);
    trigger.hidden = count === 0;
    trigger.querySelector("[data-cart-count]").textContent = String(count);
    trigger.setAttribute("aria-label", count ? "Buka keranjang, " + count + " produk" : "Buka keranjang");
  };

  const removeItem = function (key) {
    items = items.filter(function (item) { return item.key !== key; });
    persist();
  };
  const updateQuantity = function (key, amount) {
    const item = items.find(function (entry) { return entry.key === key; });
    if (!item) return;
    item.quantity = Math.max(1, item.quantity + amount);
    persist();
  };
  const syncCatalogImages = function (products) {
    if (!Array.isArray(products)) return;
    let changed = false;
    items.forEach(function (item) {
      const product = products.find(function (entry) { return String(entry.id) === item.productId; });
      if (!product) return;
      const variant = item.variantId && Array.isArray(product.variants)
        ? product.variants.find(function (entry) { return String(entry.id || entry.name) === item.variantId; })
        : null;
      const source = variant && variant.image || product.image;
      if (source) {
        const refreshed = new URL(source, document.baseURI).href;
        if (item.image !== refreshed) {
          item.image = refreshed;
          changed = true;
        }
      }
      const alt = String(variant && variant.imageAlt || product.imageAlt || product.name);
      if (item.imageAlt !== alt) {
        item.imageAlt = alt;
        changed = true;
      }
    });
    if (changed) persist();
  };

  const createCartItem = function (item) {
    const card = document.createElement("article");
    card.className = "cart-item";
    const image = document.createElement("img");
    image.className = "cart-item__image";
    image.src = item.image || "assets/images/strawberry-cake.svg";
    image.alt = item.imageAlt;
    image.width = 80;
    image.height = 80;

    const body = document.createElement("div");
    body.className = "cart-item__main";
    const name = document.createElement("h3");
    name.className = "cart-item__name";
    name.textContent = item.productName;
    body.appendChild(name);
    if (item.variantName) {
      const variant = document.createElement("p");
      variant.className = "cart-item__variant";
      variant.textContent = item.variantName;
      body.appendChild(variant);
    }

    const priceLine = document.createElement("div");
    priceLine.className = "cart-item__prices";
    const currentPrice = document.createElement("span");
    currentPrice.className = "cart-item__price";
    currentPrice.textContent = formatCurrency(item.unitPrice, item.currency);
    priceLine.appendChild(currentPrice);
    if (item.discountEnabled && item.regularPrice) {
      const originalPrice = document.createElement("s");
      originalPrice.className = "cart-item__original-price";
      originalPrice.textContent = formatCurrency(item.regularPrice, item.currency);
      priceLine.appendChild(originalPrice);
    }
    const subtotal = document.createElement("p");
    subtotal.className = "cart-item__subtotal";
    subtotal.textContent = formatCurrency(item.unitPrice * item.quantity, item.currency);
    subtotal.setAttribute("aria-label", "Subtotal " + subtotal.textContent);

    const quantity = document.createElement("div");
    quantity.className = "cart-item__quantity";
    const decrease = document.createElement("button");
    decrease.type = "button";
    decrease.dataset.cartDecrease = item.key;
    decrease.disabled = item.quantity <= 1;
    decrease.setAttribute("aria-label", "Kurangi jumlah " + formatProductName(item));
    decrease.textContent = "−";
    const quantityValue = document.createElement("span");
    quantityValue.setAttribute("aria-live", "polite");
    quantityValue.textContent = String(item.quantity);
    const increase = document.createElement("button");
    increase.type = "button";
    increase.dataset.cartIncrease = item.key;
    increase.setAttribute("aria-label", "Tambah jumlah " + formatProductName(item));
    increase.textContent = "+";
    quantity.append(decrease, quantityValue, increase);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "cart-item__remove";
    remove.dataset.cartRemove = item.key;
    remove.setAttribute("aria-label", "Hapus " + formatProductName(item) + " dari keranjang");
    remove.textContent = "×";
    card.append(image, body, priceLine, quantity, subtotal, remove);
    return card;
  };

  function render() {
    updateTrigger();
    itemsMount.replaceChildren();
    if (!items.length) {
      const empty = document.createElement("p");
      empty.className = "cart-panel__empty";
      empty.textContent = "Keranjang masih kosong.";
      itemsMount.appendChild(empty);
    } else {
      items.forEach(function (item) { itemsMount.appendChild(createCartItem(item)); });
    }
    checkoutButton.disabled = items.length === 0;
  }

  const addItem = function (product, variant) {
    const variantIsPriced = product.pricingModel === "variant";
    const unitPrice = Number(variantIsPriced && variant ? variant.price : product.price);
    const regularPrice = Number(variantIsPriced && variant ? variant.regularPrice : product.regularPrice) || null;
    const discountEnabled = Boolean(variantIsPriced && variant ? variant.discountEnabled : product.discountEnabled);
    const variantName = variant ? variant.name : "";
    const variantId = variant ? variant.id || variant.name : "";
    const key = String(product.id) + "::" + String(variantId || "product");
    const imageSource = variant && variant.image ? variant.image : product.image;
    const existing = items.find(function (item) { return item.key === key; });
    if (existing) {
      existing.quantity += 1;
    } else {
      items.push({
        key: key,
        productId: String(product.id),
        productName: String(product.name),
        variantId: String(variantId),
        variantName: String(variantName),
        image: imageSource ? new URL(imageSource, document.baseURI).href : "",
        imageAlt: String(variant && variant.imageAlt || product.imageAlt || product.name),
        unitPrice: unitPrice,
        regularPrice: regularPrice,
        discountEnabled: discountEnabled,
        currency: String(product.currency || "IDR"),
        quantity: 1
      });
    }
    persist();
    if (!cartDialog.open) openCart();
  };

  const showVariantPicker = function (product) {
    pendingProduct = product;
    selectedVariantIndex = -1;
    variantOptionsMount.replaceChildren();
    variantDialog.querySelector("[data-variant-product-name]").textContent = product.name;
    variantConfirmButton.disabled = true;
    product.variants.forEach(function (variant, index) {
      const option = document.createElement("button");
      option.type = "button";
      option.className = "cart-variant-option";
      option.dataset.variantIndex = String(index);
      option.setAttribute("aria-pressed", "false");
      option.textContent = variant.name;
      option.addEventListener("click", function () {
        selectedVariantIndex = index;
        variantOptionsMount.querySelectorAll("[data-variant-index]").forEach(function (button) {
          const selected = Number(button.dataset.variantIndex) === index;
          button.classList.toggle("is-selected", selected);
          button.setAttribute("aria-pressed", String(selected));
        });
        variantConfirmButton.disabled = false;
      });
      variantOptionsMount.appendChild(option);
    });
    variantDialog.showModal();
  };

  const openCart = function () {
    render();
    if (!cartDialog.open) {
      window.clearTimeout(cartCloseTimer);
      cartDialog.showModal();
      window.requestAnimationFrame(function () {
        cartDialog.classList.add("is-open");
      });
    }
  };
  const closeCart = function (afterClose) {
    if (!cartDialog.open) {
      if (afterClose) afterClose();
      return;
    }
    window.clearTimeout(cartCloseTimer);
    cartDialog.classList.remove("is-open");
    cartCloseTimer = window.setTimeout(function () {
      if (cartDialog.open) cartDialog.close();
      if (afterClose) afterClose();
    }, closeMotionDuration);
  };

  trigger.addEventListener("click", openCart);
  cartDialog.querySelector("[data-cart-close]").addEventListener("click", closeCart);
  cartDialog.addEventListener("click", function (event) {
    if (event.target === cartDialog) closeCart();
  });
  cartDialog.addEventListener("cancel", function (event) {
    event.preventDefault();
    closeCart();
  });
  cartDialog.querySelector("[data-cart-add-more]").addEventListener("click", function () {
    closeCart(function () { window.location.href = "shop.html"; });
  });
  itemsMount.addEventListener("click", function (event) {
    const remove = event.target.closest("[data-cart-remove]");
    const decrease = event.target.closest("[data-cart-decrease]");
    const increase = event.target.closest("[data-cart-increase]");
    if (remove) removeItem(remove.dataset.cartRemove);
    else if (decrease) updateQuantity(decrease.dataset.cartDecrease, -1);
    else if (increase) updateQuantity(increase.dataset.cartIncrease, 1);
  });
  variantDialog.querySelector("[data-variant-cancel]").addEventListener("click", function () {
    pendingProduct = null;
    variantDialog.close();
  });
  variantDialog.querySelector("[data-variant-confirm]").addEventListener("click", function () {
    if (!pendingProduct || selectedVariantIndex < 0) return;
    const selected = pendingProduct.variants[selectedVariantIndex];
    const product = pendingProduct;
    pendingProduct = null;
    variantDialog.close();
    addItem(product, selected);
  });
  variantDialog.addEventListener("click", function (event) {
    if (event.target === variantDialog) {
      pendingProduct = null;
      variantDialog.close();
    }
  });
  checkoutButton.addEventListener("click", function () {
    if (!items.length) return;
    const lines = items.map(function (item, index) {
      const name = formatProductName(item);
      const unitPrice = formatNumber(item.unitPrice);
      return item.quantity > 1
        ? (index + 1) + ". " + name + " - " + unitPrice + " x" + item.quantity + " = " + formatNumber(item.unitPrice * item.quantity)
        : (index + 1) + ". " + name + " - " + unitPrice;
    });
    const message = "Halo Dapoer RegAish, saya ingin memesan beberapa produk\n\n" + lines.join("\n");
    const config = window.DapoerRegAishConfig;
    if (!config || typeof config.whatsappUrlFor !== "function") return;
    window.open(config.whatsappUrlFor(message), "_blank", "noopener,noreferrer");
  });
  window.addEventListener("storage", function (event) {
    if (event.key !== storageKey) return;
    items = readItems();
    render();
  });

  window.DapoerCart = {
    addProduct: function (product) {
      const variants = Array.isArray(product.variants) ? product.variants : [];
      if (variants.length) showVariantPicker(product);
      else addItem(product, null);
    },
    open: openCart,
    close: closeCart
  };

  render();
  if (window.catalogProductsReady && typeof window.catalogProductsReady.then === "function") {
    window.catalogProductsReady.then(syncCatalogImages).catch(function () {});
  }
}());
