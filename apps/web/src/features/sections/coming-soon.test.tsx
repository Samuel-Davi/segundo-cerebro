import { render, screen } from '@testing-library/react';
import { ComingSoon } from './coming-soon';

describe('ComingSoon', () => {
  it('shows the section title, what it will do and the "Em breve" seal', () => {
    render(<ComingSoon title="Jardim" description="Guarde links e prints." />);
    expect(screen.getByRole('heading', { name: 'Jardim' })).toBeInTheDocument();
    expect(screen.getByText('Guarde links e prints.')).toBeInTheDocument();
    expect(screen.getByText('Em breve')).toBeInTheDocument();
  });
});
