import React from 'react'
import Button from '../../common/Button'

export default function BannerList({ banners = [], onEdit, onDelete }){
  return (
    <div className="bg-white rounded shadow p-4 overflow-x-auto">
      {banners.length === 0 ? (
        <div>No banners yet</div>
      ) : (
        <table className="w-full text-left table-auto">
          <thead>
            <tr>
              <th className="p-2">#</th>
              
              <th className="p-2">Title</th>
              <th className="p-2">Subtitle</th>
              <th className="p-2">Image</th>
              <th className="p-2">Link</th>
              <th className="p-2">Show Title</th>
              <th className="p-2">Show Subtitle</th>
              <th className="p-2">Show Button</th>
              <th className="p-2">Button Text</th>
              <th className="p-2">Active</th>
              <th className="p-2">Sort</th>
              
              <th className="p-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {banners.map((b, i) => (
              <tr key={b.id} className="border-t align-top">
                <td className="p-2 align-top">{i+1}</td>
                
                <td className="p-2 align-top">{b.title}</td>
                <td className="p-2 align-top">{b.subtitle}</td>
                <td className="p-2 align-top">
                  {b.image_url || b.image || b.imageUrl ? (
                    <img src={b.image_url || b.image || b.imageUrl} alt={b.title} className="h-12 object-cover rounded" />
                  ) : (
                    <span className="text-sm text-gray-500">No image</span>
                  )}
                </td>
                <td className="p-2 align-top"><a href={b.link || b.url || '#'} className="text-blue-600 underline">{b.link || b.url || '-'}</a></td>
                <td className="p-2 align-top">{b.show_title ? 'Yes' : 'No'}</td>
                <td className="p-2 align-top">{b.show_subtitle ? 'Yes' : 'No'}</td>
                <td className="p-2 align-top">{b.show_button ? 'Yes' : 'No'}</td>
                <td className="p-2 align-top">{b.button_text || b.buttonText || '-'}</td>
                <td className="p-2 align-top">{b.is_active ? 'Yes' : 'No'}</td>
                <td className="p-2 align-top">{typeof b.sort_order !== 'undefined' ? b.sort_order : '-'}</td>
                
                <td className="p-2 align-top">
                  <Button variant="primary" size="sm" onClick={() => onEdit(b)} className="mr-2">Edit</Button>
                  <Button variant="danger" size="sm" onClick={() => onDelete(b)}>Delete</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
