export interface LegalContent {
  title: string;
  intro: string;
  sections: { heading: string; body: string }[];
}

export const LEGAL: Record<string, LegalContent> = {
  terms: {
    title: "Terms & Conditions",
    intro: "By using The SP Food you agree to these terms.",
    sections: [
      { heading: "Our service", body: "The SP Food is a local food delivery service in Faisalabad. We take your order, pass it to the restaurant and deliver it to your address in our delivery areas." },
      { heading: "Orders and prices", body: "Prices and delivery fees are shown before you place an order. Restaurants may change menu prices or run out of items, and we will contact you if your order is affected." },
      { heading: "Delivery", body: "Delivery times shown are estimates and can change with weather, traffic and kitchen workload. Please give a correct address and phone number and keep your phone available." },
      { heading: "Offers and rewards", body: "Discounts, free delivery offers and spin rewards are limited-time promotions. They cannot be exchanged for cash and we may change or end them at any time." },
      { heading: "Your account", body: "Please keep your login details private and give accurate information. We may suspend accounts that misuse the service, place fake orders or abuse our riders or staff." },
      { heading: "Changes", body: "We may update these terms from time to time. Continuing to use the site means you accept the latest version." },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    intro: "This explains what information we collect and how we use it.",
    sections: [
      { heading: "What we collect", body: "Your name, phone number, email, delivery address and map location, your order history, and basic device information needed to run the site." },
      { heading: "How we use it", body: "To take and deliver your orders, contact you about them, give rewards and offers, handle complaints and improve the service." },
      { heading: "Who sees it", body: "The restaurant and rider handling your order see your name, phone and address. We use trusted service providers for hosting, maps and notifications. We do not sell your personal information." },
      { heading: "Keeping it safe", body: "We use reasonable measures to protect your data, but no online service can promise complete security." },
      { heading: "Your choices", body: "You can ask us to correct or delete your account information by emailing admin@thespfood.pk." },
    ],
  },
  refund: {
    title: "Refund & Cancellation Policy",
    intro: "We want every order to arrive right. This is what happens when it does not.",
    sections: [
      { heading: "Cancelling an order", body: "You can cancel before the restaurant starts preparing your food. Once preparation has started, we may not be able to cancel or refund it." },
      { heading: "Problems with your order", body: "If items are missing, wrong, spoiled or the order does not arrive, contact us within 1 hour of delivery with your order number and, if possible, a photo." },
      { heading: "How refunds work", body: "After we review the problem we may offer a refund, a replacement or store credit. Refunds go back through the way you paid, and we will tell you how long it will take." },
      { heading: "What is not covered", body: "We cannot refund for wrong addresses, unanswered phone calls at delivery, or a change of mind after the food is prepared." },
      { heading: "Contact", body: "Use the Help Center and Complaints page, or email admin@thespfood.pk." },
    ],
  },
  about: {
    title: "About The SP Food",
    intro: "Signature Plates, delivered to your door in Faisalabad.",
    sections: [
      { heading: "Who we are", body: "The SP Food is a Faisalabad food delivery service. We focus on a few neighbourhoods so we can deliver faster and look after our customers properly." },
      { heading: "Where we deliver", body: "D Ground, Samanabad, Satiana Road, People's Colony No. 1 and 2, Madina Town and nearby areas." },
      { heading: "Work with us", body: "Restaurants can list with us from the Partner page, and riders can apply from the Careers page." },
    ],
  },
  contact: {
    title: "Contact Us",
    intro: "We are happy to help with orders, complaints and partnerships.",
    sections: [
      { heading: "Phone and WhatsApp", body: "+92 332 860 0449" },
      { heading: "Email", body: "admin@thespfood.pk" },
      { heading: "Opening hours", body: "Every day, 12:00 PM to 2:00 AM" },
      { heading: "Address", body: "D Ground and People's Colony No. 1, Faisalabad" },
    ],
  },
};
