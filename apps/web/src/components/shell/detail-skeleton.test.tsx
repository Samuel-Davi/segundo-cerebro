import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import LearningLoading from '@/app/(app)/aprendizados/[id]/loading';
import ProjectLoading from '@/app/(app)/projetos/[id]/loading';

describe('detail routes while loading', () => {
  it.each([
    ['learning', LearningLoading, 'Carregando aprendizado', 'Aprendizados', '/aprendizados'],
    ['project', ProjectLoading, 'Carregando projeto', 'Projetos', '/projetos'],
  ])('announces the %s and keeps the way back', (_name, Loading, label, back, href) => {
    render(<Loading />);
    expect(screen.getByRole('status', { name: label })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('link', { name: back })).toHaveAttribute('href', href);
  });
});
