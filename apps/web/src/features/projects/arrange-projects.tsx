'use client';

import type { Project } from '@segundo-cerebro/shared';
import { MotionConfig, Reorder, useDragControls } from 'motion/react';
import { useState } from 'react';
import { Icon, IconButton, useToast } from '@/components/ui';
import { errorMessage } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { useReorderProjects } from './api';

/**
 * The list while its order is being changed: drag by the handle, or use the arrows. Each move is
 * saved at once. Pinned projects are a list of their own, because they always come first.
 */
export function ArrangeProjects({
  projects,
  onFailed,
}: {
  projects: Project[];
  onFailed: () => void;
}) {
  const toast = useToast();
  const reorder = useReorderProjects();
  const [order, setOrder] = useState(projects);
  const [announcement, setAnnouncement] = useState('');
  const pinned = order.filter((project) => project.pinned);
  const others = order.filter((project) => !project.pinned);

  const save = async (next: Project[]) => {
    try {
      await reorder.mutateAsync(next.map((project) => project.id));
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível mudar a ordem.'));
      onFailed();
    }
  };

  const move = (group: Project[], index: number, step: 1 | -1) => {
    const [project, neighbour] = [group[index], group[index + step]];
    if (!project || !neighbour) return;
    const next = order.map((item) =>
      item === project ? neighbour : item === neighbour ? project : item,
    );
    setOrder(next);
    setAnnouncement(`${project.name}: posição ${index + step + 1} de ${group.length}`);
    void save(next);
  };

  const list = (group: Project[], label: string, onReorder: (group: Project[]) => void) =>
    group.length > 0 ? (
      <Reorder.Group
        axis="y"
        values={group}
        onReorder={onReorder}
        aria-label={label}
        className="border-t border-rule"
      >
        {group.map((project, index) => (
          <ArrangeRow
            key={project.id}
            project={project}
            isFirst={index === 0}
            isLast={index === group.length - 1}
            onMove={(step) => move(group, index, step)}
            onDropped={() => void save(order)}
          />
        ))}
      </Reorder.Group>
    ) : null;

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex max-w-3xl flex-col gap-6">
        {list(pinned, 'Projetos fixados', (group) => setOrder([...group, ...others]))}
        {list(others, 'Projetos', (group) => setOrder([...pinned, ...group]))}
      </div>
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </MotionConfig>
  );
}

function ArrangeRow({
  project,
  isFirst,
  isLast,
  onMove,
  onDropped,
}: {
  project: Project;
  isFirst: boolean;
  isLast: boolean;
  onMove: (step: 1 | -1) => void;
  onDropped: () => void;
}) {
  const controls = useDragControls();
  const [dragging, setDragging] = useState(false);
  return (
    <Reorder.Item
      value={project}
      // Only the handle drags, so the page still scrolls by touch. The arrows serve the keyboard.
      dragListener={false}
      dragControls={controls}
      tabIndex={undefined}
      onDragStart={() => setDragging(true)}
      onDragEnd={() => {
        setDragging(false);
        onDropped();
      }}
      // The rows making room are layers too; without the z-index they cover the one being dragged.
      className={cn(
        'relative flex items-center gap-1 border-b border-rule bg-canvas py-2',
        dragging && 'z-10! shadow-raised',
      )}
    >
      <span
        aria-hidden="true"
        onPointerDown={(event) => controls.start(event)}
        className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center text-label-secondary select-none active:cursor-grabbing"
      >
        <Icon name="grip" strokeWidth={2.5} />
      </span>
      <span className="min-w-0 flex-1 font-serif text-headline font-semibold [overflow-wrap:anywhere]">
        {project.name}
      </span>
      {project.pinned ? (
        <Icon name="pin" size={16} className="mr-2 fill-current text-label-secondary" />
      ) : null}
      {/* aria-disabled, not disabled: reaching the end must not drop keyboard focus. */}
      <IconButton
        icon="chevron-up"
        label={`Subir ${project.name}`}
        aria-disabled={isFirst}
        className="aria-disabled:opacity-40"
        onClick={() => onMove(-1)}
      />
      <IconButton
        icon="chevron-down"
        label={`Descer ${project.name}`}
        aria-disabled={isLast}
        className="aria-disabled:opacity-40"
        onClick={() => onMove(1)}
      />
    </Reorder.Item>
  );
}
