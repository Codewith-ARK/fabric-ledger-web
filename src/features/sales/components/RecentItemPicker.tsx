import { Select } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { useId, useState } from 'react';

export interface ItemOption { value: string; label: string; }
export function RecentItemPicker({ label, options, disabled, onChoose }: { label: string; options: ItemOption[]; disabled: boolean; onChoose: (id: string) => void ;}) {
  const id = useId();
  const [search, setSearch] = useState('');
  return <div className="recent-item-picker">
    <label htmlFor={id} className="field-label">{label}</label>
    <Select<string | null> id={id} showSearch virtual optionFilterProp="label" aria-label={label}
      searchValue={search} onSearch={setSearch} placeholder="Search by name" options={options}
      suffixIcon={<SearchOutlined />} onSelect={value => { if (value !== null) onChoose(value); setSearch(''); }}
      value={null} disabled={disabled} className="full-width" notFoundContent="No matching items" />
  </div>;
}
