import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  Check,
  ChevronDown,
  Clock,
  Compass,
  Copy,
  Hand,
  HeartHandshake,
  Layers,
  Leaf,
  LogIn,
  LogOut,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';

/* ============================================================================
   1. KONFIGURASI UTAMA (Gampang diedit di sini)
   ============================================================================ */

const BUSINESS_INFO = {
  brand: 'Terapi Bang Dhona',
  tagline: 'Pijat & Hipnoterapi',
  whatsappNumber: '6287786276777',
  whatsappDisplay: '0877-8627-6777',
  tiktokHandle: '@terapi_bangdhona',
  tiktokUrl: 'https://www.tiktok.com/@terapi_bangdhona?_r=1&_t=ZS-9CIcY0Vz0tw',
  googleRating: '5,0',
  googleReviewCount: 11,
  openHours: 'Tutup pukul 22.00',
  address:
    'Jl. Lenteng Agung Tim. Blok Realita No.2, RT.4/RW.1, Srengseng Sawah, Kec. Jagakarsa, Kota Jakarta Selatan, DKI Jakarta 12640 (belakang Halte/JPO Universitas Indonesia)',
  shortLocation: 'Jagakarsa, Jakarta Selatan',
  mapsUrl: 'https://maps.app.goo.gl/qh9XhvRrHNjDphT3A',
  prinsip: 'Fleksibel sesuai kemampuan, saling menghargai dalam pelayanan.',
  prinsipNote: 'Nominal yang tertera adalah panduan, bukan tarif mutlak.',
  catatanLayanan:
    'Layanan terapi merupakan pendamping untuk membantu mengelola keluhan dan meningkatkan kenyamanan, bukan pengganti pemeriksaan maupun pengobatan medis. Setiap tindakan disesuaikan dengan kondisi dan keamanan klien.',
  catatanMinyak:
    'Hanya untuk pemakaian luar. Hindari area mata dan luka terbuka. Hentikan pemakaian jika terjadi iritasi. Ini minyak pijat, bukan obat.',
};

/* Semua URL gambar asli di satu objek — tanpa gambar AI */
const IMAGES = {
  heroProfil: '/assets/aistudio/c394b6f3-d56c-4638-9a53-831e67e246ef_bade64eb.jpeg',
  minyakRelaksasi: '/assets/aistudio/b958c8dd-61b6-4192-b135-5cfb37e9ea05_1265473a.jpeg',
  minyakSuperHangat: '/assets/aistudio/291ae38c-e8dc-4d77-b9d3-209fde720d7c_5e3f3ac4.jpeg',
  minyakDuet: '/assets/aistudio/1457211a-1b9a-4aa5-a72a-92592b646f94_b0bca753.jpeg',
  sertifikat: '/assets/sertifikat_bang_dhona.jpg',
  pijatTerapi: '/assets/aistudio/994eefea-cbdd-4e4c-a6a4-e32827633d1c_a023b348.jpeg',
  pijatTradisional: '/assets/aistudio/f9590097-0d63-472e-b52a-8c1e9027df99_4a1458a7.jpeg',
  pijatKombinasi: '/assets/aistudio/IMG_0955_1ef95078.jpeg',
  hipnoterapi: '/assets/aistudio/2f2c13b2-1a53-4585-b5a8-5618acd8a600_bf75cb25.jpeg',
};

/* Helper membuat link chat WhatsApp otomatis */
function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${BUSINESS_INFO.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

const QUICK_WA_TOPICS = [
  {
    label: 'Tanya Jadwal',
    message: 'Halo Bang Dhona, mau tanya jadwal kosong hari ini atau besok.',
  },
  {
    label: 'Konsultasi Keluhan',
    message: 'Halo Bang Dhona, saya mau konsultasi dulu soal keluhan saya.',
  },
  {
    label: 'Pesan Homecare',
    message: 'Halo Bang Dhona, saya mau booking layanan homecare ke alamat saya.',
  },
  {
    label: 'Pesan Minyak',
    message: 'Halo Bang Dhona, saya mau pesan Minyak Terapi Bang Dhona (100 ml).',
  },
];

/* ============================================================================
   2. DATA LAYANAN & PRODUK (Satu array, gampang diubah)
   ============================================================================ */

type CategoryKey = 'semua' | 'pijat' | 'hipnoterapi' | 'minyak';
type ServiceLocation = 'Di tempat' | 'Homecare';
type ServiceVisualKey = 'terapi' | 'tradisional' | 'kombinasi' | 'hipnoterapi';

interface PackageOption {
  label: ServiceLocation;
  priceText: string;
}

interface TechniqueDetail {
  name: string;
  desc: string;
}

interface ApproachOption {
  value: string;
  label: string;
  summary: string;
  description: string;
  points?: string[];
  extra?: string;
}

interface CatalogItem {
  id: string;
  category: Exclude<CategoryKey, 'semua'>;
  categoryLabel: string;
  name: string;
  description: string;
  fullIntro?: string;
  techniques?: TechniqueDetail[];
  complaints?: string;
  suitableFor?: string[];
  image?: string;
  imageFit?: 'light-contain' | 'dark-contain' | 'cover';
  imagePosition?: string;
  visualKey?: ServiceVisualKey;
  visualLabel?: string;
  isOil: boolean;
  volume?: string;
  fixedPrice?: number;
  packages?: PackageOption[];
  approaches?: ApproachOption[];
  note?: string;
}

const CATALOG_ITEMS: CatalogItem[] = [
  {
    id: 'pijat-terapi',
    category: 'pijat',
    categoryLabel: 'Pijat',
    name: 'Pijat Terapi',
    description:
      'Perpaduan Akupresur, Refleksi, Stretching & Kretek untuk membantu mengurangi ketegangan otot, nyeri, dan keluhan utama tubuh.',
    fullIntro:
      'Perpaduan empat teknik untuk membantu mengurangi ketegangan otot, rasa nyeri pada otot, dan keluhan sakit pada tubuh. Terapi difokuskan pada keluhan utama.',
    techniques: [
      {
        name: 'Akupresur',
        desc: 'Tekanan pada titik-titik meridian pada tubuh.',
      },
      {
        name: 'Refleksi',
        desc: 'Tekanan pada titik-titik tertentu di sekitar kaki dan tangan.',
      },
      {
        name: 'Stretching',
        desc: 'Peregangan otot dan anggota tubuh secara terkontrol.',
      },
      {
        name: 'Kretek',
        desc: 'Manipulasi sendi tertentu secara selektif sesuai kondisi dan indikasi.',
      },
    ],
    complaints:
      'Sakit Pinggang, Sakit Lutut, Saraf Kejepit, Nyeri dari Pinggang sampai kaki, Kaki Kesemutan, Kaki Terkilir, Sakit Punggung dan Belikat, Sakit Pundak, Frozen Shoulder, Tangan Kesemutan, Tangan Terkilir, Asam Lambung, Sakit Perut, Migren, Vertigo, Insomnia, Keluhan Mata, Sinusitis, Telinga Berdengung, Dada Sesak, Vitalitas Pria dan Wanita, Nyeri Haid, Menstruasi Tidak Lancar, Kesuburan Wanita, Ejakulasi Dini, Darah Tinggi, Darah Rendah, Asam Urat, Kolesterol, Diabetes, Jantung, Turun Bero, Pasca Stroke, dll.',
    image: IMAGES.pijatTerapi,
    imageFit: 'cover',
    imagePosition: 'object-[center_48%]',
    visualKey: 'terapi',
    visualLabel: 'Akupresur · Refleksi · Stretching · Kretek',
    isOil: false,
    packages: [
      { label: 'Di tempat', priceText: 'Rp50.000–150.000' },
      { label: 'Homecare', priceText: 'Rp100.000–200.000' },
    ],
  },
  {
    id: 'pijat-tradisional',
    category: 'pijat',
    categoryLabel: 'Pijat',
    name: 'Pijat Tradisional',
    description:
      'Pijatan dan urutan menyeluruh seluruh tubuh untuk membantu badan lebih rileks, mengurangi pegal, otot kaku, dan lelah.',
    fullIntro:
      'Pijatan dan urutan menyeluruh ke seluruh tubuh untuk membantu tubuh lebih rileks, mengurangi ketegangan, dan memberikan kenyamanan setelah beraktivitas.',
    suitableFor: [
      'Badan capek dan pegal-pegal.',
      'Tubuh lelah setelah bekerja.',
      'Otot terasa tegang dan kaku.',
      'Kelelahan setelah perjalanan jauh.',
      'Membutuhkan relaksasi dan istirahat tubuh.',
    ],
    image: IMAGES.pijatTradisional,
    imageFit: 'cover',
    imagePosition: 'object-[center_40%]',
    visualKey: 'tradisional',
    visualLabel: 'Full Body Relaksasi',
    isOil: false,
    packages: [
      { label: 'Di tempat', priceText: 'Rp100.000–200.000' },
      { label: 'Homecare', priceText: 'Rp150.000–250.000' },
    ],
  },
  {
    id: 'pijat-kombinasi',
    category: 'pijat',
    categoryLabel: 'Pijat',
    name: 'Pijat Terapi + Tradisional',
    description:
      'Gabungan pijat tradisional full body ditambah 4 teknik pijat terapi yang difokuskan pada titik keluhan utama.',
    fullIntro:
      'Paket lengkap yang memadukan pijatan dan urutan menyeluruh seluruh tubuh (Pijat Tradisional) dengan fokus penanganan keluhan utama menggunakan 4 teknik Pijat Terapi (Akupresur, Refleksi, Stretching & Kretek).',
    techniques: [
      {
        name: 'Urutan Tradisional Full Body',
        desc: 'Membantu badan lebih rileks, mengurangi pegal dan otot kaku menyeluruh.',
      },
      {
        name: 'Akupresur & Refleksi',
        desc: 'Tekanan titik meridian tubuh serta titik refleksi kaki dan tangan.',
      },
      {
        name: 'Stretching & Kretek',
        desc: 'Peregangan terkontrol dan manipulasi sendi selektif sesuai kondisi dan indikasi.',
      },
    ],
    suitableFor: [
      'Badan capek sekaligus ada keluhan nyeri tertentu (pinggang, bahu, lutut, dll.).',
      'Ingin relaksasi menyeluruh tanpa mengabaikan titik keluhan utama.',
    ],
    image: IMAGES.pijatKombinasi,
    imageFit: 'cover',
    imagePosition: 'object-[center_36%]',
    visualKey: 'kombinasi',
    visualLabel: 'Full Body + Fokus Keluhan',
    isOil: false,
    packages: [
      { label: 'Di tempat', priceText: 'Rp150.000–300.000' },
      { label: 'Homecare', priceText: 'Rp200.000–350.000' },
    ],
  },
  {
    id: 'hipnoterapi-personal',
    category: 'hipnoterapi',
    categoryLabel: 'Hipnoterapi',
    name: 'Hipnoterapi Personal',
    description:
      'Pendekatan Konvensional (stres, cemas, overthinking) atau Spiritual Munajat Batin (muhasabah, doa batin, opsional ruqyah).',
    fullIntro:
      'Sesi pendampingan psikis dan spiritual yang dilakukan dengan tenang, sesuai kebutuhan klien untuk membantu menata pikiran, emosi, serta ketenangan batin.',
    image: IMAGES.hipnoterapi,
    imageFit: 'cover',
    imagePosition: 'object-[center_36%]',
    visualKey: 'hipnoterapi',
    visualLabel: 'Konvensional · Munajat Batin',
    isOil: false,
    approaches: [
      {
        value: 'Hipnosis Konvensional',
        label: 'Hipnosis Konvensional',
        summary: 'Untuk stres, cemas, overthinking, dan pola kebiasaan.',
        description:
          'Pendekatan untuk membantu mengenali, memahami, dan mengelola pikiran, emosi, serta kebiasaan.',
        points: [
          'Stres dan tekanan pikiran.',
          'Kecemasan dan kekhawatiran berlebihan.',
          'Overthinking atau terlalu banyak berpikir.',
          'Ketakutan berlebihan.',
          'Pengalaman masa lalu yang masih membebani.',
          'Masalah motivasi dan kebiasaan tertentu.',
          'Dll.',
        ],
      },
      {
        value: 'Hipnosis Spiritual',
        label: 'Hipnosis Spiritual (Terapi Munajat Batin)',
        summary:
          'Relaksasi, muhasabah, doa batin, sugesti positif. Opsional ruqyah.',
        description:
          'Pendekatan khas Terapi Munajat Batin yang memadukan hipnoterapi, relaksasi, muhasabah, berdoa secara batin, sugesti positif, dan penyerahan diri kepada Allah SWT.',
        extra:
          'Mengajak seseorang untuk mengenali diri, memahami perasaan, menerima perjalanan hidup, berdamai dengan masa lalu, menumbuhkan rasa syukur, serta membangun ketenangan batin. Adakalanya jika memang dibutuhkan dilakukan Terapi Ruqyah.',
      },
    ],
    packages: [
      { label: 'Di tempat', priceText: 'Rp50.000–150.000' },
      { label: 'Homecare', priceText: 'Rp150.000–300.000' },
    ],
  },
  {
    id: 'minyak-relaksasi',
    category: 'minyak',
    categoryLabel: 'Minyak Racikan',
    name: 'Minyak Terapi Relaksasi',
    description: 'Hangat, nyaman, dan lembut untuk pijat harian.',
    image: IMAGES.minyakRelaksasi,
    isOil: true,
    volume: '100 ml',
    fixedPrice: 35000,
    note: 'Belum termasuk ongkir',
  },
  {
    id: 'minyak-super-hangat',
    category: 'minyak',
    categoryLabel: 'Minyak Racikan',
    name: 'Minyak Terapi Super Hangat',
    description: 'Hangat lebih kuat dan tahan lama untuk keluhan otot & sendi.',
    image: IMAGES.minyakSuperHangat,
    isOil: true,
    volume: '100 ml',
    fixedPrice: 40000,
    note: 'Belum termasuk ongkir',
  },
  {
    id: 'minyak-duet',
    category: 'minyak',
    categoryLabel: 'Minyak Racikan',
    name: 'Paket 2 Botol (Relaksasi + Super Hangat)',
    description: 'Satu botol hangat lembut dan satu botol super hangat.',
    image: IMAGES.minyakDuet,
    isOil: true,
    volume: '2 × 100 ml',
    fixedPrice: 75000,
    note: 'Belum termasuk ongkir',
  },
];

const CATEGORY_TABS: { key: CategoryKey; label: string }[] = [
  { key: 'semua', label: 'Semua' },
  { key: 'pijat', label: 'Pijat' },
  { key: 'hipnoterapi', label: 'Hipnoterapi' },
  { key: 'minyak', label: 'Minyak' },
];

const MARQUEE_WORDS = [
  'Pijat Terapi',
  'Pijat Tradisional',
  'Hipnoterapi',
  'Minyak Racikan Asli',
];

/* ============================================================================
   3. TIPE KERANJANG & UTILITAS
   ============================================================================ */

interface CartItem {
  cartKey: string;
  itemId: string;
  name: string;
  category: Exclude<CategoryKey, 'semua'>;
  variantLabel: string;
  isOil: boolean;
  unitPrice?: number;
  priceRangeText?: string;
  isHomecare?: boolean;
  qty: number;
}

interface ReviewItem {
  id: string;
  name: string;
  service: string;
  rating: number;
  comment: string;
  authorId: string;
  createdAt: string;
}

const STORAGE_KEY = 'terapi-bang-dhona-cart-v1';
const VISITED_STORAGE_KEY = 'terapi-bang-dhona-visited-v1';

const RATING_LABELS: Record<number, string> = {
  1: 'Sangat kurang',
  2: 'Kurang',
  3: 'Cukup',
  4: 'Puas',
  5: 'Sangat puas',
};

const REVIEW_SERVICE_OPTIONS = [
  'Pijat Terapi',
  'Pijat Tradisional',
  'Pijat Terapi + Tradisional',
  'Hipnoterapi Personal',
  'Minyak Racikan',
];

function formatRupiah(amount: number): string {
  return 'Rp' + amount.toLocaleString('id-ID');
}

function formatReviewDate(iso: string): string {
  if (!iso) return 'Baru saja';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Baru saja';
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'Baru saja';
  }
}

function loadInitialCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/* ============================================================================
   4. VISUAL KARTU (Foto asli produk & panel tipografis non-AI untuk layanan)
   ============================================================================ */

function ServiceCoverPanel({
  visualKey,
  label,
  title,
}: {
  visualKey: ServiceVisualKey;
  label?: string;
  title: string;
}) {
  const Icon =
    visualKey === 'terapi'
      ? Hand
      : visualKey === 'tradisional'
      ? Leaf
      : visualKey === 'kombinasi'
      ? Layers
      : Compass;

  const indexCode =
    visualKey === 'terapi'
      ? '01'
      : visualKey === 'tradisional'
      ? '02'
      : visualKey === 'kombinasi'
      ? '03'
      : '04';

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-lg border border-[#3a8d63]/28 bg-gradient-to-br from-[#12452f] via-[#0c2f20] to-[#061810] p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#6ec495]/30 bg-[#06170f]/60 text-[#6ec495] sm:h-9 sm:w-9">
          <Icon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" aria-hidden="true" />
        </span>
        <span className="tabular-nums text-[11px] font-medium tracking-wider text-[#d2b470]">
          {indexCode}
        </span>
      </div>

      <div className="mt-2">
        <p className="font-display line-clamp-1 text-sm font-medium text-[#f3f5ef] sm:text-base">
          {title}
        </p>
        {label && (
          <p className="mt-0.5 line-clamp-1 text-[11px] text-[#b8cabe] sm:text-xs">
            {label}
          </p>
        )}
      </div>
    </div>
  );
}

function CardMedia({ item }: { item: CatalogItem }) {
  const [failed, setFailed] = useState(false);

  // Foto asli produk/minyak di atas alas putih bersih agar menyatu rapi
  if (item.image && !failed && (item.isOil || item.imageFit === 'light-contain')) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-lg bg-[#fafaf7] p-2 sm:p-3">
        <img
          src={item.image}
          alt={item.name}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain transition-transform duration-300 ease-out group-hover:scale-[1.04]"
        />
      </div>
    );
  }

  // Foto asli profil / sertifikat di atas alas gelap agar tidak terpotong
  if (item.image && !failed) {
    const isDarkContain = item.imageFit === 'dark-contain';
    return (
      <div
        className={`flex h-full w-full items-center justify-center overflow-hidden rounded-lg ${
          isDarkContain ? 'bg-[#030806] p-1.5' : 'bg-[#07160d]'
        }`}
      >
        <img
          src={item.image}
          alt={item.name}
          loading="lazy"
          onError={() => setFailed(true)}
          className={`h-full w-full ${
            isDarkContain ? 'object-contain' : `object-cover ${item.imagePosition ?? 'object-center'}`
          } transition-transform duration-300 ease-out group-hover:scale-[1.03]`}
        />
      </div>
    );
  }

  // Panel tipografis hijau-hitam bersih (tanpa gambar AI)
  return (
    <ServiceCoverPanel
      visualKey={item.visualKey ?? 'terapi'}
      label={item.visualLabel}
      title={item.name}
    />
  );
}

/* ============================================================================
   5. APLIKASI UTAMA
   ============================================================================ */

