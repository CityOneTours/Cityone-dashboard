import React from 'react';
import { SearchCheck } from 'lucide-react';
import CrudPage from '../components/CrudPage';

export default function Seo() {
  const fields = [
    { name: 'name', label: 'Page name', type: 'text', required: true, readOnly: true },
    { name: 'slug', label: 'URL', type: 'text', readOnly: true },
    { name: 'metaTitle', label: 'Meta title', type: 'text', required: true, span: 2, help: 'Keep under 60 characters.' },
    { name: 'metaDescription', label: 'Meta description', type: 'textarea', required: true, span: 2, help: 'Keep under 160 characters.' },
    { name: 'keywords', label: 'Keywords', type: 'text', span: 2, help: 'Comma separated.' },
    { name: 'sitemap', label: 'Include in sitemap', type: 'toggle' },
    { name: 'noindex', label: 'Hide from search engines', type: 'toggle', onLabel: 'Hidden (noindex)', offLabel: 'Indexable' },
  ];
  return (
    <CrudPage
      title="SEO settings" subtitle="Meta titles, descriptions and sitemap control for every page." icon={SearchCheck} coll="seoPages" itemName="page" canAdd={false}
      fields={fields} searchKeys={['name', 'slug', 'metaTitle']}
      columns={[
        { key: 'name', label: 'Page', render: (r) => <strong>{r.name}</strong>, sub: (r) => r.slug },
        { key: 'metaTitle', label: 'Meta title' },
        { key: 'metaDescription', label: 'Meta description', className: 'truncate' },
        { key: 'sitemap', label: 'Sitemap', type: 'toggle' },
        { key: 'noindex', label: 'Hidden', type: 'toggle' },
      ]}
    />
  );
}
