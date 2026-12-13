import type { Photographer, PhotoServicePackage } from '../../types';

export const DEMO_STUDIO_SLUG = 'savannah-lens-studio';

export const DEMO_STUDIO: Photographer = {
    id: 'demo-studio-savannah-lens',
    userId: 'demo',
    displayName: 'David Kamau',
    businessName: 'Savannah Lens Studio',
    phoneNumber: '0712 345 678',
    email: 'bookings@savannahlens.co.ke',
    mpesaPhoneNumber: '254712345678',
    verificationStatus: 'verified',
    availableBalance: 0,
    pendingBalance: 0,
    totalEarned: 0,
    totalWithdrawn: 0,
    studioSlug: DEMO_STUDIO_SLUG,
    bio: 'Award-winning East African event photographers covering weddings, university graduations, Diani beach holidays, and corporate galas across Kenya. Instant online soft-copy delivery & studio albums.',
    location: 'Nairobi & Mombasa, Kenya',
    logoUrl: '/showcase/photos/african-wedding.jpg',
    coverUrl: '/showcase/photos/african-beach-holiday.jpg',
    accentColor: '#e11d48',
    portfolioPhotos: [
        { url: '/showcase/photos/african-wedding.jpg', caption: 'Karen Garden Wedding Portrait', category: 'wedding' },
        { url: '/showcase/photos/african-graduation.jpg', caption: 'Graduation Cap Toss Celebration', category: 'graduation' },
        { url: '/showcase/photos/african-beach-holiday.jpg', caption: 'Diani Golden Sunset Family Shoot', category: 'beach' },
    ],
};

export const DEMO_PACKAGES: PhotoServicePackage[] = [
    {
        id: 'demo-pkg-wedding',
        photographerId: DEMO_STUDIO.id,
        title: 'Wedding Full-Day Coverage',
        category: 'wedding',
        price: 45000,
        depositPct: 30,
        durationHours: 10,
        deliverables: '400+ edited HD photos, live QR guest gallery, 1 A3 luxury photobook & 2 mounted portraits.',
        isActive: true,
    },
    {
        id: 'demo-pkg-graduation',
        photographerId: DEMO_STUDIO.id,
        title: 'Graduation Celebration Session',
        category: 'graduation',
        price: 8500,
        depositPct: 30,
        durationHours: 2,
        deliverables: '50 edited HD portraits, family & friends group shots, same-day online download link.',
        isActive: true,
    },
    {
        id: 'demo-pkg-beach',
        photographerId: DEMO_STUDIO.id,
        title: 'Beach Holiday & Sunset Shoot',
        category: 'beach',
        price: 18000,
        depositPct: 30,
        durationHours: 3,
        deliverables: '120 golden-hour beach photos, instant mobile gallery & 10 retouched hero frames.',
        isActive: true,
    },
];

export interface DemoPublicEvent {
    id: string;
    isDemo: true;
    photographer_id: string;
    title: string;
    event_type: string;
    description: string;
    event_date: string;
    venue: string;
    slug: string;
    visibility: 'public';
    price_per_photo: number;
    bundle_size: number;
    bundle_price: number;
    full_album_price: number;
    cover_photo_url: string;
    photo_photographers: {
        id: string;
        display_name: string;
        business_name: string;
        studio_slug: string;
        logo_url: string;
    };
    photos: Array<{
        id: string;
        event_id: string;
        album: string;
        caption: string;
        preview_url: string;
        thumb_url: string;
    }>;
}

const DEMO_PH = {
    id: DEMO_STUDIO.id,
    display_name: DEMO_STUDIO.displayName,
    business_name: DEMO_STUDIO.businessName!,
    studio_slug: DEMO_STUDIO_SLUG,
    logo_url: DEMO_STUDIO.logoUrl!,
};

