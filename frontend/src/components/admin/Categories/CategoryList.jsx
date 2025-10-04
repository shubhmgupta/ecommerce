import React, { useState, useMemo } from 'react';
import Button from '../../UI/Button';
import Input from '../../UI/Input';
import LoadingSpinner from '../../common/LoadingSpinner';
import toast from 'react-hot-toast';

const CategoryList = ({ 
  categories = [], 
  onEdit, 
  onDelete, 
  loading = false, 
  error = null,
  searchQuery = '',
  setSearchQuery
}) => {
  const [expandedCategories, setExpandedCategories] = useState(new Set());

  // If categories is already a tree (array of root nodes), use as is
  const isTree = Array.isArray(categories) && categories.length > 0 && Array.isArray(categories[0]?.children);
  const categoryTree = isTree ? categories : (() => {
    // fallback: build tree from flat list
    const buildCategoryTree = (categories, parentId = null) => {
      if (!Array.isArray(categories)) return [];
      return categories
        .filter(category => {
          if (!category || typeof category !== 'object') return false;
          const catParentId = category.hasOwnProperty('parent_id') ? category.parent_id : null;
          return catParentId === parentId;
        })
        .map(category => ({
          ...category,
          children: buildCategoryTree(categories, category.category_id)
        }));
    };
    return buildCategoryTree(categories || []);
  })();

  const toggleCategory = (categoryId) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(categoryId)) {
      newExpanded.delete(categoryId);
    } else {
      newExpanded.add(categoryId);
    }
    setExpandedCategories(newExpanded);
  };

  const handleDeleteClick = (category) => {
    // pass the whole category object so parent can show confirm dialog and access name/flags
    onDelete(category);
  };

  // Recursive component to render category hierarchy
  // Helper to highlight search matches
  const highlight = (text) => {
    if (!searchQuery) return text;
    const q = searchQuery.trim();
    if (!q) return text;
    const regex = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    return String(text).split(regex).map((part, i) => (
      regex.test(part)
        ? <mark key={`cat-mark-${i}-${String(part)}`} className="bg-yellow-200 px-0.5 rounded">{part}</mark>
        : <span key={`cat-text-${i}-${String(part)}`}>{part}</span>
    ));
  };

  const CategoryTreeNode = ({ category, level = 0 }) => {
    const hasChildren = category.children && category.children.length > 0;
    const isExpanded = expandedCategories.has(category.category_id);

    return (
      <>
        <tr className="border-b border-gray-200 hover:bg-gray-50">
          <td className="px-6 py-4 whitespace-nowrap">
            <div className="flex items-center" style={{ paddingLeft: `${level * 24}px` }}>
              {hasChildren && (
                <button
                  onClick={() => toggleCategory(category.category_id)}
                  className="mr-2 text-gray-500 hover:text-gray-700 focus:outline-none"
                >
                  {isExpanded ? '▼' : '►'}
                </button>
              )}
              {!hasChildren && <span className="mr-6"></span>}
              <div className="flex items-center">
                {category.image && (
                  <img 
                    src={category.image}
                    alt={category.name}
                    className="w-10 h-10 object-cover rounded-md mr-3"
                  />
                )}
                <span className="text-sm font-medium text-gray-900">{highlight(category.name)}</span>
              </div>
            </div>
          </td>
          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
            {highlight(category.slug)}
          </td>
          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
            {category.parent_id ? 'Subcategory' : '—'}
          </td>
          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
            <div className="flex items-center justify-end space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onEdit(category)}
                className="mr-2"
              >
                Edit
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => handleDeleteClick(category)}
              >
                Delete
              </Button>
            </div>
          </td>
        </tr>
        {hasChildren && isExpanded && category.children.map(child => (
          <CategoryTreeNode 
            key={child.category_id} 
            category={child} 
            level={level + 1}
          />
        ))}
      </>
    );
  };

  // When searchQuery is present, produce a flat list of matching categories (and their ancestors)
  const getSearchResults = () => {
    if (!searchQuery || !searchQuery.trim()) return null
    const q = searchQuery.trim().toLowerCase()
    // Build map by id for quick lookup and parent chain retrieval
    const flat = Array.isArray(categories) ? categories : []
    const byId = {}
    flat.forEach(c => { byId[c.category_id] = c })

    const matches = []
    flat.forEach(c => {
      if ((c.name || '').toLowerCase().includes(q) || (c.slug || '').toLowerCase().includes(q)) {
        // collect this category plus its ancestor chain
        const chain = []
        let cur = c
        while (cur) {
          chain.unshift(cur)
          if (!cur.parent_id) break
          cur = byId[cur.parent_id]
        }
        // push chain entries with level information
        chain.forEach((node, idx) => {
          matches.push({ node, level: idx })
        })
      }
    })

    // deduplicate while keeping order: use seen id set
    const out = []
    const seen = new Set()
    matches.forEach(({ node, level }) => {
      if (!seen.has(node.category_id)) {
        seen.add(node.category_id)
        out.push({ ...node, _search_level: level })
      }
    })
    return out
  }

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="flex justify-center items-center py-12">
          <LoadingSpinner size="large" text="Loading categories..." />
        </div>
      </div>
    );
  }

  if (error) {
   toast.error(`Error loading categories: ${error}`);
  }

  return (
    <>
      <div className="bg-white rounded-lg shadow overflow-hidden">
      <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between border-b py-4'>
        <div className="px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-900">Categories</h2>
          <p className="mt-1 text-sm text-gray-600">
            Manage your product categories and subcategories
          </p>
        </div>
        <div className="w-full sm:w-90 px-6 py-4">
          <Input
            placeholder="Search categories by name or slug"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>
              
        {(() => {
          const results = getSearchResults()
          if (results && results.length >= 0) {
            if (results.length === 0) return (
              <div className="p-6 text-center text-gray-500">No categories match "{searchQuery}"</div>
            )
            return (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Slug</th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Parent Category</th>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {results.map(cat => (
                      <tr key={cat.category_id} className="border-b border-gray-200 hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center" style={{ paddingLeft: `${(cat._search_level || 0) * 24}px` }}>
                            <div className="flex items-center">
                              {cat.image && <img src={cat.image} alt={cat.name} className="w-10 h-10 object-cover rounded-md mr-3" />}
                              <span className="text-sm font-medium text-gray-900">{highlight(cat.name)}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{highlight(cat.slug)}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{cat.parent_id ? 'Subcategory' : '—'}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                          <div className="flex items-center justify-end space-x-2">
                            <Button variant="outline" size="sm" onClick={() => onEdit(cat)}>Edit</Button>
                            <Button variant="danger" size="sm" onClick={() => handleDeleteClick(cat)}>Delete</Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          }

          // default tree rendering when no search
          if (categories.length === 0) {
            return (
              <div className="p-6 text-center text-gray-500">No categories found. Create your first category to get started.</div>
            )
          }
          return (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Slug</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Parent Category</th>
                    <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {categoryTree.map(category => (
                    <CategoryTreeNode key={category.category_id} category={category} />
                  ))}

                </tbody>
              </table>
            </div>
          )
        })()}
      </div>

      {/* ConfirmDialog moved to parent component */}
      
    </>
  );
};

export default CategoryList;
