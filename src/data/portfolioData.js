/**
 * PUSAT DATA PORTOFOLIO FARHAAANHILMY PHOTOGRAPHY
 *
 * Cara mengganti foto placeholder dengan foto asli:
 * 1. Taruh file foto (disarankan JPG/WebP ukuran ringan 150-350 KB) ke folder: public/portfolio/
 * 2. Isi properti `src` di bawah sesuai nama filenya, contoh: src: '/portfolio/hero-portrait.jpg'
 *    Selama `src` masih kosong (''), halaman akan menampilkan bingkai placeholder penanda slot.
 */

export const STUDIO_PROFILE = {
  brand: 'FARHAAANHILMY',
  subtitle: 'PHOTOGRAPHY',
  tagline: 'Honest Frames, Quietly Crafted.',
  description:
    'Wedding, prewedding, graduation, and studio photography with natural color and calm, unhurried direction.',
  location: 'Yogyakarta, Indonesia',
  whatsappNumber: '6281327319118',
  whatsappDisplay: '+62 813-2731-9118',
  whatsappGreeting:
    'Hi Farhan, I saw the FARHAAANHILMY Photography portfolio on your website and would like to inquire about booking a session.',
  instagramHandle: '@farhaaanhilmy',
  instagramUrl: 'https://instagram.com/farhaaanhilmy',
  heroPortrait: {
    src: '/portfolio/hero-portrait.webp',
    placeholderPath: 'public/portfolio/hero-portrait.webp',
    label: 'SLOT FOTO UTAMA HERO',
    hint: 'Potret cutout 2/3 badan (transparan)',
    alt: 'Potret utama Farhaaanhilmy Photography',
  },
  heroReveal: {
    src: '',
    placeholderPath: 'public/portfolio/hero-featured.jpg',
    label: 'SLOT FOTO SLIDE PEMBUKA (FEATURED)',
    hint: 'Rasio 16:9 Landscape',
    caption: 'Featured Session · Yogyakarta',
    time: '06.15',
    alt: 'Karya unggulan pembuka Farhaaanhilmy Photography',
  },
};

export const PORTFOLIO_CATEGORIES = ['All', 'Wedding', 'Prewedding', 'Graduation', 'Studio'];

export const PORTFOLIO_WORKS = [
  {
    id: 'work-01',
    title: 'Morning Vows at Kaliurang',
    category: 'Wedding',
    location: 'Kaliurang, Yogyakarta',
    time: '06.30',
    layout: 'wide', // 'wide' (16:10), 'tall' (4:5), 'standard' (4:3)
    src: '',
    placeholderPath: 'public/portfolio/work-01.jpg',
  },
  {
    id: 'work-02',
    title: 'Golden Hour Prewedding',
    category: 'Prewedding',
    location: 'Gumuk Pasir, Bantul',
    time: '16.45',
    layout: 'tall',
    src: '',
    placeholderPath: 'public/portfolio/work-02.jpg',
  },
  {
    id: 'work-03',
    title: 'Campus Courtyard Graduation',
    category: 'Graduation',
    location: 'Bulaksumur, Sleman',
    time: '08.15',
    layout: 'tall',
    src: '',
    placeholderPath: 'public/portfolio/work-03.jpg',
  },
  {
    id: 'work-04',
    title: 'Editorial Couple Session',
    category: 'Prewedding',
    location: 'Kotagede, Yogyakarta',
    time: '15.20',
    layout: 'wide',
    src: '',
    placeholderPath: 'public/portfolio/work-04.jpg',
  },
  {
    id: 'work-05',
    title: 'Clean Light Portrait',
    category: 'Studio',
    location: 'Maguwoharjo Studio',
    time: '13.00',
    layout: 'standard',
    src: '',
    placeholderPath: 'public/portfolio/work-05.jpg',
  },
  {
    id: 'work-06',
    title: 'Intimate Reception',
    category: 'Wedding',
    location: 'Sleman, Yogyakarta',
    time: '19.10',
    layout: 'standard',
    src: '',
    placeholderPath: 'public/portfolio/work-06.jpg',
  },
  {
    id: 'work-07',
    title: 'Afternoon Graduation Portrait',
    category: 'Graduation',
    location: 'Yogyakarta',
    time: '16.00',
    layout: 'tall',
    src: '',
    placeholderPath: 'public/portfolio/work-07.jpg',
  },
  {
    id: 'work-08',
    title: 'Product & Craft Session',
    category: 'Studio',
    location: 'Maguwoharjo Studio',
    time: '11.00',
    layout: 'wide',
    src: '',
    placeholderPath: 'public/portfolio/work-08.jpg',
  },
];

export const STORY_DATA = {
  eyebrow: 'THE STORY · BEHIND THE LENS',
  heading: 'Working calmly on location to keep every moment honest.',
  paragraphs: [
    'Every session has its own pace. My focus is keeping you comfortable in front of the lens without stiff posing, so genuine expressions and interactions come through naturally.',
    'Based in Yogyakarta, FARHAAANHILMY Photography covers weddings, preweddings, graduations, and studio sessions with natural color and a private online gallery for smooth photo curation.',
  ],
  details: [
    { label: 'BASE', value: 'Sleman, Yogyakarta' },
    { label: 'APPROACH', value: 'Natural & Editorial Direction' },
    { label: 'DELIVERY', value: 'Private Client Selection Portal' },
  ],
  canisterCode: 'FH · 400',
  canisterSub: '35MM ROLL · 5 FRAMES',
  filmFrames: [
    {
      id: 'film-01',
      code: '01A',
      caption: 'On Location · Yogyakarta',
      src: '',
      placeholderPath: 'public/portfolio/film-01.jpg',
    },
    {
      id: 'film-02',
      code: '02A',
      caption: 'Camera Setup & Light Check',
      src: '',
      placeholderPath: 'public/portfolio/film-02.jpg',
    },
    {
      id: 'film-03',
      code: '03A',
      caption: 'Outdoor Prewedding Session',
      src: '',
      placeholderPath: 'public/portfolio/film-03.jpg',
    },
    {
      id: 'film-04',
      code: '04A',
      caption: 'Studio Direction',
      src: '',
      placeholderPath: 'public/portfolio/film-04.jpg',
    },
    {
      id: 'film-05',
      code: '05A',
      caption: 'Portrait of Farhan Hilmy',
      src: '',
      placeholderPath: 'public/portfolio/film-05.jpg',
    },
  ],
};
