export interface JournalArticle {
  slug: string;
  category: string;
  title: string;
  excerpt: string;
  date: string;
  readTime: string;
  image: string;
  imageAlt: string;
  paragraphs: string[];
}

export const journalArticles: JournalArticle[] = [
  {
    slug: 'make-wedding-photos-easier-to-share', category: 'Photographer tips', title: 'A simple plan for sharing wedding photos with every guest',
    excerpt: 'A few small choices before the celebration can make it much easier for guests to find and enjoy the photographs afterwards.',
    date: 'Sample story', readTime: '5 min read', image: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1100&q=85', imageAlt: 'Newlyweds celebrating with family and friends',
    paragraphs: ['A good photo handoff starts before the event. Decide who will share the gallery link, where guests will find it, and whether the collection should be open to anyone with the link or kept private.', 'Keep the instructions short. A printed QR code near the welcome table and a link in the couple’s follow-up message can help guests find the same gallery without searching through several chats.', 'Think about the guest experience on a phone. Make sure the gallery is easy to open, photos are grouped clearly, and download permissions are explained before guests need them.', 'MomentBee is being built around this kind of simple handoff. The details in this sample story describe general planning ideas, not a live product feature guarantee.'],
  },
  {
    slug: 'prepare-your-photo-gallery-before-the-event', category: 'Photographer tips', title: 'What to prepare before you create an event gallery',
    excerpt: 'Use this practical checklist to get event details, access choices and guest instructions ready before the first photos arrive.',
    date: 'Sample story', readTime: '4 min read', image: 'https://images.unsplash.com/photo-1542038784456-1ea8e935640e?auto=format&fit=crop&w=1100&q=85', imageAlt: 'Photographer preparing camera equipment for an event',
    paragraphs: ['Start with the basics: the event name, date, venue or city, and a cover image that helps the couple recognize their gallery.', 'Agree on access with your client. A public link is convenient to share, while a private gallery may be a better fit when the client wants tighter control. Explain that anyone with a link may be able to pass it along unless additional access checks are in place.', 'Prepare a simple message for guests that says where the gallery link will be shared and when to check back for more photos.', 'This is a sample MomentBee Journal article. Gallery setup features are still under development.'],
  },
  {
    slug: 'help-guests-find-their-event-photos', category: 'Guest experience', title: 'Help guests find the moments they want to keep',
    excerpt: 'Clear gallery instructions and a little thoughtful organization can make photo sharing feel effortless for everyone.',
    date: 'Sample story', readTime: '3 min read', image: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1100&q=85', imageAlt: 'Guests enjoying a wedding celebration',
    paragraphs: ['Guests often look for photos on a small screen, between conversations or while travelling home. A direct link and a clear event title help them get to the right place quickly.', 'If you share a QR code at the venue, place it where guests can pause and scan it. Include a short note explaining who can see the gallery and whether downloads are available.', 'For large collections, filters or a useful event timeline can make browsing easier. Always check that important controls work well with touch and keyboard input.', 'This sample article describes general recommendations. MomentBee guest gallery features are still in prototype.'],
  },
];

