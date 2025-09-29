import React from 'react';
import { Link } from 'react-router-dom';

const CategoryCard = ({ category }) => {
  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-all duration-300 border border-gray-100 cursor-pointer h-full">
      <div className="relative overflow-hidden aspect-square">
        <img 
          src={category.image || '/placeholder-category.png'} 
          alt={category.name}
          className="w-full h-full object-cover transition-transform duration-500 hover:scale-110"
        />
        
        {/* Category Name Overlay */}
        <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black to-transparent">
          <Link to={`/category/${category.slug}`}>
            <h3 className="text-white font-semibold text-sm md:text-base underline hover:no-underline">{category.name}</h3>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default CategoryCard;