export const DEMO_PHOTO_EVENTS: DemoPublicEvent[] = [
    {
        id: 'demo-ev-wedding',
        isDemo: true,
        photographer_id: DEMO_STUDIO.id,
        title: 'Wanjiku & Otieno Garden Wedding',
        event_type: 'wedding',
        description: 'Sample interactive wedding gallery with albums — try selecting multiple photos to see bundle discounts and demo unlock!',
        event_date: '2026-12-06',
        venue: 'Karen Gardens, Nairobi',
        slug: 'demo-african-wedding',
        visibility: 'public',
        price_per_photo: 100,
        bundle_size: 4,
        bundle_price: 300,
        full_album_price: 500,
        cover_photo_url: '/showcase/photos/african-wedding.jpg',
        photo_photographers: DEMO_PH,
        photos: [
            { id: 'demo-w-1', event_id: 'demo-ev-wedding', album: 'Garden Ceremony', caption: 'Golden Hour Couple Portrait', preview_url: '/showcase/photos/african-wedding.jpg', thumb_url: '/showcase/photos/african-wedding.jpg' },
            { id: 'demo-w-2', event_id: 'demo-ev-wedding', album: 'Garden Ceremony', caption: 'Bridal Bouquet & Vows', preview_url: '/showcase/photos/african-wedding.jpg', thumb_url: '/showcase/photos/african-wedding.jpg' },
            { id: 'demo-w-3', event_id: 'demo-ev-wedding', album: 'Bridal Portraits', caption: 'Sunlit Walkway Portrait', preview_url: '/showcase/photos/african-wedding.jpg', thumb_url: '/showcase/photos/african-wedding.jpg' },
            { id: 'demo-w-4', event_id: 'demo-ev-wedding', album: 'Bridal Portraits', caption: 'First Dance Smile', preview_url: '/showcase/photos/african-wedding.jpg', thumb_url: '/showcase/photos/african-wedding.jpg' },
            { id: 'demo-w-5', event_id: 'demo-ev-wedding', album: 'Reception', caption: 'Family Toast & Celebration', preview_url: '/showcase/photos/african-wedding.jpg', thumb_url: '/showcase/photos/african-wedding.jpg' },
            { id: 'demo-w-6', event_id: 'demo-ev-wedding', album: 'Reception', caption: 'Evening Garden Portraits', preview_url: '/showcase/photos/african-wedding.jpg', thumb_url: '/showcase/photos/african-wedding.jpg' },
        ],
    },
    {
        id: 'demo-ev-graduation',
        isDemo: true,
        photographer_id: DEMO_STUDIO.id,
        title: 'Class of 2026 University Graduation',
        event_type: 'graduation',
        description: 'Sample graduation gallery grouped by album — filter by Cap Toss, Family Portraits, or Stage Awards.',
        event_date: '2026-12-04',
        venue: 'Main Campus Lawn, Nairobi',
        slug: 'demo-african-graduation',
        visibility: 'public',
        price_per_photo: 100,
        bundle_size: 4,
        bundle_price: 300,
        full_album_price: 500,
        cover_photo_url: '/showcase/photos/african-graduation.jpg',
        photo_photographers: DEMO_PH,
        photos: [
            { id: 'demo-g-1', event_id: 'demo-ev-graduation', album: 'Cap Toss', caption: 'Class of 2026 Cap Toss', preview_url: '/showcase/photos/african-graduation.jpg', thumb_url: '/showcase/photos/african-graduation.jpg' },
            { id: 'demo-g-2', event_id: 'demo-ev-graduation', album: 'Cap Toss', caption: 'Joyful Graduates Group', preview_url: '/showcase/photos/african-graduation.jpg', thumb_url: '/showcase/photos/african-graduation.jpg' },
            { id: 'demo-g-3', event_id: 'demo-ev-graduation', album: 'Family Portraits', caption: 'Proud Parents & Graduate', preview_url: '/showcase/photos/african-graduation.jpg', thumb_url: '/showcase/photos/african-graduation.jpg' },
            { id: 'demo-g-4', event_id: 'demo-ev-graduation', album: 'Family Portraits', caption: 'Campus Lawn Memories', preview_url: '/showcase/photos/african-graduation.jpg', thumb_url: '/showcase/photos/african-graduation.jpg' },
            { id: 'demo-g-5', event_id: 'demo-ev-graduation', album: 'Stage Awards', caption: 'Honors Roll Ceremony', preview_url: '/showcase/photos/african-graduation.jpg', thumb_url: '/showcase/photos/african-graduation.jpg' },
            { id: 'demo-g-6', event_id: 'demo-ev-graduation', album: 'Stage Awards', caption: 'Degree Conferral Moment', preview_url: '/showcase/photos/african-graduation.jpg', thumb_url: '/showcase/photos/african-graduation.jpg' },
        ],
    },
    {
        id: 'demo-ev-beach',
        isDemo: true,
        photographer_id: DEMO_STUDIO.id,
        title: 'Diani Beach Holiday & Sunset Shoot',
        event_type: 'holiday',
        description: 'Sample coastal holiday gallery — browse Sunset Beach, Family Moments & Ocean Portraits.',
        event_date: '2026-12-01',
        venue: 'Diani Beach, Kwale',
        slug: 'demo-african-beach-holiday',
        visibility: 'public',
        price_per_photo: 150,
        bundle_size: 4,
        bundle_price: 450,
        full_album_price: 700,
        cover_photo_url: '/showcase/photos/african-beach-holiday.jpg',
        photo_photographers: DEMO_PH,
        photos: [
            { id: 'demo-b-1', event_id: 'demo-ev-beach', album: 'Sunset Beach', caption: 'Golden Hour Shoreline Walk', preview_url: '/showcase/photos/african-beach-holiday.jpg', thumb_url: '/showcase/photos/african-beach-holiday.jpg' },
            { id: 'demo-b-2', event_id: 'demo-ev-beach', album: 'Sunset Beach', caption: 'Indian Ocean Dhow Sunset', preview_url: '/showcase/photos/african-beach-holiday.jpg', thumb_url: '/showcase/photos/african-beach-holiday.jpg' },
            { id: 'demo-b-3', event_id: 'demo-ev-beach', album: 'Family Moments', caption: 'Holiday Laughter on White Sand', preview_url: '/showcase/photos/african-beach-holiday.jpg', thumb_url: '/showcase/photos/african-beach-holiday.jpg' },
            { id: 'demo-b-4', event_id: 'demo-ev-beach', album: 'Family Moments', caption: 'Palm Grove Group Portrait', preview_url: '/showcase/photos/african-beach-holiday.jpg', thumb_url: '/showcase/photos/african-beach-holiday.jpg' },
            { id: 'demo-b-5', event_id: 'demo-ev-beach', album: 'Ocean Portraits', caption: 'Turquoise Waves Portrait', preview_url: '/showcase/photos/african-beach-holiday.jpg', thumb_url: '/showcase/photos/african-beach-holiday.jpg' },
            { id: 'demo-b-6', event_id: 'demo-ev-beach', album: 'Ocean Portraits', caption: 'Twilight Beach Silhouette', preview_url: '/showcase/photos/african-beach-holiday.jpg', thumb_url: '/showcase/photos/african-beach-holiday.jpg' },
        ],
    },
];

export const findDemoEventBySlug = (slug: string): DemoPublicEvent | undefined =>
    DEMO_PHOTO_EVENTS.find(e => e.slug === slug);
