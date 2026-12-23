import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EntityDirectory } from '../EntityDirectory';

const auditors = [
  { id: 1, name: 'Alpha Audit', description: 'Smart contract reviews' },
  { id: 2, name: 'Beta Security', description: 'Protocol assurance' },
];

describe('EntityDirectory', () => {
  it('filters items by the supplied search text and shows an empty state', () => {
    render(
      <EntityDirectory
        title="Auditors"
        description="Browse auditors"
        itemName="auditors"
        items={auditors}
        loading={false}
        error={null}
        getKey={(auditor) => auditor.id}
        getSearchText={(auditor) => `${auditor.name} ${auditor.description}`}
        renderItem={(auditor) => <span>{auditor.name}</span>}
      />,
    );

    expect(screen.getByText('Alpha Audit')).toBeInTheDocument();
    expect(screen.getByText('Beta Security')).toBeInTheDocument();

    fireEvent.change(screen.getByRole('textbox', { name: 'Search auditors' }), { target: { value: 'SMART CONTRACT' } });
    expect(screen.getByText('Alpha Audit')).toBeInTheDocument();
    expect(screen.queryByText('Beta Security')).not.toBeInTheDocument();
    expect(screen.getByText('1 of 2 auditors')).toBeInTheDocument();

    fireEvent.change(screen.getByRole('textbox', { name: 'Search auditors' }), { target: { value: 'missing' } });
    expect(screen.getByText('No auditors match your search.')).toBeInTheDocument();
  });
});
