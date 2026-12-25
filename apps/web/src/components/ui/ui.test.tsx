import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Button, IconButton } from './button';
import { Badge, Banner, EmptyState, ErrorState } from './feedback';
import { Input, Select } from './field';
import { Menu, MenuItem } from './menu';
import { SegmentedControl } from './segmented-control';
import { Sheet } from './sheet';
import { ToastProvider, useToast } from './toast';

describe('Button', () => {
  it('fires onClick and defaults to type="button"', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Salvar</Button>);
    const button = screen.getByRole('button', { name: 'Salvar' });
    expect(button).toHaveAttribute('type', 'button');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('blocks clicks and announces busy while loading', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Salvando
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Salvando' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('gives icon-only buttons an accessible name', () => {
    render(<IconButton icon="trash" label="Excluir tema" />);
    expect(screen.getByRole('button', { name: 'Excluir tema' })).toBeInTheDocument();
  });
});

describe('fields', () => {
  it('links the label, hint and error to the control', () => {
    const { rerender } = render(<Input label="Título" hint="Seja específico" />);
    const input = screen.getByLabelText('Título');
    expect(input).toHaveAccessibleDescription('Seja específico');
    expect(input).not.toHaveAttribute('aria-invalid');

    rerender(<Input label="Título" hint="Seja específico" error="Informe um título" />);
    expect(screen.getByLabelText('Título')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Título')).toHaveAccessibleDescription('Informe um título');
    expect(screen.getByRole('alert')).toHaveTextContent('Informe um título');
  });

  it('renders a labelled select', async () => {
    const onChange = vi.fn();
    render(
      <Select label="Opção" defaultValue="LOW" onChange={onChange}>
        <option value="LOW">Baixa</option>
        <option value="HIGH">Alta</option>
      </Select>,
    );
    await userEvent.selectOptions(screen.getByLabelText('Opção'), 'HIGH');
    expect(onChange).toHaveBeenCalled();
  });
});

describe('feedback', () => {
  it('renders empty and error states with their actions', async () => {
    const onRetry = vi.fn();
    render(
      <>
        <EmptyState
          icon="book"
          title="Nenhum registro"
          description="Crie o primeiro."
          action={<button>Novo registro</button>}
        />
        <ErrorState message="Sem conexão" onRetry={onRetry} />
      </>,
    );
    expect(screen.getByRole('heading', { name: 'Nenhum registro' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Sem conexão');
    await userEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('renders badges and banners', () => {
    render(
      <>
        <Badge tone="red">Novo</Badge>
        <Banner tone="warning" title="Sem conexão com a IA" actions={<button>Tentar</button>}>
          Limite atingido
        </Banner>
      </>,
    );
    expect(screen.getByText('Novo')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Sem conexão com a IA');
  });
});

describe('SegmentedControl', () => {
  function Example() {
    const [value, setValue] = useState<'list' | 'grid'>('list');
    return (
      <SegmentedControl
        label="Visualização"
        value={value}
        onChange={setValue}
        options={[
          { value: 'list', label: 'Lista' },
          { value: 'grid', label: 'Grade' },
        ]}
      />
    );
  }

  it('behaves as a radio group with arrow-key navigation', async () => {
    render(<Example />);
    expect(screen.getByRole('radiogroup', { name: 'Visualização' })).toBeInTheDocument();
    const list = screen.getByRole('radio', { name: 'Lista' });
    expect(list).toBeChecked();

    await userEvent.click(screen.getByRole('radio', { name: 'Grade' }));
    expect(screen.getByRole('radio', { name: 'Grade' })).toBeChecked();

    screen.getByRole('radio', { name: 'Grade' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Lista' })).toBeChecked();
    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('radio', { name: 'Grade' })).toBeChecked();
  });
});

describe('Sheet', () => {
  function Example() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>Abrir</button>
        <Sheet
          open={open}
          onClose={() => setOpen(false)}
          title="Novo registro"
          description="Preencha os campos"
          footer={<button>Salvar</button>}
        >
          <input aria-label="Título" />
        </Sheet>
      </>
    );
  }

  it('opens as a labelled modal dialog and moves focus inside', async () => {
    render(<Example />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Abrir' }));

    const dialog = screen.getByRole('dialog', { name: 'Novo registro' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription('Preencha os campos');
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
  });

  it('traps focus, closes on Escape and restores focus to the trigger', async () => {
    render(<Example />);
    const trigger = screen.getByRole('button', { name: 'Abrir' });
    await userEvent.click(trigger);
    const dialog = screen.getByRole('dialog');

    for (let i = 0; i < 6; i += 1) {
      await userEvent.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
    await userEvent.tab({ shift: true });
    expect(dialog).toContainElement(document.activeElement as HTMLElement);

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it('closes from the close button', async () => {
    render(<Example />);
    await userEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('closes from the backdrop, but not with the second half of the double tap that opened it', () => {
    const onClose = vi.fn();
    render(
      <Sheet open onClose={onClose} title="Novo registro">
        <input aria-label="Título" />
      </Sheet>,
    );
    const backdrop = screen.getByRole('dialog').previousElementSibling!;
    fireEvent.click(backdrop, { detail: 2 });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(backdrop, { detail: 1 });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('toasts', () => {
  function Trigger() {
    const toast = useToast();
    return (
      <>
        <button onClick={() => toast.success('Registro criado')}>ok</button>
        <button onClick={() => toast.error('Falhou')}>erro</button>
      </>
    );
  }

  it('announces messages and removes them after a while', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'ok' }));
    await user.click(screen.getByRole('button', { name: 'erro' }));
    expect(screen.getByRole('status')).toHaveTextContent('Registro criado');
    expect(screen.getByRole('alert')).toHaveTextContent('Falhou');

    act(() => vi.advanceTimersByTime(7000));
    await waitFor(() => expect(screen.queryByText('Falhou')).not.toBeInTheDocument());
    expect(screen.queryByText('Registro criado')).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it('requires the provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Trigger />)).toThrow('useToast must be used inside <ToastProvider>');
    spy.mockRestore();
  });
});

describe('Menu', () => {
  // jsdom has no layout, and the menu skips the items that are not on screen.
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body);
  });
  afterEach(() => vi.restoreAllMocks());

  const setup = async () => {
    render(
      <Menu label="Mais ações">
        {(close) => (
          <>
            <MenuItem onSelect={close}>Editar</MenuItem>
            <MenuItem disabled onSelect={close}>
              Subir
            </MenuItem>
            <MenuItem onSelect={close}>Apagar</MenuItem>
          </>
        )}
      </Menu>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Mais ações' }));
  };

  it('skips disabled items with the arrows', async () => {
    await setup();
    expect(screen.getByRole('menuitem', { name: 'Editar' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Apagar' })).toHaveFocus();
  });

  it('scrolls the menu, and nothing else, into view when it opens', async () => {
    const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView');
    await setup();
    expect(scrollIntoView.mock.contexts).toEqual([screen.getByRole('menu')]);
  });

  it.each(['{Escape}', '{Enter}'])('returns focus to the trigger on %s', async (key) => {
    await setup();
    await userEvent.keyboard(key);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mais ações' })).toHaveFocus();
  });
});
