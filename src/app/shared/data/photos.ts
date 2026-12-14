import { Photo } from '../models/photo';

const image = (id: string, width = 1200) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;

export const SAMPLE_PHOTOS: Photo[] = [
  {
    id: 'golden-hour-vows',
    title: 'Golden hour vows',
    category: 'Weddings',
    imageUrl: image('photo-1519741497674-611481863552'),
    alt: 'Newlyweds sharing a quiet moment outdoors after their ceremony',
    featured: true,
  },
  {
    id: 'the-first-dance',
    title: 'The first dance',
    category: 'Celebrations',
    imageUrl: image('photo-1511285560929-80b456fea0bc'),
    alt: 'A couple celebrating together on their wedding day',
    featured: true,
  },
  {
    id: 'all-the-little-moments',
    title: 'All the little moments',
    category: 'Weddings',
    imageUrl: image('photo-1537633552985-df8429e8048b'),
    alt: 'Wedding guests gathered together during a joyful celebration',
    featured: true,
  },
  {
    id: 'an-evening-to-remember',
    title: 'An evening to remember',
    category: 'Events',
    imageUrl: image('photo-1507504031003-b417219a0fde'),
    alt: 'A warmly lit event space ready for an evening celebration',
    featured: true,
  },
  {
    id: 'the-quiet-promise',
    title: 'The quiet promise',
    category: 'Portraits',
    imageUrl: image('photo-1523438885200-e635ba2c371e'),
    alt: 'An intimate wedding portrait in soft natural light',
  },
  {
    id: 'surrounded-by-love',
    title: 'Surrounded by love',
    category: 'Celebrations',
    imageUrl: image('photo-1464366400600-7168b8af9bc3'),
    alt: 'Friends celebrating together at a wedding reception',
  },
];
