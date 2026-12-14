import { useState } from 'react';
import { BedSingle, MapPin, Sofa, X } from 'lucide-react';

const GALLERY_SECTIONS = [
  {
    title: 'The Living Room',
    subtitle: 'Bright open-plan lounge, dining area for 6, and kitchen breakfast bar',
    icon: Sofa,
    photos: [
      { src: '/images/living-room-1.jpg', alt: 'Living room, breakfast bar, and dining area' },
      { src: '/images/living-room-2.jpg', alt: 'Living room sofa, dining table, and kitchen' },
    ],
  },
  {
    title: 'Bedroom 2 (Twin)',
    subtitle: 'Two single beds with bedside table and natural light',
    icon: BedSingle,
    photos: [{ src: '/images/bedroom-2.jpg', alt: 'Bedroom 2 with two twin beds' }],
  },
  {
    title: 'Bedroom 3 (Twin)',
    subtitle: 'Two single beds separated by a central shelving divider',
    icon: BedSingle,
    photos: [{ src: '/images/bedroom-3.jpg', alt: 'Bedroom 3 with two twin beds and divider' }],
  },
];

export default function AccommodationPage() {
  const [lightbox, setLightbox] = useState(null); // { src, alt }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Intro */}
      <div className="bg-villa-surface rounded-2xl border border-villa-border shadow-sm p-5 sm:p-6 space-y-3">
        <h2 className="text-lg sm:text-xl font-bold text-villa-ink">About the Accommodation</h2>
        <p className="text-sm text-villa-muted leading-relaxed">
          A bright, modern 3-bedroom apartment on the 3rd floor (with lift access) right in the heart of Girona. It features two bathrooms (one en-suite and one shared with a bathtub), a spacious open-plan living and dining room, a fully equipped kitchen, Wi-Fi, and private parking in the building. Located just 100 metres from the Pont de Pedra and River Onyar, it’s an easy stroll into the Barri Vell old town, restaurants, and the Cathedral, and about a 10-minute walk from Girona train station.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          {['3rd Floor + Lift', '2 Bathrooms', 'Full Kitchen & Wi-Fi', 'Private Parking', '100m to Pont de Pedra'].map((tag) => (
            <span
              key={tag}
              className="px-2.5 py-1 rounded-full text-xs font-medium bg-villa-subtle text-villa-ink border border-villa-border"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Location Map */}
      <div className="bg-villa-surface rounded-2xl border border-villa-border shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-villa-border flex items-center gap-2">
          <MapPin className="w-4 h-4 text-maroon-600 shrink-0" aria-hidden="true" />
          <div>
            <h3 className="text-base font-semibold text-villa-ink">Location</h3>
            <p className="text-xs text-villa-muted">
              Right by Museu del Cinema &amp; Pont de les Peixateries Velles, ~10 min walk from Girona station.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setLightbox({ src: '/images/map.jpg', alt: 'Apartment location map in Girona' })}
          className="block w-full text-left cursor-zoom-in focus:outline-none"
        >
          <img
            src="/images/map.jpg"
            alt="Apartment location map in Girona"
            className="w-full max-h-[420px] object-cover"
          />
        </button>
      </div>

      {/* Rooms & Living Space */}
      <div className="space-y-4">
        {GALLERY_SECTIONS.map((section) => {
          const Icon = section.icon;
          const twoCol = section.photos.length > 1;
          return (
            <div
              key={section.title}
              className="bg-villa-surface rounded-2xl border border-villa-border shadow-sm overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-villa-border flex items-center gap-2.5">
                <Icon className="w-4 h-4 text-maroon-600 shrink-0" aria-hidden="true" />
                <div>
                  <h3 className="text-base font-semibold text-villa-ink">{section.title}</h3>
                  <p className="text-xs text-villa-muted">{section.subtitle}</p>
                </div>
              </div>
              <div className={`p-4 grid gap-3 ${twoCol ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
                {section.photos.map((photo) => (
                  <button
                    key={photo.src}
                    type="button"
                    onClick={() => setLightbox(photo)}
                    className="block w-full overflow-hidden rounded-xl border border-villa-border cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-maroon-600"
                  >
                    <img
                      src={photo.src}
                      alt={photo.alt}
                      className="w-full h-64 sm:h-80 object-cover hover:scale-[1.02] transition-transform duration-200"
                    />
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="Close photo"
            className="fixed top-4 right-4 inline-flex items-center justify-center min-w-11 min-h-11 rounded-xl bg-white/90 text-villa-ink hover:bg-white cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          <img
            src={lightbox.src}
            alt={lightbox.alt}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88dvh] rounded-2xl shadow-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
