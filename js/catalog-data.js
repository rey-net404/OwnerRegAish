/* Load published catalog records and signed URLs for the private image bucket. */
(function () {
  "use strict";

  const client = window.catalogSupabase;
  const catalog = window.DapoerRegAish || (window.DapoerRegAish = {});
  const fallback = Array.isArray(catalog.products) ? catalog.products : [];

  const load = async function () {
    if (!client) return fallback;
    const result = await client.from("catalog_products")
      .select("id, slug, name, short_description, description, category, pricing_model, discount_enabled, regular_price, sale_price, is_published, catalog_product_images(id, storage_path, alt_text, sort_order), catalog_variants(id, name, image_path, image_alt, regular_price, discount_enabled, sale_price, sort_order)")
      .eq("is_published", true)
      .order("sort_order", { ascending: true })
      .order("sort_order", { ascending: true, referencedTable: "catalog_product_images" });
    if (result.error) {
      console.warn("Supabase catalog unavailable; using bundled sample products.", result.error.message);
      return fallback;
    }

    const paths = [];
    result.data.forEach(function (product) {
      (product.catalog_product_images || []).forEach(function (image) { if (image.storage_path) paths.push(image.storage_path); });
      (product.catalog_variants || []).forEach(function (variant) { if (variant.image_path) paths.push(variant.image_path); });
    });
    const uniquePaths = Array.from(new Set(paths));
    const urlByPath = new Map();
    if (uniquePaths.length) {
      const signed = await client.storage.from("catalog-images").createSignedUrls(uniquePaths, 3600);
      if (signed.error) {
        console.warn("Product images could not be loaded.", signed.error.message);
      } else {
        signed.data.forEach(function (item) {
          if (item.path && item.signedUrl) urlByPath.set(item.path, item.signedUrl);
        });
      }
    }

    return result.data.map(function (row) {
      const images = (row.catalog_product_images || []).slice().sort(function (a, b) { return a.sort_order - b.sort_order; });
      const variants = (row.catalog_variants || []).slice().sort(function (a, b) { return a.sort_order - b.sort_order; }).map(function (variant) {
        return {
          id: variant.id,
          name: variant.name,
          image: variant.image_path ? urlByPath.get(variant.image_path) || "" : "",
          imageAlt: variant.image_alt || variant.name,
          regularPrice: variant.regular_price,
          discountEnabled: variant.discount_enabled,
          salePrice: variant.sale_price,
          price: variant.discount_enabled ? variant.sale_price : variant.regular_price
        };
      });
      const startingVariant = row.pricing_model === "variant"
        ? variants.reduce(function (lowest, variant) {
          return lowest === null || variant.price < lowest.price ? variant : lowest;
        }, null)
        : null;
      const basePrice = row.pricing_model === "product"
        ? (row.discount_enabled ? row.sale_price : row.regular_price)
        : startingVariant && startingVariant.price;
      const primaryImage = images[0];
      return {
        id: row.slug,
        databaseId: row.id,
        name: row.name,
        price: basePrice,
        regularPrice: row.pricing_model === "product" ? row.regular_price : startingVariant && startingVariant.regularPrice,
        salePrice: row.pricing_model === "product" ? row.sale_price : startingVariant && startingVariant.salePrice,
        discountEnabled: row.pricing_model === "product" ? row.discount_enabled : Boolean(startingVariant && startingVariant.discountEnabled),
        pricingModel: row.pricing_model,
        currency: "IDR",
        category: row.category,
        availability: { cardLabel: "Ready by Order", detailLabel: "Ready by Order" },
        shortDescription: row.short_description,
        description: row.description,
        image: primaryImage ? urlByPath.get(primaryImage.storage_path) || "" : "",
        imageAlt: primaryImage ? primaryImage.alt_text || row.name : row.name,
        images: images.map(function (item) { return { url: urlByPath.get(item.storage_path) || "", alt: item.alt_text || row.name }; }),
        variants: variants,
        details: []
      };
    });
  };

  window.catalogProductsReady = load().then(function (products) {
    catalog.products = products;
    return products;
  });
}());
