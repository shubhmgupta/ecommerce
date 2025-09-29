import React, { useState, useEffect, useRef, useMemo } from 'react';
import Modal from '../../common/Modal';
import Input from '../../UI/Input';
import Select from '../../UI/Select';
import Button from '../../UI/Button';
import toast from 'react-hot-toast';

const CategoryForm = ({ category, onSave, onCancel, categories = [] }) => {
  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    parent_id: '',
    image: null,
    slugEdited: false
  });
  const [imagePreview, setImagePreview] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (category) {
      setFormData({
        name: category.name || '',
        slug: category.slug || '',
        parent_id: category.parent_id || '',
        image: category.image || null,
        slugEdited: true // Existing categories have slugs that are already set
      });
      
      if (category.image) {
        setImagePreview(category.image);
      }
    } else {
      setFormData({
        name: '',
        slug: '',
        parent_id: '',
        image: null,
        slugEdited: false
      });
      setImagePreview(null);
    }
  }, [category]);

  const generateSlug = (name) => {
    return name
      .toLowerCase()
      .trim()
  .replace(/^[^\w\s-]+/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '');
  };

  const validateSlug = (slug) => {
    const slugRegex = /^[a-z0-9-]+$/;
    return slugRegex.test(slug) && slug.length > 0 && slug.length <= 100;
  };

  const checkSlugUniqueness = (slug) => {
    return !categories.some(cat => 
      cat.slug === slug && (!category || cat.category_id !== category.category_id)
    );
  };

  const buildCategoryOptions = (categoriesArr, parentId = null, level = 0) => {
    const options = [];
    categoriesArr
      .filter(c => c.parent_id === parentId)
      .forEach(c => {
        const indent = '  '.repeat(level);
        options.push({ value: c.category_id, label: `${indent}${c.name}` });
        options.push(...buildCategoryOptions(categoriesArr, c.category_id, level + 1));
      });
    return options;
  };

  const parentCategoryOptions = useMemo(() => {
    return [
      { value: '', label: 'No Parent (Top Level)' },
      ...buildCategoryOptions(categories.filter(cat => cat.category_id !== (category?.category_id || 0)))
    ];
  }, [categories, category]);

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (!file.type.match('image.*')) {
        toast.error('Please select a valid image file');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Please select an image smaller than 5MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        setImagePreview(ev.target.result);
        setFormData(prev => ({ ...prev, image: ev.target.result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = () => {
    setImagePreview(null);
    setFormData(prev => ({
      ...prev,
      image: category && category.image ? 'remove' : null
    }));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validateSlug(formData.slug)) {
      toast.error('Slug must contain only lowercase letters, numbers, and hyphens, and cannot be empty.');
      return;
    }
    if (!checkSlugUniqueness(formData.slug)) {
      toast.error('This slug is already used by another category. Please choose a different slug.');
      return;
    }
    const submitData = { ...formData };
    delete submitData.slugEdited;
    if (formData.image === 'remove') submitData.image = 'remove';
    else if (formData.image && typeof formData.image === 'string' && formData.image.startsWith('data:image')) submitData.image = formData.image;
    else if (category && category.image && !formData.image) submitData.image = category.image;
    else if (!formData.image) submitData.image = null;
    onSave(submitData);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (name === 'name' && !formData.slugEdited) setFormData(prev => ({ ...prev, slug: generateSlug(value) }));
    if (name === 'slug') setFormData(prev => ({ ...prev, slugEdited: true }));
  };

  return (
    <Modal title={category ? 'Edit Category' : 'Add Category'} onClose={onCancel} size="large" isOpen={true} showFooter={false}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <Input label="Category Name" name="name" value={formData.name} onChange={handleChange} required />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Slug <span className="text-xs text-gray-500">(auto-generated from name, editable)</span></label>
              <input type="text" name="slug" value={formData.slug} onChange={handleChange} className={`w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 ${formData.slug && !validateSlug(formData.slug) ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : formData.slug && !checkSlugUniqueness(formData.slug) ? 'border-yellow-300 focus:ring-yellow-500 focus:border-yellow-500' : 'border-gray-300'}`} placeholder="Slug will be generated from name" required />
              {formData.slug && !validateSlug(formData.slug) && <p className="mt-1 text-sm text-red-600">Slug must contain only lowercase letters, numbers, and hyphens</p>}
              {formData.slug && validateSlug(formData.slug) && !checkSlugUniqueness(formData.slug) && <p className="mt-1 text-sm text-yellow-600">This slug is already used by another category</p>}
            </div>
            <Select label="Parent Category" name="parent_id" value={formData.parent_id} onChange={handleChange} options={parentCategoryOptions} />
          </div>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Category Image</label>
              {imagePreview ? (
                <div className="relative">
                  <img src={imagePreview} alt="Category preview" className="w-full h-48 object-cover rounded-md border border-gray-300" />
                  <button type="button" onClick={handleRemoveImage} className="absolute top-2 right-2 bg-red-600 text-white p-1 rounded-full hover:bg-red-700"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
                </div>
              ) : (
                <div className="border-2 border-dashed border-gray-300 rounded-md p-6 text-center cursor-pointer hover:border-gray-400 transition-colors" onClick={() => fileInputRef.current?.click()}>
                  <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                  <p className="mt-1 text-sm text-gray-600">Click to upload an image</p>
                  <p className="text-xs text-gray-500">PNG, JPG, GIF up to 5MB</p>
                </div>
              )}
              <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
            </div>
          </div>
        </div>
        <div className="flex justify-end space-x-3 pt-4">
          <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
          <Button type="submit" variant="primary">{category ? 'Update Category' : 'Create Category'}</Button>
        </div>
      </form>
    </Modal>
  );
};

export default CategoryForm;

