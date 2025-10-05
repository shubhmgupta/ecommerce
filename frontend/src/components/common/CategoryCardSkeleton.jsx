import React from 'react'

const CategoryCardSkeleton = () => (
  <div className="group bg-white rounded-xl shadow-sm transition-all duration-300 border border-gray-200 overflow-hidden h-full">
    <div className="relative overflow-hidden aspect-[4/3] bg-gray-100">
      <div className="w-full h-full bg-gray-200 animate-pulse"></div>
      <div className="absolute top-3 right-3 bg-gray-300 rounded-full w-10 h-10 animate-pulse"></div>
      <div className="absolute top-3 left-3 bg-gray-300 rounded-full w-16 h-6 animate-pulse"></div>
    </div>
    <div className="p-4 flex-1 flex flex-col justify-between">
      <div>
        <div className="h-4 bg-gray-200 rounded w-3/4 mb-2 animate-pulse"></div>
        <div className="h-3 bg-gray-200 rounded w-full mb-2 animate-pulse"></div>
      </div>
      <div className="flex items-center justify-between mt-auto">
        <div className="h-3 bg-gray-200 rounded w-24 animate-pulse"></div>
        <div className="w-4 h-4 bg-gray-200 rounded animate-pulse" />
      </div>
    </div>
  </div>
)

export default CategoryCardSkeleton
