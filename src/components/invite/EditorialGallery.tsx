"use client";

import Image from "next/image";
import { useState } from "react";
import type { GalleryPhotoRecord } from "@/lib/types";
import { LightboxModal } from "./LightboxModal";

interface EditorialGalleryProps {
  photos: GalleryPhotoRecord[];
}

export function EditorialGallery({ photos }: EditorialGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  if (photos.length === 0) return null;

  return (
    <section aria-label="Galeri foto" className="border-t border-hairline py-14">
      <h2 className="font-serif text-[30px] leading-tight font-medium text-ink">
        Galeri
      </h2>
      <p className="mt-2 text-sm text-stone">
        Ketuk foto untuk melihat layar penuh dan memperbesar detail.
      </p>

      <div className="mt-8 grid grid-cols-2 gap-3">
        {photos.map((photo, index) => {
          const isLandscape = photo.aspect_ratio === "4:3";
          return (
            <button
              key={photo.id}
              type="button"
              onClick={() => setSelectedIndex(index)}
              className={`group relative overflow-hidden rounded-md border border-hairline bg-ivory text-left cursor-pointer ${
                isLandscape ? "col-span-2 aspect-[4/3]" : "aspect-[3/4]"
              }`}
              aria-label={photo.caption ?? `Buka foto ${index + 1}`}
            >
              <Image
                src={photo.image_url}
                alt={photo.caption ?? `Foto ${index + 1}`}
                fill
                loading="lazy"
                sizes={isLandscape ? "(max-width: 480px) 100vw, 480px" : "(max-width: 480px) 50vw, 240px"}
                placeholder={photo.blur_data_url ? "blur" : "empty"}
                blurDataURL={photo.blur_data_url ?? undefined}
                className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
              />
            </button>
          );
        })}
      </div>

      <LightboxModal
        photos={photos}
        index={selectedIndex}
        onClose={() => setSelectedIndex(null)}
        onChangeIndex={setSelectedIndex}
      />
    </section>
  );
}
