import React from 'react'

const ProductCardSkeleton = () => (
  <div className="bg-white rounded-xl shadow-md overflow-hidden border border-gray-100 flex flex-col h-full">
    <div className="relative overflow-hidden aspect-square">
      <div className="w-full h-full bg-gray-200 animate-pulse"></div>
      <div className="absolute top-3 left-3 bg-gray-300 animate-pulse rounded-full w-16 h-6"></div>
      <div className="absolute top-3 right-3 bg-gray-300 animate-pulse rounded-full w-10 h-10"></div>
      <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="w-2 h-2 rounded-full bg-gray-300 animate-pulse"></div>
        ))}
      </div>
    </div>
    <div className="p-3 sm:p-4 flex flex-col h-full">
      <div className="h-4 bg-gray-200 rounded w-3/4 mb-2 animate-pulse"></div>
      <div className="flex items-center mb-2">
        <div className="flex items-center gap-1">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="w-3 h-3 bg-gray-200 rounded animate-pulse"></div>
          ))}
        </div>
        <div className="h-3 bg-gray-200 rounded w-20 ml-2 animate-pulse"></div>
      </div>
      <div className="space-y-1 mb-3 flex-grow">
        <div className="h-3 bg-gray-200 rounded w-full animate-pulse"></div>
        <div className="h-3 bg-gray-200 rounded w-2/3 animate-pulse"></div>
      </div>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-end gap-2">
          <div className="h-5 bg-gray-200 rounded w-16 animate-pulse"></div>
          <div className="h-4 bg-gray-200 rounded w-12 animate-pulse"></div>
        </div>
        <div className="h-6 bg-gray-200 rounded-full w-16 animate-pulse"></div>
      </div>
      <div className="space-y-2 mt-auto">
        <div className="h-10 bg-gray-200 rounded-lg w-full animate-pulse"></div>
        <div className="h-10 bg-gray-200 rounded-lg w-full animate-pulse"></div>
      </div>
    </div>
  </div>
)

export default ProductCardSkeleton
