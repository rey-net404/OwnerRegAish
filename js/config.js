/* Central site configuration for seller contact. */
window.DapoerRegAishConfig = {
  supabaseUrl: "https://cgigtvkevgaggeqxvxmk.supabase.co",
  supabasePublishableKey: "sb_publishable_0VodJWBkNQRysXSXdVp9lA_4sjtyYoc",
  categoryLabels: {
    All: "Semua",
    Cakes: "Kue",
    Cookies: "Kue Kering",
    Pastries: "Pastri",
    Desserts: "Dessert",
    Dishes: "Hidangan"
  },
  sellerWhatsAppNumber: "6289514281396",
  whatsappUrlFor: function (message) {
    return "https://wa.me/" + this.sellerWhatsAppNumber + "?text=" + encodeURIComponent(message);
  }
};

