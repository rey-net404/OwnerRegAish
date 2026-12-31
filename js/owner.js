/* Owner sign-in and authorization gate. Database policies remain authoritative. */
(function () {
  "use strict";

  const status = document.querySelector("[data-owner-status]");
  const ownerStatusSlot = document.querySelector("[data-owner-status-slot]");
  const dashboardStatus = document.querySelector("[data-dashboard-status]");
  const login = document.querySelector("[data-owner-login]");
  const dashboard = document.querySelector("[data-owner-dashboard]");
  const form = document.querySelector("[data-owner-login-form]");
  const productsMount = document.querySelector("[data-owner-products]");
  const ownerSearch = document.querySelector("[data-owner-search]");
  const ownerCategoryFilters = document.querySelector("[data-owner-category-filters]");
  const ownerResultCount = document.querySelector("[data-owner-result-count]");
  const productForm = document.querySelector("[data-product-form]");
  const productFormStatus = document.querySelector("[data-product-form-status]");
  const pricingModel = document.querySelector("[data-pricing-model]");
  const productPricing = document.querySelector("[data-product-pricing]");
  const productDiscount = document.querySelector("[data-product-discount]");
  const productSaleWrap = document.querySelector("[data-product-sale-wrap]");
  const variantsMount = document.querySelector("[data-variants]");
  const productImagesInput = document.querySelector("[data-product-images]");
  const productPreviews = document.querySelector("[data-product-previews]");
  const editToolbar = document.querySelector("[data-edit-toolbar]");
  const editName = document.querySelector("[data-edit-name]");
  const nameInput = document.querySelector("[data-name-input]");
  const descriptionInput = document.querySelector("[data-description-input]");
  const client = window.catalogSupabase;
  const categoryLabels = window.DapoerRegAishConfig && window.DapoerRegAishConfig.categoryLabels;
  let editingProduct = null;
  let catalogProducts = [];
  let activeOwnerCategory = "All";
  let existingProductImages = [];
  let productPreviewUrls = [];
  if (!status || !login || !dashboard || !form) return;

  const setStatus = function (message, isError) {
    status.textContent = message;
    status.classList.toggle("is-error", Boolean(isError));
  };
  const escapeHtml = function (value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (character) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[character];
    });
  };
  const formatPrice = function (amount) {
    if (amount == null) return "Harga ditetapkan untuk setiap varian";
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }).format(amount);
  };

  const setProductFormStatus = function (message, isError) {
    if (!productFormStatus) return;
    productFormStatus.textContent = message;
    productFormStatus.classList.toggle("is-error", Boolean(isError));
  };


  const selectControls = Array.from(document.querySelectorAll("[data-select-control]"));
  const syncCustomSelect = function (control) {
    const nativeSelect = control.parentElement.querySelector("[data-native-select]");
    const selectedOption = nativeSelect.options[nativeSelect.selectedIndex];
    control.querySelector("[data-select-value]").textContent = selectedOption.textContent;
    control.querySelectorAll("[data-select-option]").forEach(function (option) {
      const selected = option.dataset.selectOption === nativeSelect.value;
      option.setAttribute("aria-checked", String(selected));
    });
  };
  const closeCustomSelect = function (control, returnFocus) {
    const trigger = control.querySelector("[data-select-trigger]");
    const menu = control.querySelector("[data-select-menu]");
    menu.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    control.classList.remove("is-open");
    if (returnFocus) trigger.focus();
  };
  const openCustomSelect = function (control) {
    selectControls.forEach(function (item) {
      if (item !== control) closeCustomSelect(item, false);
    });
    const menu = control.querySelector("[data-select-menu]");
    control.classList.add("is-open");
    menu.hidden = false;
    control.querySelector("[data-select-trigger]").setAttribute("aria-expanded", "true");
    const selectedOption = control.querySelector('[data-select-option][aria-checked="true"]');
    if (selectedOption) selectedOption.focus();
  };

  selectControls.forEach(function (control) {
    const nativeSelect = control.parentElement.querySelector("[data-native-select]");
    const trigger = control.querySelector("[data-select-trigger]");
    const menu = control.querySelector("[data-select-menu]");
    const options = Array.from(control.querySelectorAll("[data-select-option]"));
    syncCustomSelect(control);
    nativeSelect.addEventListener("change", function () { syncCustomSelect(control); });
    trigger.addEventListener("click", function () {
      if (menu.hidden) openCustomSelect(control);
      else closeCustomSelect(control, false);
    });
    trigger.addEventListener("keydown", function (event) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
        event.preventDefault();
        openCustomSelect(control);
      } else if (event.key === "Escape") {
        closeCustomSelect(control, false);
      }
    });
    options.forEach(function (option) {
      option.addEventListener("click", function () {
        nativeSelect.value = option.dataset.selectOption;
        nativeSelect.dispatchEvent(new Event("change", { bubbles: true }));
        closeCustomSelect(control, true);
      });
    });
    menu.addEventListener("keydown", function (event) {
      const currentIndex = options.indexOf(document.activeElement);
      let nextIndex = currentIndex;
      if (event.key === "ArrowDown") nextIndex = (currentIndex + 1) % options.length;
      else if (event.key === "ArrowUp") nextIndex = (currentIndex - 1 + options.length) % options.length;
      else if (event.key === "Home") nextIndex = 0;
      else if (event.key === "End") nextIndex = options.length - 1;
      else if (event.key === "Escape") {
        event.preventDefault();
        closeCustomSelect(control, true);
        return;
      } else if (event.key === "Tab") {
        closeCustomSelect(control, false);
        return;
      } else {
        return;
      }
      event.preventDefault();
      options[nextIndex].focus();
    });
  });
  document.addEventListener("pointerdown", function (event) {
    selectControls.forEach(function (control) {
      if (!control.contains(event.target)) closeCustomSelect(control, false);
    });
  });
  productForm.addEventListener("reset", function () {
    window.setTimeout(function () {
      selectControls.forEach(syncCustomSelect);
    }, 0);
  });

  const updatePricingVisibility = function () {
    const productMode = pricingModel.value === "product";
    productPricing.hidden = !productMode;
    productPricing.querySelector('[name="regular_price"]').required = productMode;
    productSaleWrap.hidden = !productMode || !productDiscount.checked;
    productSaleWrap.querySelector("input").required = productMode && productDiscount.checked;
    variantsMount.querySelectorAll("[data-variant-row]").forEach(function (row) {
      const variantPricing = row.querySelector("[data-variant-pricing]");
      const variantDiscount = row.querySelector("[data-variant-discount]");
      const regular = row.querySelector("[data-variant-regular]");
      const sale = row.querySelector("[data-variant-sale]");
      variantPricing.hidden = productMode;
      regular.required = !productMode;
      const saleWrap = row.querySelector("[data-variant-sale-wrap]");
      saleWrap.hidden = productMode || !variantDiscount.checked;
      sale.required = !productMode && variantDiscount.checked;
    });
  };

  const appendExistingImagePreview = function (mount, src, alt, onRemove) {
    const preview = document.createElement("div");
    preview.className = "owner-existing-image";
    const image = document.createElement("img");
    image.className = "owner-image-preview";
    image.src = src;
    image.alt = alt || "Foto produk";
    preview.appendChild(image);
    const remove = document.createElement("button");
    remove.className = "owner-existing-image__remove";
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Hapus foto");
    remove.addEventListener("click", onRemove);
    preview.appendChild(remove);
    mount.appendChild(preview);
    return preview;
  };

  const makeVariantRow = function (variant) {
    const row = document.createElement("div");
    row.className = "owner-variant-row";
    row.dataset.variantRow = "";
    row.innerHTML =
      '<div class="owner-variant-row__top">' +
      '<h3 class="owner-variant-row__title">Pilihan varian</h3>' +
      '<button class="owner-remove-variant" type="button" data-remove-variant>Hapus varian</button>' +
      '</div>' +
      '<label class="owner-field"><span>Nama varian <b aria-hidden="true">*</b></span>' +
      '<input type="text" maxlength="80" placeholder="Contoh: stroberi" data-variant-name required></label>' +
      '<div class="owner-variant-image-field"><label class="button owner-variant-photo-button">' +
      '<input type="file" accept="image/jpeg,image/png,image/webp" data-variant-image>' +
      '<span>Tambah Foto</span></label>' +
      '<div class="owner-image-previews" data-variant-previews></div></div>' +
      '<div data-variant-pricing hidden>' +
      '<label class="owner-field"><span>Harga normal (Rp)</span>' +
      '<input type="number" min="1" step="1" ' +
      'inputmode="numeric" placeholder="Masukkan nominal harga" data-variant-regular></label>' +
      '<label class="owner-discount-toggle"><input type="checkbox" data-variant-discount>' +
      '<span>Terapkan diskon untuk varian ini</span></label>' +
      '<label class="owner-field owner-sale-field" data-variant-sale-wrap hidden>' +
      '<span>Harga diskon (Rp)</span>' +
      '<input type="number" min="1" step="1" ' +
      'inputmode="numeric" placeholder="Masukkan nominal harga diskon" data-variant-sale>' +
      '</label></div>';
    if (variant) {
      row.dataset.variantId = variant.id;
      row.dataset.existingImagePath = variant.image_path || "";
      row.dataset.existingImageAlt = variant.image_alt || "";
      row.querySelector("[data-variant-name]").value = variant.name;
      row.querySelector("[data-variant-regular]").value = variant.regular_price || "";
      row.querySelector("[data-variant-discount]").checked = Boolean(variant.discount_enabled);
      row.querySelector("[data-variant-sale]").value = variant.sale_price || "";
      if (variant.image_path && variant.imageUrl) {
        appendExistingImagePreview(
          row.querySelector("[data-variant-previews]"),
          variant.imageUrl,
          variant.image_alt || variant.name,
          function () {
            row.dataset.removeVariantImage = "true";
            row.querySelector("[data-variant-previews]").replaceChildren();
          }
        );
      }
    }
    variantsMount.appendChild(row);
    row.querySelector("[data-remove-variant]").addEventListener("click", function () {
      row.remove();
      updatePricingVisibility();
    });
    row.querySelector("[data-variant-discount]").addEventListener("change", function (event) {
      updatePricingVisibility();
    });
    updatePricingVisibility();
    return row;
  };

  const validateImageFiles = function (files) {
    const accepted = ["image/jpeg", "image/png", "image/webp"];
    for (const file of files) {
      if (!accepted.includes(file.type)) return "Silakan pilih foto berformat JPEG, PNG, atau WebP.";
      if (file.size > 5 * 1024 * 1024) return "Ukuran setiap foto tidak boleh melebihi 5 MB.";
    }
    return "";
  };

  const previewImages = function (input, mount, multiple) {
    mount.replaceChildren();
    Array.from(input.files || []).forEach(function (file) {
      const image = document.createElement("img");
      image.className = "owner-image-preview";
      image.alt = file.name;
      image.src = URL.createObjectURL(file);
      mount.appendChild(image);
    });
    if (!multiple && input.files && input.files[0]) {
      const note = document.createElement("span");
      note.className = "owner-muted";
      note.textContent = input.files[0].name;
      mount.appendChild(note);
    }
  };

  const renderProductPreviews = function () {
    productPreviewUrls.forEach(function (url) { URL.revokeObjectURL(url); });
    productPreviewUrls = [];
    productPreviews.replaceChildren();
    existingProductImages.filter(function (image) { return !image.removed; }).forEach(function (image) {
      appendExistingImagePreview(productPreviews, image.url, image.alt_text, function () {
        image.removed = true;
        renderProductPreviews();
      });
    });
    Array.from(productImagesInput.files || []).forEach(function (file) {
      const url = URL.createObjectURL(file);
      productPreviewUrls.push(url);
      const image = document.createElement("img");
      image.className = "owner-image-preview";
      image.alt = file.name;
      image.src = url;
      productPreviews.appendChild(image);
    });
  };

  const resetProductEditor = function () {
    editingProduct = null;
    existingProductImages = [];
    editToolbar.hidden = true;
    editName.textContent = "";
    productForm.reset();
    variantsMount.replaceChildren();
    renderProductPreviews();
    document.querySelector("[data-name-count]").textContent = "0/" + nameInput.maxLength;
    document.querySelector("[data-description-count]").textContent = "0/" + descriptionInput.maxLength;
    window.setTimeout(updatePricingVisibility, 0);
  };

  const uploadImage = async function (productId, file) {
    const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
    const path = productId + "/" + crypto.randomUUID() + "." + extension;
      const result = await client.storage
        .from("catalog-images")
        .upload(path, file, { contentType: file.type, upsert: false });
    if (result.error) throw result.error;
    return path;
  };

  const clearCreatedProduct = async function (productId, uploadedPaths) {
    await client.from("catalog_products").delete().eq("id", productId);
    if (uploadedPaths.length) await client.storage.from("catalog-images").remove(uploadedPaths);
  };

  const saveProduct = async function (event) {
    event.preventDefault();
    if (editingProduct) return saveEditedProduct(event);
    const submit = productForm.querySelector('[type="submit"]');
    const data = new FormData(productForm);
    const mode = data.get("pricing_model");
    const productFiles = Array.from(productImagesInput.files || []);
    const variantRows = Array.from(variantsMount.querySelectorAll("[data-variant-row]"));
    const imageError = validateImageFiles(
      productFiles.concat(
        variantRows.map(function (row) {
          return row.querySelector("[data-variant-image]").files[0];
        }).filter(Boolean)
      )
    );
    const regularPrice = Number(data.get("regular_price"));
    const discountEnabled = data.get("product_discount_enabled") === "on";
    const salePrice = Number(data.get("sale_price"));
    const publishRequested = event.submitter && event.submitter.dataset.publish === "true";

    if (imageError) return setProductFormStatus(imageError, true);
    if (!productFiles.length) return setProductFormStatus("Silakan tambahkan minimal satu foto produk.", true);
    if (mode === "variant" && !variantRows.length) {
      return setProductFormStatus("Silakan tambahkan minimal satu varian untuk model harga ini.", true);
    }
    if (mode === "product" && (!Number.isFinite(regularPrice) || regularPrice <= 0)) {
      return setProductFormStatus("Masukkan nominal harga normal yang valid.", true);
    }
    if (
      mode === "product" &&
      discountEnabled &&
      (!Number.isFinite(salePrice) || salePrice <= 0 || salePrice >= regularPrice)
    ) {
      return setProductFormStatus("Harga diskon harus lebih rendah daripada harga normal.", true);
    }

    const variantData = [];
    for (const row of variantRows) {
      const name = row.querySelector("[data-variant-name]").value.trim();
      if (!name) return setProductFormStatus("Masukkan nama untuk setiap varian.", true);
      if (mode === "variant") {
        const regular = Number(row.querySelector("[data-variant-regular]").value);
        const enabled = row.querySelector("[data-variant-discount]").checked;
        const sale = Number(row.querySelector("[data-variant-sale]").value);
        if (!Number.isFinite(regular) || regular <= 0) {
          return setProductFormStatus("Masukkan nominal harga normal yang valid untuk setiap varian.", true);
        }
        if (enabled && (!Number.isFinite(sale) || sale <= 0 || sale >= regular)) {
          return setProductFormStatus("Harga diskon varian harus lebih rendah daripada harga normal.", true);
        }
        variantData.push({
          id: row.dataset.variantId || null,
          name: name,
          regular_price: regular,
          discount_enabled: enabled,
          sale_price: enabled ? sale : null,
          existing_image_path: row.dataset.existingImagePath || null,
          existing_image_alt: row.dataset.existingImageAlt || "",
          remove_existing_image: row.dataset.removeVariantImage === "true",
          file: row.querySelector("[data-variant-image]").files[0] || null
        });
      } else {
        variantData.push({
          id: row.dataset.variantId || null,
          name: name,
          regular_price: null,
          discount_enabled: false,
          sale_price: null,
          existing_image_path: row.dataset.existingImagePath || null,
          existing_image_alt: row.dataset.existingImageAlt || "",
          remove_existing_image: row.dataset.removeVariantImage === "true",
          file: row.querySelector("[data-variant-image]").files[0] || null
        });
      }
    }

    submit.disabled = true;
    setProductFormStatus("Menyimpan produk dan mengunggah foto…");
    const name = String(data.get("name")).trim();
    const slugBase = name
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 90) || "product";
    const productId = crypto.randomUUID();
    const productPayload = {
      id: productId,
      slug: slugBase + "-" + crypto.randomUUID().slice(0, 8),
      name: name,
      short_description: String(data.get("description"))
        .trim()
        .slice(0, 240),
      description: String(data.get("description")).trim(),
      category: data.get("category"),
      pricing_model: mode,
      discount_enabled: mode === "product" && discountEnabled,
      regular_price: mode === "product" ? regularPrice : null,
      sale_price: mode === "product" && discountEnabled
        ? salePrice
        : null,
      is_published: false
    };
    const uploadedPaths = [];

    try {
      const imageRows = [];
      for (let index = 0; index < productFiles.length; index += 1) {
        const path = await uploadImage(productId, productFiles[index]);
        uploadedPaths.push(path);
        imageRows.push({
          product_id: productId,
          storage_path: path,
          alt_text: "Foto produk " + name + " " + (index + 1),
          sort_order: index
        });
      }
      for (const variant of variantData) {
        if (!variant.file) continue;
        variant.image_path = await uploadImage(productId, variant.file);
        uploadedPaths.push(variant.image_path);
      }

      const inserted = await client.from("catalog_products").insert(productPayload).select("id").single();
      if (inserted.error) throw inserted.error;

      const savedImages = await client.from("catalog_product_images").insert(imageRows);
      if (savedImages.error) throw savedImages.error;

      for (let index = 0; index < variantData.length; index += 1) {
        const variant = variantData[index];
        const savedVariant = await client
          .from("catalog_variants")
          .insert({
            product_id: productId,
            name: variant.name,
            image_path: variant.image_path || null,
            image_alt: variant.image_path ? variant.name + " untuk " + name : "",
            regular_price: variant.regular_price,
            discount_enabled: variant.discount_enabled,
            sale_price: variant.sale_price,
            sort_order: index
          });
        if (savedVariant.error) throw savedVariant.error;
      }

      if (publishRequested) {
        const published = await client.from("catalog_products").update({ is_published: true }).eq("id", productId);
        if (published.error) throw published.error;
      }

      productForm.reset();
      variantsMount.replaceChildren();
      productPreviews.replaceChildren();
      updatePricingVisibility();
      document.querySelector("[data-name-count]").textContent = "0/" + nameInput.maxLength;
      document.querySelector("[data-description-count]").textContent = "0/" + descriptionInput.maxLength;
      setProductFormStatus(
        publishRequested
          ? "Produk berhasil dipublikasikan dengan label Ready by Order."
          : "Produk berhasil disimpan sebagai draf."
      );
      await renderProducts();
    } catch (error) {
      if (productId) await clearCreatedProduct(productId, uploadedPaths);
      setProductFormStatus("Produk gagal disimpan. Periksa konfigurasi basis data, izin foto, dan isian formulir.", true);
    } finally {
      submit.disabled = false;
    }
  };

  const saveEditedProduct = async function (event) {
    event.preventDefault();
    const submitButtons = Array.from(productForm.querySelectorAll("[data-save-product]"));
    const data = new FormData(productForm);
    const mode = data.get("pricing_model");
    const productFiles = Array.from(productImagesInput.files || []);
    const variantRows = Array.from(variantsMount.querySelectorAll("[data-variant-row]"));
    const imageError = validateImageFiles(
      productFiles.concat(variantRows.map(function (row) {
        return row.querySelector("[data-variant-image]").files[0];
      }).filter(Boolean))
    );
    const regularPrice = Number(data.get("regular_price"));
    const discountEnabled = data.get("product_discount_enabled") === "on";
    const salePrice = Number(data.get("sale_price"));
    const publishRequested = event.submitter && event.submitter.dataset.publish === "true";
    const retainedImages = existingProductImages.filter(function (image) { return !image.removed; });

    if (imageError) return setProductFormStatus(imageError, true);
    if (!retainedImages.length && !productFiles.length) {
      return setProductFormStatus("Produk harus memiliki minimal satu foto.", true);
    }
    if (mode === "variant" && !variantRows.length) {
      return setProductFormStatus("Tambahkan minimal satu varian untuk model harga ini.", true);
    }
    if (mode === "product" && (!Number.isFinite(regularPrice) || regularPrice <= 0)) {
      return setProductFormStatus("Masukkan nominal harga normal yang valid.", true);
    }
    if (mode === "product" && discountEnabled &&
      (!Number.isFinite(salePrice) || salePrice <= 0 || salePrice >= regularPrice)) {
      return setProductFormStatus("Harga diskon harus lebih rendah daripada harga normal.", true);
    }

    const variantData = [];
    const variantNames = new Set();
    for (const row of variantRows) {
      const name = row.querySelector("[data-variant-name]").value.trim();
      if (!name) return setProductFormStatus("Masukkan nama untuk setiap varian.", true);
      if (variantNames.has(name.toLocaleLowerCase("id-ID"))) {
        return setProductFormStatus("Nama setiap varian harus berbeda.", true);
      }
      variantNames.add(name.toLocaleLowerCase("id-ID"));
      const regular = mode === "variant" ? Number(row.querySelector("[data-variant-regular]").value) : null;
      const enabled = mode === "variant" && row.querySelector("[data-variant-discount]").checked;
      const sale = enabled ? Number(row.querySelector("[data-variant-sale]").value) : null;
      if (mode === "variant" && (!Number.isFinite(regular) || regular <= 0)) {
        return setProductFormStatus("Masukkan nominal harga normal yang valid untuk setiap varian.", true);
      }
      if (enabled && (!Number.isFinite(sale) || sale <= 0 || sale >= regular)) {
        return setProductFormStatus("Harga diskon varian harus lebih rendah daripada harga normal.", true);
      }
      variantData.push({
        id: row.dataset.variantId || null,
        name: name,
        regular_price: regular,
        discount_enabled: enabled,
        sale_price: sale,
        existing_image_path: row.dataset.existingImagePath || null,
        remove_existing_image: row.dataset.removeVariantImage === "true",
        existing_image_alt: row.dataset.existingImageAlt || "",
        file: row.querySelector("[data-variant-image]").files[0] || null
      });
    }

    submitButtons.forEach(function (button) { button.disabled = true; });
    setProductFormStatus("Mengunggah foto dan menyimpan perubahan…");
    const oldProduct = editingProduct;
    const productId = oldProduct.id;
    const oldImages = oldProduct.catalog_product_images || [];
    const oldVariants = oldProduct.catalog_variants || [];
    const uploadedPaths = [];
    let productUpdated = false;
    let imageRowsChanged = false;
    let variantRowsChanged = false;
    let recoverySucceeded = true;

    const name = String(data.get("name")).trim();
    const description = String(data.get("description")).trim();
    const slugBase = name
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 90) || "product";
    const updatedSlug = name === oldProduct.name
      ? oldProduct.slug
      : slugBase + "-" + crypto.randomUUID().slice(0, 8);

    try {
      const newImagePaths = [];
      for (const file of productFiles) {
        const path = await uploadImage(productId, file);
        uploadedPaths.push(path);
        newImagePaths.push(path);
      }
      for (const variant of variantData) {
        if (!variant.file) continue;
        variant.image_path = await uploadImage(productId, variant.file);
        uploadedPaths.push(variant.image_path);
      }

      const desiredImages = retainedImages.map(function (image, index) {
        return {
          id: image.id,
          product_id: productId,
          storage_path: image.storage_path,
          alt_text: image.alt_text || name,
          sort_order: index
        };
      });
      newImagePaths.forEach(function (path, index) {
        desiredImages.push({
          product_id: productId,
          storage_path: path,
          alt_text: "Foto produk " + name + " " + (retainedImages.length + index + 1),
          sort_order: retainedImages.length + index
        });
      });
      const desiredVariants = variantData.map(function (variant, index) {
        const imagePath = variant.file
          ? variant.image_path
          : variant.remove_existing_image ? null : variant.existing_image_path;
        return {
          id: variant.id || undefined,
          product_id: productId,
          name: variant.name,
          image_path: imagePath,
          image_alt: imagePath ? variant.name + " untuk " + name : "",
          regular_price: variant.regular_price,
          discount_enabled: variant.discount_enabled,
          sale_price: variant.sale_price,
          sort_order: index
        };
      });
      const productPayload = {
        slug: updatedSlug,
        name: name,
        short_description: description.slice(0, 240),
        description: description,
        category: data.get("category"),
        pricing_model: mode,
        discount_enabled: mode === "product" && discountEnabled,
        regular_price: mode === "product" ? regularPrice : null,
        sale_price: mode === "product" && discountEnabled ? salePrice : null,
        is_published: false
      };

      const updatedProduct = await client
        .from("catalog_products")
        .update(productPayload)
        .eq("id", productId)
        .select("id")
        .single();
      if (updatedProduct.error) throw updatedProduct.error;
      productUpdated = true;

      const deletedImages = await client.from("catalog_product_images").delete().eq("product_id", productId);
      if (deletedImages.error) throw deletedImages.error;
      imageRowsChanged = true;
      if (desiredImages.length) {
        const savedImages = await client.from("catalog_product_images").insert(desiredImages);
        if (savedImages.error) throw savedImages.error;
      }

      const deletedVariants = await client.from("catalog_variants").delete().eq("product_id", productId);
      if (deletedVariants.error) throw deletedVariants.error;
      variantRowsChanged = true;
      if (desiredVariants.length) {
        const savedVariants = await client.from("catalog_variants").insert(desiredVariants);
        if (savedVariants.error) throw savedVariants.error;
      }

      if (publishRequested) {
        const published = await client.from("catalog_products").update({ is_published: true }).eq("id", productId);
        if (published.error) throw published.error;
      }

      const usedPaths = new Set(desiredImages.map(function (image) { return image.storage_path; }));
      desiredVariants.forEach(function (variant) {
        if (variant.image_path) usedPaths.add(variant.image_path);
      });
      const oldPaths = oldImages.map(function (image) { return image.storage_path; })
        .concat(oldVariants.map(function (variant) { return variant.image_path; }).filter(Boolean));
      const obsoletePaths = Array.from(new Set(oldPaths)).filter(function (path) { return !usedPaths.has(path); });
      let cleanupFailed = false;
      if (obsoletePaths.length) {
        const removed = await client.storage.from("catalog-images").remove(obsoletePaths);
        cleanupFailed = Boolean(removed.error);
      }

      resetProductEditor();
      setProductFormStatus(cleanupFailed
        ? "Perubahan tersimpan, tetapi beberapa foto lama belum dapat dihapus."
        : publishRequested
          ? "Perubahan berhasil disimpan dan produk ditampilkan dengan label Ready by Order."
          : "Perubahan berhasil disimpan sebagai draf.");
      await renderProducts();
    } catch (error) {
      if (productUpdated) {
        const restoredProduct = await client.from("catalog_products").update({
          slug: oldProduct.slug,
          name: oldProduct.name,
          short_description: oldProduct.short_description,
          description: oldProduct.description,
          category: oldProduct.category,
          pricing_model: oldProduct.pricing_model,
          discount_enabled: oldProduct.discount_enabled,
          regular_price: oldProduct.regular_price,
          sale_price: oldProduct.sale_price,
          is_published: false,
          sort_order: oldProduct.sort_order
        }).eq("id", productId);
        recoverySucceeded = recoverySucceeded && !restoredProduct.error;
      }
      if (variantRowsChanged) {
        const clearVariants = await client.from("catalog_variants").delete().eq("product_id", productId);
        const restoreVariants = clearVariants.error || !oldVariants.length
          ? clearVariants
          : await client.from("catalog_variants").insert(oldVariants);
        recoverySucceeded = recoverySucceeded && !restoreVariants.error;
      }
      if (imageRowsChanged) {
        const clearImages = await client.from("catalog_product_images").delete().eq("product_id", productId);
        const restoreImages = clearImages.error || !oldImages.length
          ? clearImages
          : await client.from("catalog_product_images").insert(oldImages);
        recoverySucceeded = recoverySucceeded && !restoreImages.error;
      }
      if (productUpdated && recoverySucceeded && oldProduct.is_published) {
        const republished = await client.from("catalog_products").update({ is_published: true }).eq("id", productId);
        recoverySucceeded = recoverySucceeded && !republished.error;
      }
      if (recoverySucceeded && uploadedPaths.length) {
        const removed = await client.storage.from("catalog-images").remove(uploadedPaths);
        recoverySucceeded = !removed.error;
      }
      setProductFormStatus(recoverySucceeded
        ? "Perubahan gagal disimpan. Data sebelumnya tetap dipertahankan."
        : "Perubahan gagal disimpan dan pemulihan data belum tuntas. Muat ulang daftar produk sebelum mencoba kembali.", true);
    } finally {
      submitButtons.forEach(function (button) { button.disabled = false; });
    }
  };

  if (!client) {
    login.hidden = false;
    setStatus(window.catalogSupabaseError || "Koneksi Supabase belum tersedia. Periksa konfigurasi koneksi.", true);
    form.querySelectorAll("input, button").forEach(function (control) {
      control.disabled = true;
    });
    return;
  }

  const renderProducts = async function () {
    productsMount.innerHTML = '<p class="owner-muted">Memuat katalog…</p>';
    const result = await client
      .from("catalog_products")
      .select("id, name, category, pricing_model, regular_price, sale_price, discount_enabled, is_published")
      .order("updated_at", { ascending: false });
    if (result.error) {
      productsMount.innerHTML =
        '<p class="owner-error">Katalog gagal dimuat. Pastikan migrasi Supabase telah diterapkan.</p>';
      return;
    }
    catalogProducts = result.data;
    renderProductGroups();
  };

  const renderProductGroups = function () {
    const query = ownerSearch ? ownerSearch.value.trim().toLocaleLowerCase("id") : "";
    const categories = ["Cakes", "Cookies", "Pastries", "Desserts"];
    const filteredProducts = catalogProducts.filter(function (product) {
      const matchesCategory = activeOwnerCategory === "All" || product.category === activeOwnerCategory;
      return matchesCategory && (!query || product.name.toLocaleLowerCase("id").includes(query));
    });
    if (ownerResultCount) {
      ownerResultCount.textContent = filteredProducts.length + " produk";
    }
    if (!filteredProducts.length) {
      productsMount.innerHTML = '<p class="owner-product-category__empty">' +
        (catalogProducts.length ? 'Produk tidak ditemukan. Coba kata kunci atau kategori lain.' : 'Belum ada produk di katalog.') +
        '</p>';
      return;
    }

    const visibleCategories = activeOwnerCategory === "All" ? categories : [activeOwnerCategory];
    productsMount.innerHTML = visibleCategories.map(function (category) {
      const categoryProducts = filteredProducts.filter(function (product) {
        return product.category === category;
      });
      if (!categoryProducts.length) return "";
      const categoryLabel = categoryLabels && categoryLabels[category] || category;
      const productRows = categoryProducts.map(function (product) {
        const price = product.pricing_model === "product"
          ? (product.discount_enabled
            ? '<s>' + escapeHtml(formatPrice(product.regular_price)) + '</s> ' +
              escapeHtml(formatPrice(product.sale_price))
            : escapeHtml(formatPrice(product.regular_price)))
          : "Harga untuk setiap varian";

        return '<li class="owner-product" data-product-id="' + escapeHtml(product.id) + '">' +
          '<div><h3>' + escapeHtml(product.name) + '</h3>' +
          '<p>' + escapeHtml(categoryLabel) + ' · ' + price + '</p></div>' +
          '<div class="owner-product__actions">' +
          '<span class="owner-product__state">' + (product.is_published ? "Dipublikasikan" : "Draf") + '</span>' +
          '<button class="button" type="button" data-edit-product="' + escapeHtml(product.id) + '">Edit</button>' +
          '<button class="button" type="button" data-toggle-published="' + escapeHtml(product.id) + '" ' +
          'data-current-published="' + String(product.is_published) + '">' +
          (product.is_published ? "Sembunyikan" : "Publikasikan") + '</button>' +
          '<button class="button" type="button" data-delete-product="' + escapeHtml(product.id) + '">Hapus</button>' +
          '</div></li>';
      }).join("");

      return '<section class="owner-product-category" aria-labelledby="owner-category-' + escapeHtml(category) + '">' +
        '<h3 id="owner-category-' + escapeHtml(category) + '">' + escapeHtml(categoryLabel) +
        '<span class="owner-product-category__count">' + categoryProducts.length + '</span></h3>' +
        '<ul class="owner-product-list">' + productRows + '</ul>' +
        '</section>';
    }).join("");
  };

  const startEditing = async function (productId) {
    setProductFormStatus("Memuat data produk…");
    const result = await client
      .from("catalog_products")
      .select("id, slug, name, short_description, description, category, pricing_model, discount_enabled, regular_price, sale_price, is_published, sort_order, catalog_product_images(id, storage_path, alt_text, sort_order), catalog_variants(id, name, image_path, image_alt, regular_price, discount_enabled, sale_price, sort_order)")
      .eq("id", productId)
      .single();
    if (result.error) {
      setProductFormStatus("Data produk gagal dimuat. Silakan coba kembali.", true);
      return;
    }

    const product = result.data;
    product.catalog_product_images = (product.catalog_product_images || []).slice()
      .sort(function (a, b) { return a.sort_order - b.sort_order; });
    product.catalog_variants = (product.catalog_variants || []).slice()
      .sort(function (a, b) { return a.sort_order - b.sort_order; });
    const imagePaths = product.catalog_product_images.map(function (image) { return image.storage_path; })
      .concat(product.catalog_variants.map(function (variant) { return variant.image_path; }).filter(Boolean));
    const urlByPath = new Map();
    if (imagePaths.length) {
      const signed = await client.storage.from("catalog-images").createSignedUrls(imagePaths, 3600);
      if (signed.error) {
        setProductFormStatus("Foto produk gagal dimuat. Periksa izin penyimpanan, lalu coba kembali.", true);
        return;
      }
      signed.data.forEach(function (image) {
        if (image.path && image.signedUrl) urlByPath.set(image.path, image.signedUrl);
      });
    }

    resetProductEditor();
    editingProduct = product;
    existingProductImages = product.catalog_product_images.map(function (image) {
      return Object.assign({}, image, {
        url: urlByPath.get(image.storage_path) || "",
        removed: false
      });
    });
    productForm.elements.name.value = product.name;
    productForm.elements.description.value = product.description || product.short_description || "";
    productForm.querySelector('[name="category"]').value = product.category;
    productForm.querySelector('[name="category"]').dispatchEvent(new Event("change", { bubbles: true }));
    pricingModel.value = product.pricing_model;
    pricingModel.dispatchEvent(new Event("change", { bubbles: true }));
    productForm.elements.regular_price.value = product.regular_price || "";
    productForm.elements.sale_price.value = product.sale_price || "";
    productDiscount.checked = Boolean(product.discount_enabled);
    product.catalog_variants.forEach(function (variant) {
      makeVariantRow(Object.assign({}, variant, {
        imageUrl: variant.image_path ? urlByPath.get(variant.image_path) || "" : ""
      }));
    });
    renderProductPreviews();
    updatePricingVisibility();
    document.querySelector("[data-name-count]").textContent = nameInput.value.length + "/" + nameInput.maxLength;
    document.querySelector("[data-description-count]").textContent = descriptionInput.value.length + "/" + descriptionInput.maxLength;
    editName.textContent = product.name;
    editToolbar.hidden = false;
    setProductFormStatus("Produk dimuat. Perbarui informasi yang diperlukan, lalu simpan perubahan.");
    productForm.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const showSession = async function (session) {
    if (!session) {
      ownerStatusSlot.appendChild(status);
      dashboard.hidden = true;
      login.hidden = false;
      setStatus("Silakan masuk menggunakan akun pemilik.");
      return;
    }

    setStatus("Memeriksa hak akses pemilik…");
    const authorization = await client.rpc("is_catalog_owner");
    if (authorization.error || authorization.data !== true) {
      await client.auth.signOut();
      ownerStatusSlot.appendChild(status);
      dashboard.hidden = true;
      login.hidden = false;
      setStatus("Hak akses pemilik belum terverifikasi. Periksa UUID pada daftar akses dan konfigurasi basis data.", true);
      return;
    }

    login.hidden = true;
    dashboard.hidden = false;
    dashboardStatus.appendChild(status);
    setStatus("Successfully Login");
    await renderProducts();
  };

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    const values = new FormData(form);
    submit.disabled = true;
    setStatus("Sedang memproses autentikasi…");
    const result = await client.auth.signInWithPassword({
      email: String(values.get("email")).trim(),
      password: String(values.get("password"))
    });
    submit.disabled = false;
    if (result.error) {
      setStatus("Gagal masuk. Periksa kembali email dan kata sandi Anda.", true);
      return;
    }
    await showSession(result.data.session);
  });

  productForm.addEventListener("submit", saveProduct);
  pricingModel.addEventListener("change", updatePricingVisibility);
  productDiscount.addEventListener("change", updatePricingVisibility);
  document.querySelector("[data-add-variant]").addEventListener("click", makeVariantRow);
  productImagesInput.addEventListener("change", function () {
    const error = validateImageFiles(Array.from(productImagesInput.files || []));
    renderProductPreviews();
    if (error) setProductFormStatus(error, true);
  });
  productForm.addEventListener("change", function (event) {
    if (event.target.matches("[data-variant-image]")) {
      const error = validateImageFiles(Array.from(event.target.files || []));
      const previews = event.target
        .closest(".owner-variant-row")
        .querySelector("[data-variant-previews]");
      previewImages(event.target, previews, false);
      if (error) setProductFormStatus(error, true);
    }
  });
  const updateCharacterCount = function (input, output) {
    output.textContent = input.value.length + "/" + input.maxLength;
  };
  nameInput.addEventListener("input", function () {
    updateCharacterCount(nameInput, document.querySelector("[data-name-count]"));
  });
  descriptionInput.addEventListener("input", function () {
    updateCharacterCount(descriptionInput, document.querySelector("[data-description-count]"));
  });
  pricingModel.addEventListener("change", function () {
    document.querySelector("[data-pricing-hint]").textContent = pricingModel.value === "product"
      ? "Harga ini berlaku untuk seluruh pilihan produk."
      : "Setiap varian memiliki harga dan pengaturan diskon tersendiri.";
  });

  if (ownerSearch) ownerSearch.addEventListener("input", renderProductGroups);
  if (ownerCategoryFilters) ownerCategoryFilters.addEventListener("click", function (event) {
    const button = event.target.closest("[data-owner-category]");
    if (!button) return;
    activeOwnerCategory = button.dataset.ownerCategory;
    ownerCategoryFilters.querySelectorAll("[data-owner-category]").forEach(function (categoryButton) {
      const selected = categoryButton === button;
      categoryButton.classList.toggle("is-active", selected);
      categoryButton.setAttribute("aria-pressed", String(selected));
    });
    renderProductGroups();
  });

  productsMount.addEventListener("click", async function (event) {
    const edit = event.target.closest("[data-edit-product]");
    const toggle = event.target.closest("[data-toggle-published]");
    const remove = event.target.closest("[data-delete-product]");
    if (edit) {
      edit.disabled = true;
      await startEditing(edit.dataset.editProduct);
      edit.disabled = false;
      return;
    }
    if (toggle) {
      toggle.disabled = true;
      const nextState = toggle.dataset.currentPublished !== "true";
      const result = await client
        .from("catalog_products")
        .update({ is_published: nextState })
        .eq("id", toggle.dataset.togglePublished);
      if (result.error) {
      setStatus("Status produk gagal diperbarui. Silakan coba kembali.", true);
        toggle.disabled = false;
        return;
      }
      setStatus(
        nextState
          ? "Produk berhasil dipublikasikan dengan label Ready by Order."
          : "Produk berhasil disembunyikan dari pengunjung."
      );
      await renderProducts();
      return;
    }
    if (remove) {
      const productId = remove.dataset.deleteProduct;
      if (!window.confirm("Hapus produk beserta seluruh fotonya? Tindakan ini tidak dapat dibatalkan.")) return;
      remove.disabled = true;
      const [images, variants] = await Promise.all([
        client.from("catalog_product_images").select("storage_path").eq("product_id", productId),
        client.from("catalog_variants").select("image_path").eq("product_id", productId)
      ]);
      if (images.error || variants.error) {
      setStatus("Produk belum dapat dihapus. Silakan coba kembali.", true);
        remove.disabled = false;
        return;
      }
      const paths = images.data
        .map(function (item) { return item.storage_path; })
        .concat(variants.data.map(function (item) { return item.image_path; }).filter(Boolean));
      const deleted = await client
        .from("catalog_products")
        .delete()
        .eq("id", productId);
      if (deleted.error) {
        setStatus("Produk gagal dihapus. Silakan coba kembali.", true);
        remove.disabled = false;
        return;
      }
      if (paths.length) await client.storage.from("catalog-images").remove(paths);
      setStatus("Produk berhasil dihapus.");
      await renderProducts();
    }
  });

  document.querySelector("[data-cancel-edit]").addEventListener("click", function () {
    resetProductEditor();
    setProductFormStatus("Pengeditan dibatalkan.");
  });

  document.querySelector("[data-owner-signout]").addEventListener("click", async function () {
    await client.auth.signOut();
    setStatus("Signed Out");
  });

  document.querySelector("[data-password-toggle]").addEventListener("click", function (event) {
    const button = event.currentTarget;
    const input = form.elements.password;
    const reveal = input.type === "password";
    input.type = reveal ? "text" : "password";
    button.textContent = reveal ? "Sembunyikan" : "Lihat";
    button.setAttribute("aria-label", reveal ? "Sembunyikan kata sandi" : "Tampilkan kata sandi");
  });

  client.auth.getSession().then(function (result) {
    if (result.error) {
      login.hidden = false;
      setStatus("Sesi tidak dapat diperiksa. Muat ulang halaman, lalu coba kembali.", true);
      return;
    }
    return showSession(result.data.session);
  });
  client.auth.onAuthStateChange(function (event, session) {
    if (event === "SIGNED_OUT") showSession(null);
  });
}());