export default function App() {
  const [activeCategory, setActiveCategory] = useState<CategoryKey>('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<CatalogItem | null>(null);
  const [openGuideId, setOpenGuideId] = useState<string>('pijat-terapi');
  const [addedFeedback, setAddedFeedback] = useState<Record<string, boolean>>({});
  const [copiedMessage, setCopiedMessage] = useState(false);

  // Pilihan dropdown tiap kartu layanan
  const [selectedPackages, setSelectedPackages] = useState<Record<string, ServiceLocation>>({
    'pijat-terapi': 'Di tempat',
    'pijat-tradisional': 'Di tempat',
    'pijat-kombinasi': 'Di tempat',
    'hipnoterapi-personal': 'Di tempat',
  });
  const [selectedApproach, setSelectedApproach] = useState<string>('Hipnosis Konvensional');

  // Form singkat sebelum kirim WhatsApp
  const [customerName, setCustomerName] = useState('');
  const [bookingDateTime, setBookingDateTime] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [formError, setFormError] = useState('');

  // State autentikasi & ulasan online (Firebase Firestore)
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthBusy, setIsAuthBusy] = useState(false);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsLoadError, setReviewsLoadError] = useState('');
  const [reviewName, setReviewName] = useState('');
  const [reviewService, setReviewService] = useState(REVIEW_SERVICE_OPTIONS[0]);
  const [reviewRating, setReviewRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewSavedNotice, setReviewSavedNotice] = useState(false);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);

  // Statistik pengunjung & klik WhatsApp (Firebase Firestore /stats/site)
  const [siteStats, setSiteStats] = useState<{ visits: number; waClicks: number } | null>(
    null
  );
  const statsTrackedRef = useRef(false);

  // Simpan keranjang ke localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Abaikan jika storage penuh atau diblokir browser
    }
  }, [cart]);

  // Pantau status login Google
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthReady(true);
      if (user?.displayName) {
        setReviewName((prev) => (prev.trim() ? prev : user.displayName!.slice(0, 60)));
      }
    });
    return unsubscribe;
  }, []);

  // Muat ulasan terbaru secara real-time dari Firestore (dibatasi 50 data)
  useEffect(() => {
    const path = 'reviews';
    const reviewsQuery = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsubscribe = onSnapshot(
      reviewsQuery,
      (snapshot) => {
        const items: ReviewItem[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          const ts = data.createdAt as Timestamp | null | undefined;
          return {
            id: docSnap.id,
            name: typeof data.name === 'string' ? data.name : '',
            service:
              typeof data.service === 'string' ? data.service : REVIEW_SERVICE_OPTIONS[0],
            rating: typeof data.rating === 'number' ? data.rating : 5,
            comment: typeof data.comment === 'string' ? data.comment : '',
            authorId: typeof data.authorId === 'string' ? data.authorId : '',
            createdAt:
              ts && typeof ts.toDate === 'function' ? ts.toDate().toISOString() : '',
          };
        });
        setReviews(items);
        setReviewsLoading(false);
        setReviewsLoadError('');
      },
      (error) => {
        setReviewsLoading(false);
        setReviewsLoadError('Ulasan belum dapat dimuat saat ini. Coba muat ulang halaman.');
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, []);

  // Hitung pengunjung unik (sekali per browser) dan tampilkan statistik dari Firestore
  useEffect(() => {
    if (statsTrackedRef.current) return;
    statsTrackedRef.current = true;

    const statsRef = doc(db, 'stats', 'site');
    const loadAndTrackVisit = async () => {
      try {
        const snap = await getDoc(statsRef);
        const currentVisits =
          snap.exists() && typeof snap.data().visits === 'number'
            ? snap.data().visits
            : 0;
        const currentWaClicks =
          snap.exists() && typeof snap.data().waClicks === 'number'
            ? snap.data().waClicks
            : 0;

        let alreadyVisited = false;
        try {
          alreadyVisited = window.localStorage.getItem(VISITED_STORAGE_KEY) === '1';
        } catch {
          alreadyVisited = true;
        }

        const markVisited = () => {
          try {
            window.localStorage.setItem(VISITED_STORAGE_KEY, '1');
          } catch {
            // Abaikan jika localStorage diblokir
          }
        };

        if (!alreadyVisited) {
          if (!snap.exists()) {
            try {
              await setDoc(statsRef, {
                visits: 1,
                waClicks: 0,
                updatedAt: serverTimestamp(),
              });
              markVisited();
              setSiteStats({ visits: 1, waClicks: 0 });
            } catch {
              await updateDoc(statsRef, {
                visits: increment(1),
                updatedAt: serverTimestamp(),
              });
              markVisited();
              const updated = await getDoc(statsRef);
              if (updated.exists()) {
                setSiteStats({
                  visits:
                    typeof updated.data().visits === 'number'
                      ? updated.data().visits
                      : 1,
                  waClicks:
                    typeof updated.data().waClicks === 'number'
                      ? updated.data().waClicks
                      : 0,
                });
              }
            }
          } else {
            await updateDoc(statsRef, {
              visits: increment(1),
              updatedAt: serverTimestamp(),
            });
            markVisited();
            setSiteStats({ visits: currentVisits + 1, waClicks: currentWaClicks });
          }
        } else if (snap.exists()) {
          setSiteStats({ visits: currentVisits, waClicks: currentWaClicks });
        }
      } catch {
        // Jangan ganggu tampilan halaman jika statistik gagal dimuat/disimpan
      }
    };

    void loadAndTrackVisit();
  }, []);

  // Lacak klik pada semua tautan WhatsApp (wa.me/)
  useEffect(() => {
    const onDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href*="wa.me/"]');
      if (!anchor) return;

      setSiteStats((prev) =>
        prev ? { visits: prev.visits, waClicks: prev.waClicks + 1 } : prev
      );

      const statsRef = doc(db, 'stats', 'site');
      void (async () => {
        try {
          await updateDoc(statsRef, {
            waClicks: increment(1),
            updatedAt: serverTimestamp(),
          });
        } catch {
          try {
            await setDoc(statsRef, {
              visits: 0,
              waClicks: 1,
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Abaikan error statistik agar navigasi ke WhatsApp tetap lancar
          }
        }
      })();
    };

    document.addEventListener('click', onDocumentClick);
    return () => document.removeEventListener('click', onDocumentClick);
  }, []);

  // Tutup drawer / modal detail dengan Escape + kunci scroll body saat terbuka
  useEffect(() => {
    const anyModalOpen = isCartOpen || Boolean(detailItem);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsCartOpen(false);
        setDetailItem(null);
      }
    };
    if (anyModalOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', onKeyDown);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isCartOpen, detailItem]);

  // Scroll fade-up animation
  const pageRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;
    const els = root.querySelectorAll<HTMLElement>('.reveal-section');
    if (typeof IntersectionObserver === 'undefined') {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Filter item katalog
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CATALOG_ITEMS.filter((item) => {
      const matchCategory = activeCategory === 'semua' || item.category === activeCategory;
      if (!matchCategory) return false;
      if (!q) return true;
      const haystack = `${item.name} ${item.categoryLabel} ${item.description} ${
        item.approaches?.map((a) => `${a.label} ${a.summary}`).join(' ') ?? ''
      }`.toLowerCase();
      return haystack.includes(q);
    });
  }, [activeCategory, searchQuery]);

  // Ringkasan keranjang
  const cartSummary = useMemo(() => {
    const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
    const oilTotal = cart.reduce(
      (sum, item) => sum + (item.isOil && item.unitPrice ? item.unitPrice * item.qty : 0),
      0
    );
    const hasService = cart.some((item) => !item.isOil);
    const hasOil = cart.some((item) => item.isOil);
    const hasHomecare = cart.some((item) => item.isHomecare);

    let barTotalText = 'Rp0';
    if (hasOil && hasService) {
      barTotalText = `${formatRupiah(oilTotal)} + layanan`;
    } else if (hasOil) {
      barTotalText = formatRupiah(oilTotal);
    } else if (hasService) {
      barTotalText = 'Sesuai kesepakatan';
    }

    return { totalQty, oilTotal, hasService, hasOil, hasHomecare, barTotalText };
  }, [cart]);

  // Tambah ke keranjang
  const handleAddToCart = (item: CatalogItem) => {
    let variantLabel = item.volume ?? '100 ml';
    let priceRangeText: string | undefined;
    let isHomecare = false;

    if (!item.isOil && item.packages) {
      const loc = selectedPackages[item.id] ?? 'Di tempat';
      const pkg = item.packages.find((p) => p.label === loc) ?? item.packages[0];
      priceRangeText = pkg.priceText;
      isHomecare = pkg.label === 'Homecare';
      variantLabel = item.approaches ? `${selectedApproach} · ${pkg.label}` : pkg.label;
    }

    const cartKey = `${item.id}__${variantLabel}`;
    setCart((prev) => {
      const existing = prev.find((entry) => entry.cartKey === cartKey);
      if (existing) {
        return prev.map((entry) =>
          entry.cartKey === cartKey ? { ...entry, qty: entry.qty + 1 } : entry
        );
      }
      return [
        ...prev,
        {
          cartKey,
          itemId: item.id,
          name: item.name,
          category: item.category,
          variantLabel,
          isOil: item.isOil,
          unitPrice: item.fixedPrice,
          priceRangeText,
          isHomecare,
          qty: 1,
        },
      ];
    });

    setAddedFeedback((prev) => ({ ...prev, [item.id]: true }));
    window.setTimeout(() => {
      setAddedFeedback((prev) => ({ ...prev, [item.id]: false }));
    }, 1100);
  };

  const updateCartQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((entry) =>
          entry.cartKey === cartKey ? { ...entry, qty: entry.qty + delta } : entry
        )
        .filter((entry) => entry.qty > 0)
    );
  };

  const removeCartItem = (cartKey: string) => {
    setCart((prev) => prev.filter((entry) => entry.cartKey !== cartKey));
  };

  // Teks pesan otomatis WhatsApp
  const whatsappMessageText = useMemo(() => {
    const lines: string[] = ['Halo Bang Dhona, saya mau pesan:'];
    cart.forEach((item, index) => {
      if (item.isOil && item.unitPrice) {
        lines.push(
          `${index + 1}. ${item.name} (${item.variantLabel}) x${item.qty} — ${formatRupiah(
            item.unitPrice * item.qty
          )}`
        );
      } else {
        lines.push(
          `${index + 1}. ${item.name} (${item.variantLabel}) x${item.qty} — kisaran ${item.priceRangeText}`
        );
      }
    });

    if (cartSummary.hasOil && cartSummary.hasService) {
      lines.push(
        `Total minyak: ${formatRupiah(cartSummary.oilTotal)} (belum ongkir) + layanan sesuai kesepakatan`
      );
    } else if (cartSummary.hasOil) {
      lines.push(`Total minyak: ${formatRupiah(cartSummary.oilTotal)} (belum ongkir)`);
    } else if (cartSummary.hasService) {
      lines.push('Nominal layanan disepakati via WhatsApp.');
    }

    lines.push(`Nama: ${customerName.trim() || '-'}`);
    if (cartSummary.hasHomecare || cartSummary.hasOil || customerAddress.trim()) {
      lines.push(`Alamat/lokasi: ${customerAddress.trim() || '-'}`);
    } else {
      lines.push('Lokasi sesi: Di tempat (Jagakarsa)');
    }
    if (cartSummary.hasService || bookingDateTime.trim()) {
      lines.push(`Tanggal & jam: ${bookingDateTime.trim() || '-'}`);
    }
    if (customerNote.trim()) {
      lines.push(`Catatan: ${customerNote.trim()}`);
    }

    return lines.join('\n');
  }, [cart, cartSummary, customerName, customerAddress, bookingDateTime, customerNote]);

  const whatsappOrderUrl = useMemo(
    () => buildWhatsAppUrl(whatsappMessageText),
    [whatsappMessageText]
  );

  const directChatUrl = useMemo(
    () => buildWhatsAppUrl('Halo Bang Dhona, saya mau tanya jadwal dan booking terapi.'),
    []
  );

  const handleOrderLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (cart.length === 0) {
      e.preventDefault();
      setFormError('Pilih layanan atau minyak dulu sebelum pesan.');
      return;
    }
    if (!customerName.trim()) {
      e.preventDefault();
      setFormError('Isi nama dulu biar Bang Dhona gampang menyapa.');
      return;
    }
    if ((cartSummary.hasHomecare || cartSummary.hasOil) && !customerAddress.trim()) {
      e.preventDefault();
      setFormError('Isi alamat untuk keperluan homecare atau pengiriman minyak.');
      return;
    }
    setFormError('');
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(whatsappMessageText);
      setCopiedMessage(true);
      window.setTimeout(() => setCopiedMessage(false), 1600);
    } catch {
      // Abaikan jika browser menolak akses clipboard
    }
  };

  const activeApproachInfo = CATALOG_ITEMS.find(
    (item) => item.id === 'hipnoterapi-personal'
  )?.approaches?.find((a) => a.value === selectedApproach);

  const averageReviewRating = useMemo(() => {
    if (reviews.length === 0) return null;
    const total = reviews.reduce((sum, item) => sum + item.rating, 0);
    return (total / reviews.length).toFixed(1).replace('.', ',');
  }, [reviews]);

  const isAdminUser = Boolean(
    currentUser?.emailVerified && currentUser?.email === ADMIN_EMAIL
  );

  const handleSignInWithGoogle = async () => {
    if (isAuthBusy) return;
    setIsAuthBusy(true);
    setReviewError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (
        code !== 'auth/popup-closed-by-user' &&
        code !== 'auth/cancelled-popup-request'
      ) {
        setReviewError('Gagal masuk dengan Google. Pastikan pop-up browser diizinkan.');
      }
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch {
      // Abaikan jika gagal keluar
    }
  };

  const handleSubmitReview = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!currentUser) {
      setReviewError('Masuk dengan Google dulu sebelum mengirim ulasan.');
      return;
    }
    if (!currentUser.emailVerified) {
      setReviewError('Akun Google kamu belum terverifikasi untuk mengirim ulasan.');
      return;
    }

    const cleanName = reviewName.trim().slice(0, 60);
    const cleanComment = reviewComment.trim().slice(0, 500);
    const safeRating = Math.round(reviewRating);
    if (!cleanName) {
      setReviewError('Isi nama dulu sebelum mengirim ulasan.');
      return;
    }
    if (!REVIEW_SERVICE_OPTIONS.includes(reviewService)) {
      setReviewError('Pilih layanan atau produk yang valid.');
      return;
    }
    if (safeRating < 1 || safeRating > 5) {
      setReviewError('Pilih jumlah bintang terlebih dahulu.');
      return;
    }
    if (cleanComment.length < 5) {
      setReviewError('Tulis ulasan singkat minimal 5 karakter.');
      return;
    }

    setIsSubmittingReview(true);
    setReviewError('');
    const path = 'reviews';
    try {
      await addDoc(collection(db, path), {
        name: cleanName,
        service: reviewService,
        rating: safeRating,
        comment: cleanComment,
        authorId: currentUser.uid,
        createdAt: serverTimestamp(),
      });
      setReviewComment('');
      setReviewRating(5);
      setHoverRating(0);
      setReviewSavedNotice(true);
      window.setTimeout(() => setReviewSavedNotice(false), 3000);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (msg.toLowerCase().includes('quota')) {
        setReviewError(
          'Kuota penyimpanan harian sedang penuh. Silakan coba lagi besok.'
        );
      } else {
        setReviewError('Ulasan gagal dikirim. Silakan coba beberapa saat lagi.');
      }
      handleFirestoreError(error, OperationType.CREATE, path);
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleDeleteReview = async (id: string) => {
    if (!currentUser || deletingReviewId) return;
    setDeletingReviewId(id);
    const path = `reviews/${id}`;
    try {
      await deleteDoc(doc(db, 'reviews', id));
    } catch (error) {
      setReviewError('Gagal menghapus ulasan.');
      handleFirestoreError(error, OperationType.DELETE, path);
    } finally {
      setDeletingReviewId(null);
    }
  };

  return (
    <div
      ref={pageRef}
      className="min-h-screen bg-gradient-to-b from-[#0e3322] via-[#0b291b] to-[#071b12] text-[#f3f5ef]"
    >
      {/* ====================================================================
          TOP BAR (3 zona bersih, hijau gelap pekat)
          ==================================================================== */}
      <header className="sticky top-0 z-30 border-b border-[#3a8d63]/25 bg-[#06170f]/94 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6 lg:px-8">
          <a
            href="#beranda"
            className="font-display inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap text-base font-medium tracking-tight text-[#f3f5ef] sm:text-lg"
          >
            <img
              src={IMAGES.heroProfil}
              alt=""
              className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-[#d2b470]/60"
            />
            <span>Terapi Bang Dhona</span>
          </a>

          <nav
            aria-label="Navigasi utama"
            className="hidden items-center gap-7 text-sm text-[#b8cabe] md:flex"
          >
            <a
              href="#layanan"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#f3f5ef]"
            >
              Layanan
            </a>
            <a
              href="#minyak"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#f3f5ef]"
            >
              Minyak
            </a>
            <a
              href="#ulasan"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#f3f5ef]"
            >
              Ulasan
            </a>
            <a
              href="#lokasi"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#f3f5ef]"
            >
              Lokasi
            </a>
          </nav>

          <a
            href={directChatUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#1e6f4a] px-3.5 text-xs font-medium text-[#f3f5ef] transition-colors hover:bg-[#248257] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d2b470] sm:px-4 sm:text-sm"
          >
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chat WA</span>
          </a>
        </div>
      </header>

      <main className="pb-28">
        {/* ====================================================================
            1. HERO HEADER (Hijau hutan tua yang tenang & berkelas)
            ==================================================================== */}
        <section
          id="beranda"
          className="relative overflow-hidden border-b border-[#3a8d63]/25 bg-gradient-to-br from-[#12422d] via-[#0d3121] to-[#061810]"
        >
          {/* Ambient drifting deep-forest glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <div className="hero-glow-a absolute -top-24 -left-24 h-[420px] w-[420px] rounded-full bg-[#1a6241]/38 blur-[120px]" />
            <div className="hero-glow-b absolute -right-24 bottom-0 h-[380px] w-[460px] rounded-full bg-[#04110b]/55 blur-[110px]" />
          </div>

          <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-stretch gap-8 px-4 py-10 sm:px-6 sm:py-12 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-14">
            {/* Kolom kiri: teks & CTA langsung ke WhatsApp */}
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="enter-up text-xs font-semibold tracking-[0.14em] text-[#d2b470] uppercase">
                {BUSINESS_INFO.tagline}
              </p>

              <h1
                className="enter-up enter-delay-1 font-display mt-2.5 text-[clamp(2.35rem,4.5vw,3.7rem)] leading-[1.04] font-medium tracking-tight text-[#f3f5ef]"
                style={{ textWrap: 'balance' }}
              >
                TERAPI BANG DHONA
              </h1>

              <p className="enter-up enter-delay-2 mt-4 max-w-md text-[15px] leading-relaxed text-[#dce6de] sm:text-base">
                Badan pegal? Sini dipijat. Pikiran penuh? Yuk dirapikan pelan-pelan.
              </p>

              <div className="enter-up enter-delay-2 mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#c7d7cc] sm:text-sm">
                <span className="inline-flex items-center gap-1 font-medium text-[#f3f5ef]">
                  <Star className="h-3.5 w-3.5 fill-[#d2b470] text-[#d2b470]" aria-hidden="true" />
                  <span className="tabular-nums">{BUSINESS_INFO.googleRating}</span>
                  <span className="font-normal text-[#b8cabe]">
                    ({BUSINESS_INFO.googleReviewCount} ulasan Google)
                  </span>
                </span>
                <span className="text-[#d2b470]" aria-hidden="true">
                  ·
                </span>
                <span>{BUSINESS_INFO.shortLocation}</span>
                <span className="text-[#d2b470]" aria-hidden="true">
                  ·
                </span>
                <span>{BUSINESS_INFO.openHours}</span>
              </div>

              <div className="enter-up enter-delay-3 mt-6 flex flex-wrap items-center gap-3">
                <a
                  href={directChatUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#1e6f4a] px-5 py-2.5 text-sm font-medium text-[#f3f5ef] shadow-md transition-all duration-150 hover:bg-[#248257] active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d2b470]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Chat &amp; Booking WhatsApp</span>
                </a>

                <a
                  href={BUSINESS_INFO.tiktokUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#3a8d63]/55 bg-[#06170f]/65 px-4 py-2.5 text-sm font-medium text-[#f3f5ef] transition-all duration-150 hover:border-[#d2b470]/65 hover:bg-[#06170f]/90 active:scale-[0.98]"
                >
                  <span>TikTok {BUSINESS_INFO.tiktokHandle}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#6ec495]" aria-hidden="true" />
                </a>
              </div>

              {/* Tombol chat cepat otomatis ke WhatsApp */}
              <div className="enter-up enter-delay-4 mt-5">
                <p className="mb-2 text-xs text-[#b8cabe]">Langsung chat via WhatsApp:</p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_WA_TOPICS.map((topic) => (
                    <a
                      key={topic.label}
                      href={buildWhatsAppUrl(topic.message)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-md border border-[#3a8d63]/40 bg-[#06170f]/55 px-3 text-xs font-medium text-[#dce6de] transition-colors hover:border-[#6ec495] hover:bg-[#0a2418]"
                    >
                      <span>{topic.label}</span>
                      <ArrowUpRight className="h-3 w-3 text-[#6ec495]" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            </div>

            {/* Kolom kanan: Foto asli & logo resmi Terapi Bang Dhona (bingkai lanskap rapi) */}
            <div className="enter-up enter-delay-4 flex items-center lg:col-span-6">
              <div className="flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#3a8d63]/40 bg-black p-2 shadow-[0_24px_55px_-22px_rgba(0,0,0,0.82)] sm:p-3">
                <img
                  src={IMAGES.heroProfil}
                  alt="Logo resmi Terapi Bang Dhona — Massage & Hypnotherapy beserta Minyak Terapi"
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
          </div>

          {/* Marquee berjalan */}
          <div
            aria-label="Layanan utama"
            className="marquee-wrap relative overflow-hidden border-t border-[#3a8d63]/25 bg-[#06170f]/90 py-3"
          >
            <div className="marquee-track">
              {[0, 1, 2, 3].map((copy) => (
                <div
                  key={copy}
                  aria-hidden={copy > 0}
                  className="flex shrink-0 items-center gap-8 pr-8 text-xs font-medium tracking-[0.14em] text-[#dce6de] uppercase sm:text-[13px]"
                >
                  {MARQUEE_WORDS.map((word) => (
                    <span
                      key={`${copy}-${word}`}
                      className="flex items-center gap-8 whitespace-nowrap"
                    >
                      <span>{word}</span>
                      <span className="text-[#d2b470]" aria-hidden="true">
                        •
                      </span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ====================================================================
            2. KATALOG (Terpisah rapi: Layanan Pijat/Hipnoterapi vs Minyak Racikan)
            ==================================================================== */}
        <section id="katalog" className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 sm:pt-14 lg:px-8">
          {/* Toolbar pencarian & filter kategori */}
          <div className="reveal-section flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2
                className="font-display text-2xl font-medium tracking-tight text-[#f3f5ef] sm:text-3xl"
                style={{ textWrap: 'balance' }}
              >
                Katalog Terapi &amp; Minyak
              </h2>
              <p className="mt-1.5 max-w-xl text-sm text-[#c7d7cc]">
                Layanan terapi dan minyak racikan dipisah biar mudah dipilih. Semua
                pesanan otomatis terhubung ke WhatsApp Bang Dhona.
              </p>
            </div>

            {/* Search bar */}
            <div className="relative w-full lg:max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#b8cabe]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari layanan atau produk..."
                aria-label="Cari layanan atau produk"
                className="h-11 w-full rounded-lg border border-[#3a8d63]/40 bg-[#06170f]/75 pr-9 pl-10 text-sm text-[#f3f5ef] placeholder-[#b8cabe]/75 transition-colors focus:border-[#6ec495] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-[#b8cabe] hover:text-[#f3f5ef]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Tab kategori */}
          <div
            role="tablist"
            aria-label="Filter kategori"
            className="reveal-section mt-6 flex items-center gap-2 overflow-x-auto pb-1"
          >
            {CATEGORY_TABS.map((tab) => {
              const isActive = activeCategory === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveCategory(tab.key)}
                  className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition-all duration-150 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d2b470] ${
                    isActive
                      ? 'bg-[#1e6f4a] text-[#f3f5ef]'
                      : 'border border-[#3a8d63]/35 bg-[#06170f]/60 text-[#dce6de] hover:border-[#6ec495]/70 hover:bg-[#081f14]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Hasil pencarian / pemisahan 2 grup jelas */}
          {(() => {
            const serviceItems = filteredItems.filter((item) => !item.isOil);
            const oilItems = filteredItems.filter((item) => item.isOil);

            const renderCard = (item: CatalogItem, extraClass = '') => {
              const selectedLoc = selectedPackages[item.id] ?? 'Di tempat';
              const activePkg = item.packages?.find((p) => p.label === selectedLoc);
              const priceDisplay = item.isOil
                ? formatRupiah(item.fixedPrice ?? 0)
                : activePkg?.priceText ?? '';
              const isAdded = Boolean(addedFeedback[item.id]);

              return (
                <article
                  key={item.id}
                  className={`group flex flex-col overflow-hidden rounded-xl border border-[#3a8d63]/28 bg-[#081e14] shadow-[0_14px_32px_-20px_rgba(0,0,0,0.72)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#6ec495]/55 hover:bg-[#0b261a] active:translate-y-0 ${extraClass}`}
                >
                  {/* Area visual lanskap seragam */}
                  <div className="p-2 pb-0 sm:p-3 sm:pb-0">
                    <div className="aspect-[16/10] w-full overflow-hidden rounded-lg">
                      <CardMedia item={item} />
                    </div>
                  </div>

                  {/* Isi kartu */}
                  <div className="flex flex-1 flex-col p-3 sm:p-4">
                    <div className="flex items-center gap-1.5 text-[11px] text-[#b8cabe] sm:text-xs">
                      <span>{item.categoryLabel}</span>
                      {item.volume && (
                        <>
                          <span className="text-[#d2b470]" aria-hidden="true">
                            ·
                          </span>
                          <span>{item.volume}</span>
                        </>
                      )}
                    </div>

                    <h3 className="font-display mt-1 text-[15px] leading-snug font-medium text-[#f3f5ef] sm:text-lg">
                      {item.name}
                    </h3>

                    <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-[#b8cabe] sm:text-[13px]">
                      {item.description}
                    </p>

                    {!item.isOil && (
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        className="mt-2 inline-flex w-fit items-center gap-1 text-[11px] font-medium text-[#6ec495] underline-offset-4 transition-colors hover:text-[#f3f5ef] hover:underline sm:text-xs"
                      >
                        <span>Lihat detail lengkap</span>
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    )}

                    {/* Dropdown Pilihan Paket */}
                    <div className="mt-3 space-y-2 sm:mt-4">
                      {!item.isOil && item.approaches && (
                        <div>
                          <label
                            htmlFor={`approach-${item.id}`}
                            className="mb-1 block text-[11px] text-[#b8cabe]"
                          >
                            Jenis Hipnosis
                          </label>
                          <select
                            id={`approach-${item.id}`}
                            value={selectedApproach}
                            onChange={(e) => setSelectedApproach(e.target.value)}
                            className="select-dark h-9 w-full rounded-md border border-[#3a8d63]/40 bg-[#06170f] px-2.5 text-xs text-[#f3f5ef] focus:border-[#6ec495] focus:outline-none sm:h-10 sm:text-[13px]"
                          >
                            {item.approaches.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.value}
                              </option>
                            ))}
                          </select>
                          {activeApproachInfo && (
                            <p className="mt-1 hidden text-[11px] leading-snug text-[#b8cabe]/90 sm:block">
                              {activeApproachInfo.summary}
                            </p>
                          )}
                        </div>
                      )}

                      {!item.isOil && item.packages && (
                        <div>
                          <label
                            htmlFor={`pkg-${item.id}`}
                            className="mb-1 block text-[11px] text-[#b8cabe]"
                          >
                            Pilih Paket
                          </label>
                          <select
                            id={`pkg-${item.id}`}
                            value={selectedLoc}
                            onChange={(e) =>
                              setSelectedPackages((prev) => ({
                                ...prev,
                                [item.id]: e.target.value as ServiceLocation,
                              }))
                            }
                            className="select-dark h-9 w-full rounded-md border border-[#3a8d63]/40 bg-[#06170f] px-2.5 text-xs text-[#f3f5ef] focus:border-[#6ec495] focus:outline-none sm:h-10 sm:text-[13px]"
                          >
                            {item.packages.map((pkg) => (
                              <option key={pkg.label} value={pkg.label}>
                                {pkg.label} — {pkg.priceText}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {item.isOil && (
                        <div>
                          <span className="mb-1 block text-[11px] text-[#b8cabe]">
                            Kemasan Asli
                          </span>
                          <div className="flex h-9 items-center rounded-md border border-[#3a8d63]/30 bg-[#06170f]/75 px-2.5 text-xs text-[#dce6de] sm:h-10 sm:text-[13px]">
                            {item.volume}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Harga & Tombol Tambah sejajar */}
                    <div className="mt-auto pt-3.5 sm:pt-4">
                      <div className="border-t border-[#3a8d63]/22 pt-3">
                        {item.isOil ? (
                          <>
                            <div className="tabular-nums text-[13px] font-semibold text-[#f3f5ef] sm:text-[15px]">
                              {priceDisplay}
                            </div>
                            <p className="mt-0.5 text-[11px] text-[#b8cabe]">{item.note}</p>
                          </>
                        ) : (
                          <>
                            <div className="space-y-1 text-[11px] tabular-nums sm:text-[13px]">
                              {item.packages?.map((pkg) => {
                                const isSelected = pkg.label === selectedLoc;
                                return (
                                  <div
                                    key={pkg.label}
                                    className={`flex items-center justify-between gap-2 ${
                                      isSelected
                                        ? 'font-semibold text-[#f3f5ef]'
                                        : 'text-[#b8cabe]'
                                    }`}
                                  >
                                    <span>{pkg.label}</span>
                                    <span>{pkg.priceText}</span>
                                  </div>
                                );
                              })}
                            </div>
                            <p className="mt-1.5 text-[11px] text-[#b8cabe]">
                              Nominal disepakati via WA
                            </p>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddToCart(item)}
                        className={`mt-2.5 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-all duration-150 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d2b470] sm:mt-3 sm:min-h-[42px] sm:text-sm ${
                          isAdded
                            ? 'bg-[#2a8a5f] text-[#f3f5ef]'
                            : 'bg-[#1e6f4a] text-[#f3f5ef] hover:bg-[#248257]'
                        }`}
                      >
                        {isAdded ? (
                          <>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Ditambahkan</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Tambah</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            };

            if (filteredItems.length === 0) {
              return (
                <div className="mt-10 rounded-xl border border-[#3a8d63]/30 bg-[#081e14] px-6 py-12 text-center">
                  <p className="font-display text-lg text-[#f3f5ef]">Tidak ada yang cocok</p>
                  <p className="mt-1 text-sm text-[#b8cabe]">
                    Coba kata kunci lain atau pilih tab &ldquo;Semua&rdquo;.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setActiveCategory('semua');
                    }}
                    className="mt-5 inline-flex min-h-[40px] items-center rounded-lg bg-[#1e6f4a] px-4 text-sm font-medium text-[#f3f5ef] hover:bg-[#248257]"
                  >
                    Tampilkan semua
                  </button>
                </div>
              );
            }

            return (
              <div className="mt-10 space-y-14">
                {/* Bagian 1: Layanan Pijat & Hipnoterapi */}
                {serviceItems.length > 0 && (
                  <div id="layanan" className="scroll-mt-20">
                    <div className="flex flex-col gap-1 border-b border-[#3a8d63]/25 pb-4 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <p className="text-xs font-semibold tracking-[0.12em] text-[#d2b470] uppercase">
                          Sesi Terapi
                        </p>
                        <h3 className="font-display mt-1 text-xl font-medium text-[#f3f5ef] sm:text-2xl">
                          Layanan Pijat &amp; Hipnoterapi
                        </h3>
                      </div>
                      <p className="text-xs text-[#b8cabe] sm:text-sm">
                        Di tempat &amp; Homecare · Nominal disepakati via WA
                      </p>
                    </div>

                    <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:gap-6">
                      {serviceItems.map((item) => renderCard(item))}
                    </div>

                    {/* Rincian Lengkap Layanan (Accordion rapi, tidak bikin kartu penuh) */}
                    <div className="mt-10 border-t border-[#3a8d63]/25 pt-8">
                      <p className="text-xs font-semibold tracking-[0.12em] text-[#d2b470] uppercase">
                        Penjelasan Lengkap
                      </p>
                      <h4 className="font-display mt-1 text-lg font-medium text-[#f3f5ef] sm:text-xl">
                        Teknik, Contoh Keluhan &amp; Pendekatan Terapi
                      </h4>

                      <div className="mt-4 divide-y divide-[#3a8d63]/25 border-y border-[#3a8d63]/25">
                        {CATALOG_ITEMS.filter((s) => !s.isOil && s.id !== 'pijat-kombinasi').map(
                          (service) => {
                            const isOpen = openGuideId === service.id;
                            return (
                              <div key={service.id}>
                                <button
                                  type="button"
                                  aria-expanded={isOpen}
                                  onClick={() =>
                                    setOpenGuideId(isOpen ? '' : service.id)
                                  }
                                  className="flex min-h-[54px] w-full items-center justify-between gap-4 py-3.5 text-left transition-colors hover:text-[#6ec495]"
                                >
                                  <div>
                                    <span className="font-display text-base font-medium text-[#f3f5ef] sm:text-lg">
                                      {service.name === 'Hipnoterapi Personal'
                                        ? '3. Hipnoterapi (Konvensional & Spiritual)'
                                        : service.id === 'pijat-terapi'
                                        ? '1. Pijat Terapi — Akupresur, Refleksi, Stretching & Kretek'
                                        : '2. Pijat Tradisional (Full Body)'}
                                    </span>
                                  </div>
                                  <ChevronDown
                                    className={`h-4 w-4 shrink-0 text-[#6ec495] transition-transform duration-200 ${
                                      isOpen ? 'rotate-180' : ''
                                    }`}
                                    aria-hidden="true"
                                  />
                                </button>

                                {isOpen && (
                                  <div className="space-y-5 pb-6 text-sm leading-relaxed text-[#dce6de]">
                                    {service.fullIntro && (
                                      <p className="max-w-3xl">{service.fullIntro}</p>
                                    )}

                                    {service.techniques && (
                                      <div>
                                        <p className="mb-2 text-xs font-semibold tracking-[0.1em] text-[#d2b470] uppercase">
                                          Teknik yang Digunakan
                                        </p>
                                        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                          {service.techniques.map((tech) => (
                                            <li
                                              key={tech.name}
                                              className="rounded-lg border border-[#3a8d63]/25 bg-[#081e14] p-3"
                                            >
                                              <span className="font-medium text-[#f3f5ef]">
                                                {tech.name}:
                                              </span>{' '}
                                              <span className="text-[#b8cabe]">
                                                {tech.desc}
                                              </span>
                                            </li>
                                          ))}
                                        </ul>
                                      </div>
                                    )}

                                    {service.complaints && (
                                      <div>
                                        <p className="mb-1.5 text-xs font-semibold tracking-[0.1em] text-[#d2b470] uppercase">
                                          Contoh Keluhan
                                        </p>
                                        <p className="max-w-4xl text-[13px] leading-relaxed text-[#c7d7cc]">
                                          {service.complaints}
                                        </p>
                                      </div>
                                    )}

                                    {service.suitableFor && (
                                      <div>
                                        <p className="mb-2 text-xs font-semibold tracking-[0.1em] text-[#d2b470] uppercase">
                                          Cocok Untuk
                                        </p>
                                        <ul className="grid grid-cols-1 gap-1.5 text-[13px] text-[#c7d7cc] sm:grid-cols-2">
                                          {service.suitableFor.map((point) => (
                                            <li key={point} className="flex items-start gap-2">
                                              <span
                                                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#6ec495]"
                                                aria-hidden="true"
                                              />
                                              <span>{point}</span>
                                            </li>
                                          ))}
                                        </ul>
                                      </div>
                                    )}

                                    {service.approaches && (
                                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                        {service.approaches.map((opt) => (
                                          <div
                                            key={opt.value}
                                            className="rounded-lg border border-[#3a8d63]/28 bg-[#081e14] p-4"
                                          >
                                            <h5 className="font-display text-base font-medium text-[#f3f5ef]">
                                              {opt.label}
                                            </h5>
                                            <p className="mt-1.5 text-[13px] text-[#dce6de]">
                                              {opt.description}
                                            </p>
                                            {opt.points && (
                                              <ul className="mt-2.5 space-y-1 text-[13px] text-[#b8cabe]">
                                                {opt.points.map((pt) => (
                                                  <li
                                                    key={pt}
                                                    className="flex items-start gap-2"
                                                  >
                                                    <span
                                                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#6ec495]"
                                                      aria-hidden="true"
                                                    />
                                                    <span>{pt}</span>
                                                  </li>
                                                ))}
                                              </ul>
                                            )}
                                            {opt.extra && (
                                              <p className="mt-2.5 text-[13px] text-[#b8cabe]">
                                                {opt.extra}
                                              </p>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          }
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Bagian 2: Minyak Racikan Bang Dhona (terpisah jelas) */}
                {oilItems.length > 0 && (
                  <div
                    id="minyak"
                    className={`scroll-mt-20 ${
                      serviceItems.length > 0
                        ? 'border-t border-[#3a8d63]/30 pt-12'
                        : ''
                    }`}
                  >
                    <div className="flex flex-col gap-1 border-b border-[#3a8d63]/25 pb-4 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <p className="text-xs font-semibold tracking-[0.12em] text-[#d2b470] uppercase">
                          Produk Fisik
                        </p>
                        <h3 className="font-display mt-1 text-xl font-medium text-[#f3f5ef] sm:text-2xl">
                          Minyak Racikan Bang Dhona
                        </h3>
                      </div>
                      <p className="text-xs text-[#b8cabe] sm:text-sm">
                        Kemasan asli 100 ml · Harga belum termasuk ongkir
                      </p>
                    </div>

                    <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:gap-6">
                      {oilItems.map((item, idx) =>
                        renderCard(
                          item,
                          oilItems.length === 3 && idx === 2
                            ? 'col-span-2 md:col-span-1'
                            : ''
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </section>

        {/* ====================================================================
            3. TENTANG, SERTIFIKAT ASLI & PRINSIP PELAYANAN
            ==================================================================== */}
        <section
          id="tentang"
          className="reveal-section border-y border-[#3a8d63]/25 bg-[#071c12]"
        >
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-16">
            <div className="lg:col-span-6">
              <h2 className="font-display text-2xl font-medium tracking-tight text-[#f3f5ef] sm:text-3xl">
                Tentang Bang Dhona
              </h2>
              <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#dce6de]">
                Terapi Bang Dhona menyediakan layanan Pijat Terapi, Pijat Tradisional, dan
                Hipnoterapi dengan pendekatan sesuai kebutuhan klien secara fisik, psikis,
                maupun spiritual. Dikerjakan santai, rapi, dan disesuaikan kondisi.
              </p>

              <div className="mt-6 space-y-4 border-t border-[#3a8d63]/22 pt-5 text-sm">
                <div>
                  <h3 className="font-display text-base text-[#f3f5ef]">
                    Hipnosis Konvensional
                  </h3>
                  <p className="mt-1 text-[#b8cabe]">
                    Membantu meredakan stres, cemas, overthinking, dan pola kebiasaan yang
                    ingin dirapikan pelan-pelan.
                  </p>
                </div>
                <div>
                  <h3 className="font-display text-base text-[#f3f5ef]">
                    Hipnosis Spiritual (Terapi Munajat Batin)
                  </h3>
                  <p className="mt-1 text-[#b8cabe]">
                    Gabungan hipnoterapi, relaksasi, muhasabah, doa batin, dan sugesti
                    positif. Kalau perlu, bisa ditambah ruqyah.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-5 lg:col-span-6">
              {/* Foto sertifikat asli terapis */}
              <div className="overflow-hidden rounded-xl border border-[#3a8d63]/30 bg-[#081e14]">
                <div className="aspect-[16/7] w-full overflow-hidden bg-[#06170f]">
                  <img
                    src={IMAGES.sertifikat}
                    alt="Sertifikat resmi terapis Bang Dhona"
                    loading="lazy"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-[#dce6de]">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Award className="h-4 w-4 text-[#6ec495]" aria-hidden="true" />
                    <span>Sertifikat &amp; Pelatihan Terapis</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#d2b470] tabular-nums">
                    <Star className="h-3.5 w-3.5 fill-[#d2b470]" aria-hidden="true" />
                    <span>
                      {BUSINESS_INFO.googleRating} ({BUSINESS_INFO.googleReviewCount}{' '}
                      ulasan)
                    </span>
                  </span>
                </div>
              </div>

              {/* Prinsip Pelayanan */}
              <div className="rounded-xl border border-[#3a8d63]/30 bg-[#0d3020] p-6">
                <p className="text-xs font-semibold tracking-[0.12em] text-[#d2b470] uppercase">
                  Prinsip Pelayanan
                </p>
                <p className="font-display mt-2.5 text-xl leading-snug text-[#f3f5ef]">
                  &ldquo;{BUSINESS_INFO.prinsip}&rdquo;
                </p>
                <p className="mt-2.5 text-sm leading-relaxed text-[#c7d7cc]">
                  {BUSINESS_INFO.prinsipNote} Sebelum sesi dimulai, semua bisa dibicarakan
                  terbuka lewat WhatsApp biar sama-sama nyaman.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ====================================================================
            4. ULASAN & RATING BINTANG (Tersimpan online via Firebase Firestore)
            ==================================================================== */}
        <section
          id="ulasan"
          className="reveal-section border-b border-[#3a8d63]/25 bg-[#092116]/60"
        >
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
            <div className="flex flex-col gap-3 border-b border-[#3a8d63]/25 pb-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-semibold tracking-[0.12em] text-[#d2b470] uppercase">
                  Testimoni &amp; Pengalaman
                </p>
                <h2 className="font-display mt-1 text-2xl font-medium tracking-tight text-[#f3f5ef] sm:text-3xl">
                  Ulasan &amp; Rating Bintang
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#c7d7cc] sm:text-sm">
                <a
                  href={BUSINESS_INFO.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-[#f3f5ef] hover:text-[#6ec495]"
                >
                  <Star
                    className="h-4 w-4 fill-[#d2b470] text-[#d2b470]"
                    aria-hidden="true"
                  />
                  <span className="tabular-nums">
                    {BUSINESS_INFO.googleRating} ({BUSINESS_INFO.googleReviewCount}{' '}
                    ulasan Google)
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#6ec495]" aria-hidden="true" />
                </a>
                {averageReviewRating && (
                  <>
                    <span className="text-[#d2b470]" aria-hidden="true">
                      ·
                    </span>
                    <span className="tabular-nums">
                      Ulasan di sini: <strong className="text-[#f3f5ef]">{averageReviewRating}</strong> ({reviews.length})
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
              {/* Form tulis ulasan */}
              <form
                onSubmit={handleSubmitReview}
                className="rounded-xl border border-[#3a8d63]/30 bg-[#081e14] p-5 sm:p-6 lg:col-span-5"
              >
                <h3 className="font-display text-lg font-medium text-[#f3f5ef]">
                  Tulis Ulasan Kamu
                </h3>
                <p className="mt-1 text-xs text-[#b8cabe]">
                  Ceritakan pengalaman pijat, hipnoterapi, atau pemakaian minyak.
                </p>

                {/* Status login Google */}
                {authReady && (
                  <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-[#3a8d63]/30 bg-[#06170f]/80 px-3 py-2">
                    {currentUser ? (
                      <>
                        <span className="truncate text-xs text-[#dce6de]">
                          Masuk sebagai{' '}
                          <strong className="font-medium text-[#f3f5ef]">
                            {currentUser.displayName || currentUser.email}
                          </strong>
                        </span>
                        <button
                          type="button"
                          onClick={handleSignOut}
                          className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[#b8cabe] transition-colors hover:bg-[#113d29] hover:text-[#f3f5ef]"
                        >
                          <LogOut className="h-3 w-3" aria-hidden="true" />
                          <span>Keluar</span>
                        </button>
                      </>
                    ) : (
                      <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <span className="text-xs text-[#b8cabe]">
                          Masuk dengan Google untuk mengirim ulasan.
                        </span>
                        <button
                          type="button"
                          onClick={handleSignInWithGoogle}
                          disabled={isAuthBusy}
                          className="inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-md border border-[#3a8d63]/55 bg-[#113d29] px-3 text-xs font-medium text-[#f3f5ef] transition-colors hover:bg-[#19573b] disabled:opacity-60"
                        >
                          <LogIn className="h-3.5 w-3.5 text-[#6ec495]" aria-hidden="true" />
                          <span>{isAuthBusy ? 'Membuka...' : 'Masuk Google'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Pilih Bintang */}
                <div className="mt-4">
                  <span className="mb-1.5 block text-xs text-[#dce6de]">
                    Rating Bintang
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((starValue) => {
                      const activeValue = hoverRating || reviewRating;
                      const isFilled = starValue <= activeValue;
                      return (
                        <button
                          key={starValue}
                          type="button"
                          onClick={() => {
                            setReviewRating(starValue);
                            if (reviewError) setReviewError('');
                          }}
                          onMouseEnter={() => setHoverRating(starValue)}
                          onMouseLeave={() => setHoverRating(0)}
                          aria-label={`Beri ${starValue} bintang`}
                          aria-pressed={reviewRating === starValue}
                          className="flex h-10 w-10 items-center justify-center rounded-md transition-transform duration-150 hover:scale-110 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d2b470]"
                        >
                          <Star
                            className={`h-6 w-6 transition-colors ${
                              isFilled
                                ? 'fill-[#d2b470] text-[#d2b470]'
                                : 'text-[#486e58]'
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                    <span className="ml-2 text-xs font-medium text-[#dce6de] tabular-nums">
                      {hoverRating || reviewRating}/5 ·{' '}
                      {RATING_LABELS[hoverRating || reviewRating]}
                    </span>
                  </div>
                </div>

                {/* Nama */}
                <div className="mt-4">
                  <label
                    htmlFor="review-name"
                    className="mb-1 block text-xs text-[#dce6de]"
                  >
                    Nama <span className="text-[#d2b470]">*</span>
                  </label>
                  <input
                    id="review-name"
                    type="text"
                    maxLength={60}
                    value={reviewName}
                    onChange={(e) => {
                      setReviewName(e.target.value);
                      if (reviewError) setReviewError('');
                    }}
                    placeholder="Nama kamu"
                    className="h-10 w-full rounded-md border border-[#3a8d63]/45 bg-[#06170f] px-3 text-sm text-[#f3f5ef] placeholder-[#b8cabe]/70 focus:border-[#6ec495] focus:outline-none"
                  />
                </div>

                {/* Pilihan layanan */}
                <div className="mt-3.5">
                  <label
                    htmlFor="review-service"
                    className="mb-1 block text-xs text-[#dce6de]"
                  >
                    Layanan / Produk
                  </label>
                  <select
                    id="review-service"
                    value={reviewService}
                    onChange={(e) => setReviewService(e.target.value)}
                    className="select-dark h-10 w-full rounded-md border border-[#3a8d63]/45 bg-[#06170f] px-3 text-sm text-[#f3f5ef] focus:border-[#6ec495] focus:outline-none"
                  >
                    {REVIEW_SERVICE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Isi ulasan */}
                <div className="mt-3.5">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label
                      htmlFor="review-comment"
                      className="text-xs text-[#dce6de]"
                    >
                      Ulasan <span className="text-[#d2b470]">*</span>
                    </label>
                    <span className="text-[11px] text-[#b8cabe] tabular-nums">
                      {reviewComment.length}/500
                    </span>
                  </div>
                  <textarea
                    id="review-comment"
                    rows={3}
                    maxLength={500}
                    value={reviewComment}
                    onChange={(e) => {
                      setReviewComment(e.target.value);
                      if (reviewError) setReviewError('');
                    }}
                    placeholder="Tulis kesan atau pengalamanmu di sini..."
                    className="w-full rounded-md border border-[#3a8d63]/45 bg-[#06170f] px-3 py-2 text-sm text-[#f3f5ef] placeholder-[#b8cabe]/70 focus:border-[#6ec495] focus:outline-none"
                  />
                </div>

                {reviewError && (
                  <p role="alert" className="mt-2.5 text-xs font-medium text-[#e8cf91]">
                    {reviewError}
                  </p>
                )}

                {reviewSavedNotice && (
                  <p
                    role="status"
                    className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#6ec495]"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ulasan berhasil disimpan. Terima kasih!</span>
                  </p>
                )}

                {currentUser ? (
                  <button
                    type="submit"
                    disabled={isSubmittingReview}
                    className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#1e6f4a] px-4 text-sm font-medium text-[#f3f5ef] transition-colors hover:bg-[#248257] active:scale-[0.98] disabled:opacity-60"
                  >
                    <span>
                      {isSubmittingReview ? 'Mengirim Ulasan...' : 'Kirim Ulasan'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSignInWithGoogle}
                    disabled={isAuthBusy}
                    className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#1e6f4a] px-4 text-sm font-medium text-[#f3f5ef] transition-colors hover:bg-[#248257] active:scale-[0.98] disabled:opacity-60"
                  >
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isAuthBusy ? 'Membuka Google...' : 'Masuk dengan Google & Kirim'}
                    </span>
                  </button>
                )}

                <p className="mt-2.5 text-center text-[11px] text-[#b8cabe]">
                  Ulasan tersimpan secara online untuk semua pengunjung.
                </p>
              </form>

              {/* Daftar ulasan tersimpan */}
              <div className="lg:col-span-7">
                {reviewsLoading ? (
                  <div className="rounded-xl border border-[#3a8d63]/25 bg-[#081e14]/70 px-6 py-10 text-center text-sm text-[#b8cabe]">
                    Memuat ulasan...
                  </div>
                ) : reviewsLoadError ? (
                  <div className="rounded-xl border border-[#d2b470]/35 bg-[#081e14]/70 px-6 py-8 text-center text-sm text-[#e8cf91]">
                    {reviewsLoadError}
                  </div>
                ) : reviews.length === 0 ? (
                  <div className="rounded-xl border border-[#3a8d63]/25 bg-[#081e14]/70 px-6 py-10 text-center">
                    <div className="mx-auto flex items-center justify-center gap-1 text-[#486e58]">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star key={n} className="h-5 w-5" aria-hidden="true" />
                      ))}
                    </div>
                    <p className="font-display mt-3 text-lg text-[#f3f5ef]">
                      Belum ada ulasan di sini
                    </p>
                    <p className="mx-auto mt-1 max-w-sm text-sm text-[#b8cabe]">
                      Jadilah yang pertama menulis pengalamanmu di kolom sebelah kiri, atau
                      lihat ulasan pelanggan di Google Maps.
                    </p>
                    <a
                      href={BUSINESS_INFO.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-5 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#3a8d63]/45 bg-[#06170f]/75 px-4 text-xs font-medium text-[#f3f5ef] transition-colors hover:border-[#6ec495] sm:text-sm"
                    >
                      <span>Lihat {BUSINESS_INFO.googleReviewCount} Ulasan Google Maps</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#6ec495]" aria-hidden="true" />
                    </a>
                  </div>
                ) : (
                  <ul className="space-y-4">
                    {reviews.map((rev) => (
                      <li
                        key={rev.id}
                        className="rounded-xl border border-[#3a8d63]/28 bg-[#081e14] p-5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div
                              className="flex items-center gap-0.5"
                              aria-label={`${rev.rating} dari 5 bintang`}
                            >
                              {[1, 2, 3, 4, 5].map((n) => (
                                <Star
                                  key={n}
                                  className={`h-4 w-4 ${
                                    n <= rev.rating
                                      ? 'fill-[#d2b470] text-[#d2b470]'
                                      : 'text-[#486e58]'
                                  }`}
                                  aria-hidden="true"
                                />
                              ))}
                              <span className="ml-2 text-xs text-[#b8cabe] tabular-nums">
                                {rev.rating}.0
                              </span>
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                              <span className="font-medium text-[#f3f5ef]">{rev.name}</span>
                              <span className="text-[#d2b470]" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-xs text-[#b8cabe]">{rev.service}</span>
                              <span className="text-[#d2b470]" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-xs text-[#b8cabe]">
                                {formatReviewDate(rev.createdAt)}
                              </span>
                            </div>
                          </div>

                          {currentUser &&
                            (currentUser.uid === rev.authorId || isAdminUser) && (
                              <button
                                type="button"
                                onClick={() => handleDeleteReview(rev.id)}
                                disabled={deletingReviewId === rev.id}
                                aria-label={`Hapus ulasan ${rev.name}`}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#b8cabe] transition-colors hover:bg-[#113d29] hover:text-[#f3f5ef] disabled:opacity-50"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}
                        </div>

                        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#dce6de]">
                          {rev.comment}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ====================================================================
            5. LOKASI & CATATAN
            ==================================================================== */}
        <section
          id="lokasi"
          className="reveal-section mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16"
        >
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start lg:gap-12">
            <div className="lg:col-span-7">
              <h2 className="font-display text-2xl font-medium tracking-tight text-[#f3f5ef] sm:text-3xl">
                Lokasi Praktik
              </h2>
              <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[#dce6de]">
                {BUSINESS_INFO.address}
              </p>

              <p className="mt-2.5 inline-flex items-center gap-1.5 text-sm text-[#b8cabe]">
                <Clock className="h-4 w-4 text-[#6ec495]" aria-hidden="true" />
                <span>Buka · {BUSINESS_INFO.openHours}</span>
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href={BUSINESS_INFO.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg bg-[#1e6f4a] px-5 text-sm font-medium text-[#f3f5ef] transition-colors hover:bg-[#248257] active:scale-[0.98]"
                >
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  <span>Buka Google Maps</span>
                </a>

                <a
                  href={directChatUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#3a8d63]/45 bg-[#06170f]/75 px-4 text-sm font-medium text-[#f3f5ef] transition-colors hover:border-[#6ec495] hover:bg-[#081f14]"
                >
                  <MessageCircle className="h-4 w-4 text-[#6ec495]" aria-hidden="true" />
                  <span className="tabular-nums">{BUSINESS_INFO.whatsappDisplay}</span>
                </a>
              </div>
            </div>

            <div className="rounded-xl border border-[#3a8d63]/30 bg-[#081e14] p-6 lg:col-span-5">
              <h3 className="font-display text-lg text-[#f3f5ef]">Kontak Langsung</h3>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between gap-4 border-b border-[#3a8d63]/20 pb-3">
                  <dt className="text-[#b8cabe]">WhatsApp</dt>
                  <dd>
                    <a
                      href={directChatUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#6ec495] tabular-nums hover:text-[#f3f5ef]"
                    >
                      <span>{BUSINESS_INFO.whatsappDisplay}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-[#3a8d63]/20 pb-3">
                  <dt className="text-[#b8cabe]">TikTok</dt>
                  <dd>
                    <a
                      href={BUSINESS_INFO.tiktokUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#f3f5ef] hover:text-[#6ec495]"
                    >
                      <span>{BUSINESS_INFO.tiktokHandle}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[#b8cabe]">Layanan</dt>
                  <dd className="text-right text-[#f3f5ef]">
                    <span className="inline-flex items-center gap-1.5">
                      <HeartHandshake className="h-3.5 w-3.5 text-[#6ec495]" aria-hidden="true" />
                      <span>Di tempat &amp; Homecare</span>
                    </span>
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        {/* Catatan Layanan & Minyak */}
        <section
          id="catatan"
          className="reveal-section mx-auto max-w-6xl px-4 pb-12 sm:px-6 lg:px-8"
        >
          <div className="grid grid-cols-1 gap-6 border-t border-[#3a8d63]/25 pt-10 md:grid-cols-2 md:gap-12">
            <div>
              <h3 className="font-display text-base font-medium text-[#f3f5ef]">
                Catatan Layanan
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#b8cabe]">
                {BUSINESS_INFO.catatanLayanan}
              </p>
            </div>
            <div>
              <h3 className="font-display text-base font-medium text-[#f3f5ef]">
                Catatan Minyak Racikan
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#b8cabe]">
                {BUSINESS_INFO.catatanMinyak}
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer sederhana */}
      <footer className="border-t border-[#3a8d63]/25 bg-[#06170f] pb-24">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-xs text-[#b8cabe] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex flex-col gap-1.5">
            <p className="font-display text-sm text-[#f3f5ef]">Terapi Bang Dhona</p>
            {siteStats && (
              <p className="inline-flex items-center gap-1.5 text-[11px] text-[#b8cabe] tabular-nums">
                <Users className="h-3.5 w-3.5 text-[#6ec495]" aria-hidden="true" />
                <span>{siteStats.visits.toLocaleString('id-ID')} pengunjung</span>
                <span className="text-[#d2b470]" aria-hidden="true">
                  ·
                </span>
                <span>{siteStats.waClicks.toLocaleString('id-ID')} klik WhatsApp</span>
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a
              href={directChatUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#6ec495]"
            >
              WhatsApp
            </a>
            <a
              href={BUSINESS_INFO.tiktokUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#6ec495]"
            >
              TikTok
            </a>
            <a
              href={BUSINESS_INFO.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#6ec495]"
            >
              Maps
            </a>
            <span>© {new Date().getFullYear()}</span>
          </div>
        </div>
      </footer>

      {/* ====================================================================
          5. KERANJANG MELAYANG DI BAWAH + TOMBOL LANGSUNG CHAT WHATSAPP
          ==================================================================== */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#3a8d63]/40 bg-[#06170f]/96 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2.5 px-4 sm:gap-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6ec495] sm:gap-3"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#113d29] text-[#6ec495]">
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 truncate text-xs font-medium text-[#f3f5ef] tabular-nums sm:text-sm">
              Keranjang
              <span className="mx-1.5 text-[#d2b470]" aria-hidden="true">
                •
              </span>
              {cartSummary.totalQty} item
              <span className="mx-1.5 text-[#d2b470]" aria-hidden="true">
                •
              </span>
              {cartSummary.barTotalText}
            </span>
          </button>

          <div className="flex shrink-0 items-center gap-2">
            <a
              href={cart.length > 0 ? whatsappOrderUrl : directChatUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#3a8d63]/50 bg-[#0c2d1e] px-3 text-xs font-medium text-[#f3f5ef] transition-colors hover:bg-[#14442f] sm:px-3.5 sm:text-sm"
            >
              <MessageCircle className="h-3.5 w-3.5 text-[#6ec495]" aria-hidden="true" />
              <span className="hidden sm:inline">Chat WA</span>
              <span className="sm:hidden">WA</span>
            </a>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="inline-flex min-h-[40px] items-center whitespace-nowrap rounded-lg bg-[#1e6f4a] px-4 text-xs font-medium text-[#f3f5ef] transition-colors hover:bg-[#248257] active:scale-[0.98] sm:px-5 sm:text-sm"
            >
              Buka
            </button>
          </div>
        </div>
      </div>

      {/* ====================================================================
          6. DRAWER KERANJANG & FORM ORDER WHATSAPP OTOMATIS
          ==================================================================== */}
      {isCartOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cart-drawer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCartOpen(false);
          }}
        >
          <div className="flex h-full w-full max-w-md flex-col border-l border-[#3a8d63]/35 bg-[#081d13] shadow-2xl">
            {/* Header drawer */}
            <div className="flex items-center justify-between border-b border-[#3a8d63]/25 bg-[#06170f] px-5 py-4">
              <div>
                <h2
                  id="cart-drawer-title"
                  className="font-display text-xl font-medium text-[#f3f5ef]"
                >
                  Keranjang Pesanan
                </h2>
                <p className="text-xs text-[#b8cabe] tabular-nums">
                  {cartSummary.totalQty} item dipilih
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                aria-label="Tutup keranjang"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#3a8d63]/35 text-[#dce6de] hover:border-[#6ec495] hover:bg-[#0d3020]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Isi keranjang + form */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {cart.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="font-display text-lg text-[#f3f5ef]">Keranjang masih kosong</p>
                  <p className="mt-1.5 text-sm text-[#b8cabe]">
                    Pilih layanan atau minyak dari katalog, atau langsung chat Bang Dhona
                    lewat WhatsApp.
                  </p>
                  <div className="mt-6 flex flex-col gap-2.5">
                    <a
                      href={directChatUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#1e6f4a] px-5 text-sm font-medium text-[#f3f5ef] hover:bg-[#248257]"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      <span>Chat WhatsApp Langsung</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setIsCartOpen(false)}
                      className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-[#3a8d63]/40 px-5 text-sm font-medium text-[#f3f5ef] hover:bg-[#0d3020]"
                    >
                      Lihat Katalog
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Daftar item */}
                  <ul className="divide-y divide-[#3a8d63]/20">
                    {cart.map((item) => (
                      <li key={item.cartKey} className="py-3.5 first:pt-0">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-medium text-[#f3f5ef]">{item.name}</p>
                            <p className="mt-0.5 text-xs text-[#b8cabe]">
                              {item.variantLabel}
                            </p>
                            <p className="mt-1 text-xs font-medium text-[#dce6de] tabular-nums">
                              {item.isOil && item.unitPrice
                                ? formatRupiah(item.unitPrice * item.qty)
                                : `${item.priceRangeText} · Disepakati via WA`}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeCartItem(item.cartKey)}
                            aria-label={`Hapus ${item.name}`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-[#b8cabe] hover:bg-[#113d29] hover:text-[#f3f5ef]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-2.5 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.cartKey, -1)}
                            aria-label={`Kurangi jumlah ${item.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-md border border-[#3a8d63]/45 bg-[#06170f] text-[#f3f5ef] hover:border-[#6ec495]"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-[2rem] text-center text-sm font-medium text-[#f3f5ef] tabular-nums">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.cartKey, 1)}
                            aria-label={`Tambah jumlah ${item.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-md border border-[#3a8d63]/45 bg-[#06170f] text-[#f3f5ef] hover:border-[#6ec495]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {/* Ringkasan harga sesuai aturan */}
                  <div className="mt-4 rounded-lg border border-[#3a8d63]/30 bg-[#0d3020] p-4 text-sm">
                    {cartSummary.hasOil && cartSummary.hasService ? (
                      <>
                        <p className="font-medium text-[#f3f5ef] tabular-nums">
                          Total minyak: {formatRupiah(cartSummary.oilTotal)} + layanan
                          sesuai kesepakatan
                        </p>
                        <p className="mt-1 text-xs text-[#c7d7cc]">
                          Harga minyak belum termasuk ongkir. Nominal layanan disepakati
                          via WhatsApp.
                        </p>
                      </>
                    ) : cartSummary.hasOil ? (
                      <>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-[#c7d7cc]">Total minyak</span>
                          <span className="font-semibold text-[#f3f5ef] tabular-nums">
                            {formatRupiah(cartSummary.oilTotal)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#c7d7cc]">
                          Belum termasuk ongkir.
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-medium text-[#f3f5ef]">
                          Nominal disepakati via WhatsApp
                        </p>
                        <p className="mt-1 text-xs text-[#c7d7cc]">
                          Kisaran harga layanan bersifat panduan dan tidak dihitung ke
                          total otomatis.
                        </p>
                      </>
                    )}
                  </div>

                  {/* Form singkat sebelum kirim WA */}
                  <div className="mt-5 space-y-3.5 border-t border-[#3a8d63]/22 pt-5">
                    <p className="text-xs font-semibold tracking-[0.1em] text-[#d2b470] uppercase">
                      Data Pemesanan
                    </p>

                    <div>
                      <label
                        htmlFor="order-name"
                        className="mb-1 block text-xs text-[#dce6de]"
                      >
                        Nama <span className="text-[#d2b470]">*</span>
                      </label>
                      <input
                        id="order-name"
                        type="text"
                        value={customerName}
                        onChange={(e) => {
                          setCustomerName(e.target.value);
                          if (formError) setFormError('');
                        }}
                        placeholder="Nama panggilan kamu"
                        className="h-10 w-full rounded-md border border-[#3a8d63]/45 bg-[#06170f] px-3 text-sm text-[#f3f5ef] placeholder-[#b8cabe]/70 focus:border-[#6ec495] focus:outline-none"
                      />
                    </div>

                    {cartSummary.hasService && (
                      <div>
                        <label
                          htmlFor="order-datetime"
                          className="mb-1 block text-xs text-[#dce6de]"
                        >
                          Tanggal &amp; jam (untuk layanan)
                        </label>
                        <input
                          id="order-datetime"
                          type="text"
                          value={bookingDateTime}
                          onChange={(e) => setBookingDateTime(e.target.value)}
                          placeholder="Contoh: Sabtu sore jam 16.00"
                          className="h-10 w-full rounded-md border border-[#3a8d63]/45 bg-[#06170f] px-3 text-sm text-[#f3f5ef] placeholder-[#b8cabe]/70 focus:border-[#6ec495] focus:outline-none"
                        />
                      </div>
                    )}

                    {(cartSummary.hasHomecare || cartSummary.hasOil) && (
                      <div>
                        <label
                          htmlFor="order-address"
                          className="mb-1 block text-xs text-[#dce6de]"
                        >
                          Alamat / lokasi{' '}
                          <span className="text-[#d2b470]">*</span>
                        </label>
                        <textarea
                          id="order-address"
                          rows={2}
                          value={customerAddress}
                          onChange={(e) => {
                            setCustomerAddress(e.target.value);
                            if (formError) setFormError('');
                          }}
                          placeholder="Alamat homecare atau pengiriman minyak"
                          className="w-full rounded-md border border-[#3a8d63]/45 bg-[#06170f] px-3 py-2 text-sm text-[#f3f5ef] placeholder-[#b8cabe]/70 focus:border-[#6ec495] focus:outline-none"
                        />
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="order-note"
                        className="mb-1 block text-xs text-[#dce6de]"
                      >
                        Catatan tambahan (opsional)
                      </label>
                      <input
                        id="order-note"
                        type="text"
                        value={customerNote}
                        onChange={(e) => setCustomerNote(e.target.value)}
                        placeholder="Contoh: keluhan bahu kanan / mau tambah ruqyah"
                        className="h-10 w-full rounded-md border border-[#3a8d63]/45 bg-[#06170f] px-3 text-sm text-[#f3f5ef] placeholder-[#b8cabe]/70 focus:border-[#6ec495] focus:outline-none"
                      />
                    </div>

                    {formError && (
                      <p role="alert" className="text-xs font-medium text-[#e8cf91]">
                        {formError}
                      </p>
                    )}

                    {/* Pratinjau singkat pesan WA */}
                    <div className="rounded-md border border-[#3a8d63]/28 bg-[#06170f]/85 p-3">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-[#b8cabe]">
                          Pratinjau chat WhatsApp
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyMessage}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6ec495] hover:text-[#f3f5ef]"
                        >
                          {copiedMessage ? (
                            <>
                              <Check className="h-3 w-3" aria-hidden="true" />
                              <span>Disalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" aria-hidden="true" />
                              <span>Salin</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-[#dce6de]/90">
                        {whatsappMessageText}
                      </pre>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Footer drawer */}
            {cart.length > 0 && (
              <div className="border-t border-[#3a8d63]/30 bg-[#06170f] p-5">
                <a
                  href={whatsappOrderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleOrderLinkClick}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#1e6f4a] px-5 text-sm font-medium text-[#f3f5ef] transition-colors hover:bg-[#248257] active:scale-[0.98]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Pesan via WhatsApp</span>
                </a>
                <p className="mt-2 text-center text-[11px] text-[#b8cabe]">
                  Langsung terbuka di WhatsApp {BUSINESS_INFO.whatsappDisplay}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ====================================================================
          7. MODAL DETAIL LAYANAN (Deskripsi lengkap, keluhan, teknik & booking)
          ==================================================================== */}
      {detailItem && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailItem(null);
          }}
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-[#3a8d63]/40 bg-[#081d13] shadow-2xl sm:rounded-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#3a8d63]/25 bg-[#06170f] px-5 py-4">
              <div>
                <p className="text-xs font-medium tracking-[0.12em] text-[#d2b470] uppercase">
                  {detailItem.categoryLabel}
                </p>
                <h2
                  id="detail-modal-title"
                  className="font-display mt-0.5 text-xl font-medium text-[#f3f5ef] sm:text-2xl"
                >
                  {detailItem.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                aria-label="Tutup detail layanan"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#3a8d63]/35 text-[#dce6de] hover:border-[#6ec495] hover:bg-[#0d3020]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 text-sm leading-relaxed text-[#dce6de]">
              {detailItem.image && (
                <div className="aspect-[16/9] max-h-56 w-full overflow-hidden rounded-xl border border-[#3a8d63]/25">
                  <CardMedia item={detailItem} />
                </div>
              )}

              <p>{detailItem.fullIntro ?? detailItem.description}</p>

              {detailItem.techniques && (
                <div>
                  <h3 className="text-xs font-semibold tracking-[0.1em] text-[#d2b470] uppercase">
                    Teknik yang Digunakan
                  </h3>
                  <ul className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {detailItem.techniques.map((tech) => (
                      <li
                        key={tech.name}
                        className="rounded-lg border border-[#3a8d63]/25 bg-[#0b261a] p-3"
                      >
                        <span className="font-medium text-[#f3f5ef]">{tech.name}:</span>{' '}
                        <span className="text-[#c7d7cc]">{tech.desc}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {detailItem.complaints && (
                <div>
                  <h3 className="text-xs font-semibold tracking-[0.1em] text-[#d2b470] uppercase">
                    Contoh Keluhan
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#c7d7cc]">
                    {detailItem.complaints}
                  </p>
                </div>
              )}

              {detailItem.suitableFor && (
                <div>
                  <h3 className="text-xs font-semibold tracking-[0.1em] text-[#d2b470] uppercase">
                    Cocok Untuk
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-[13px] text-[#c7d7cc]">
                    {detailItem.suitableFor.map((point) => (
                      <li key={point} className="flex items-start gap-2">
                        <span
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#6ec495]"
                          aria-hidden="true"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {detailItem.approaches && (
                <div className="space-y-3">
                  {detailItem.approaches.map((opt) => (
                    <div
                      key={opt.value}
                      className="rounded-lg border border-[#3a8d63]/30 bg-[#0b261a] p-4"
                    >
                      <h3 className="font-display text-base font-medium text-[#f3f5ef]">
                        {opt.label}
                      </h3>
                      <p className="mt-1 text-[13px] text-[#dce6de]">{opt.description}</p>
                      {opt.points && (
                        <ul className="mt-2 space-y-1 text-[13px] text-[#b8cabe]">
                          {opt.points.map((pt) => (
                            <li key={pt} className="flex items-start gap-2">
                              <span
                                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#6ec495]"
                                aria-hidden="true"
                              />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                      {opt.extra && (
                        <p className="mt-2 text-[13px] text-[#b8cabe]">{opt.extra}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {detailItem.packages && (
                <div className="rounded-lg border border-[#3a8d63]/30 bg-[#0d3020] p-4">
                  <p className="text-xs font-semibold tracking-[0.1em] text-[#d2b470] uppercase">
                    Kisaran Biaya (Panduan)
                  </p>
                  <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1.5 text-sm text-[#f3f5ef] tabular-nums">
                    {detailItem.packages.map((pkg) => (
                      <span key={pkg.label}>
                        {pkg.label}: <strong>{pkg.priceText}</strong>
                      </span>
                    ))}
                  </div>
                  <p className="mt-1.5 text-xs text-[#c7d7cc]">
                    Nominal disepakati via WhatsApp sesuai kemampuan dan kondisi.
                  </p>
                </div>
              )}

              <p className="text-xs leading-relaxed text-[#b8cabe]">
                Catatan: {BUSINESS_INFO.catatanLayanan}
              </p>
            </div>

            <div className="flex flex-col gap-2.5 border-t border-[#3a8d63]/30 bg-[#06170f] p-4 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  handleAddToCart(detailItem);
                  setDetailItem(null);
                  setIsCartOpen(true);
                }}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#1e6f4a] px-4 text-sm font-medium text-[#f3f5ef] transition-colors hover:bg-[#248257]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tambah ke Keranjang</span>
              </button>
              <a
                href={buildWhatsAppUrl(
                  `Halo Bang Dhona, saya mau tanya/konsultasi soal ${detailItem.name}.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg border border-[#3a8d63]/50 bg-[#0c2d1e] px-4 text-sm font-medium text-[#f3f5ef] transition-colors hover:bg-[#14442f]"
              >
                <MessageCircle className="h-4 w-4 text-[#6ec495]" aria-hidden="true" />
                <span>Konsultasi via WA</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
