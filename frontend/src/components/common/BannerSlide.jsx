import React from 'react'

export default function BannerSlide({ banner }){
  // banner expected shape: { id, image_url|image, title, subtitle, link|buttonLink, show_title, show_subtitle, buttonText }
  const imageSrc = banner.image_url || banner.image || banner.imageUrl || banner.src
  const href = banner.link || banner.buttonLink || banner.url || '#'

  return (
    <div className="w-full h-full flex-shrink-0 relative">
      <img
        src={imageSrc}
        alt={banner.title || 'banner'}
        className="w-full h-full object-cover"
        loading="lazy"
        decoding="async"
      />
      <div className="absolute inset-0 bg-black bg-opacity-40 flex items-center justify-center">
        <div className="text-center text-white px-4">
          {banner.show_title !== false && (
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2">{banner.title}</h2>
          )}
          {banner.show_subtitle !== false && (
            <p className="text-sm sm:text-base lg:text-lg mb-4 opacity-90">{banner.subtitle}</p>
          )}
          {banner.buttonText && (
            <a href={href} className="inline-block px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition-colors duration-300">{banner.buttonText}</a>
          )}
        </div>
      </div>
    </div>
  )
}
