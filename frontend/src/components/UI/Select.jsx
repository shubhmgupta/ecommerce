import React from 'react';

export default function Select({ label, name, value, onChange, options = [], required = false, className = '' }) {
  return (
    <div className={`flex flex-col ${className}`}>
      {label && <label className="text-sm font-medium text-gray-700 mb-1">{label}</label>}
      <select
        name={name}
        value={value}
        onChange={onChange}
        required={required}
        className="w-full p-3 border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        {options.map((opt, idx) => {
          const raw = opt.value ?? opt.label ?? String(idx)
          const key = (typeof raw === 'string' || typeof raw === 'number') ? raw : JSON.stringify(raw)
          return <option key={`opt-${idx}-${key}`} value={opt.value}>{opt.label}</option>
        })}
      </select>
    </div>
  );
}
